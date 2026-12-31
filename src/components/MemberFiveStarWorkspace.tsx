/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { erpEngine } from '../services/erpEngine';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  MemberAiMenuCardGrid,
  resolveAiModuleCoverImage,
  type AiMenuVisualCardItem,
} from './MemberAiMenuCardGrid';
import {
  getPhotoAspectCssRatio,
  getPhotoAspectLabel,
  hasSavedPhotoGridCols,
  loadPhotoAspectMode,
  loadPhotoGridCols,
  savePhotoAspectMode,
  savePhotoGridCols,
  subscribePhotoAspectMode,
  subscribePhotoGridCols,
  type PhotoAspectMode,
  type PhotoGridColsMode,
} from '../services/photoDisplayPrefs';
import { SALON_HERO_COVER_PHOTO } from '../services/hairSalonPosPhotos';
import {
  SeniorPhotoReceiptModal,
  type SeniorPhotoReceiptPayload,
} from './SeniorPhotoReceiptModal';
import { LightBoxCameraStudioView } from './LightBoxCameraStudioView';
import { SystemLightBoxShowcaseStrip } from './lightbox/SystemLightBoxShowcaseStrip';
import { InlineLightBoxVideoModal } from './lightbox/InlineLightBoxVideoModal';
import {
  NATIVE_PUBLISHED_EVENT,
  compressLightBoxPhotoToDataUrl,
  listSystemLightBoxAttachments,
  saveSystemLightBoxAttachment,
  subscribeSystemLightBoxAttachments,
} from '../services/lightBoxErpRouter';
import type {
  LightBoxAspectId,
  LightBoxErpContext,
  LightBoxMediaItem,
} from '../services/lightBoxMediaStore';
import {
  DEFAULT_EVENT_QUICK_TAGS,
  loadEventQuickTags,
  saveEventQuickTags,
  subscribeEventQuickTags,
} from '../services/eventQuickTags';
import {
  apiFetchMemberWorkspace,
} from '../services/confidentialApiClient';
import {
  ensurePendingSyncAutoFlushListeners,
  flushPendingSyncOutbox,
  isRealUserPhotoUrl,
  preserveBestPhotoUrl,
  syncTaskWithReliableOutbox,
} from '../services/pendingSyncQueue';
import {
  SYS_CONFIG,
  INDUSTRY_PACKS,
  DynamicRecord,
  SysModuleConfig,
  CustomMemberModuleDef,
  SidebarTopNavId,
  DEFAULT_SIDEBAR_TOP_ORDER,
  getOffsetDateStr,
  getCurrentDateTimeStr,
  getMemberUnlockedPacks,
  saveMemberUnlockedPacks,
  getMemberModuleSubscriptions,
  saveMemberModuleSubscriptions,
  loadMemberDynamicRecords,
  saveMemberDynamicRecords,
  ORDERABLE_SOFTWARE_CATALOG,
  addMemberCustomSelectOption,
  getMergedSelectOptions,
  getMemberCustomModules,
  addMemberCustomModule,
  removeMemberCustomModule,
  buildCustomSysConfig,
  getMemberSidebarPackOrder,
  saveMemberSidebarPackOrder,
  getMemberSidebarTopOrder,
  saveMemberSidebarTopOrder,
  MEMBER_WORKSPACE_META_UPDATED_EVENT,
  applyRemoteMemberWorkspaceMeta,
  pushMemberWorkspaceMetaNow,
} from '../services/memberFiveStarConfig';
import {
  syncMemberPurchasedProductsToNodes,
  notifyNodesUpdated,
} from '../services/softwareNodeSync';
import {
  CLOUD_VAULT_UPDATED_EVENT,
  ensureMemberCloudWorkspace,
  getModuleWritePermission,
  isRealGoogleFolderId,
  isRealGoogleSheetId,
  isSafeGoogleCloudUrl,
  renewMemberModuleNow,
  syncMemberCloudWorkspaceWithGas,
} from '../services/memberCloudVaultService';
import { MemberCloudSheetViewer } from './MemberCloudSheetViewer';
import {
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  FONT_UPDATED_EVENT,
  FontFamilyKey,
  FontPreferences,
  loadFontPreferences,
  saveFontPreferences,
} from '../services/fontPreferences';
import {
  loadRestorableBootLayout,
  patchLastLayoutSnapshot,
} from '../services/lastLayoutPersistence';
import {
  ContactMasterRecord,
  ContactTrackingRecord,
  EventMasterRecord,
  EventTrackingRecord,
  BookingAppointment,
  Member,
  NodeRecord,
} from '../types/erp';
import {
  Menu,
  Search,
  Share2,
  Plus,
  Home,
  Contact,
  FileText,
  Calendar,
  Image as ImageIcon,
  CalendarClock,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Edit3,
  Camera,
  FolderOpen,
  Send,
  Zap,
  X,
  Check,
  Maximize2,
  UserPlus,
  Layers,
  Sparkles,
  CheckCircle2,
  Network,
  Sliders,
  TrendingUp,
  Play,
  DollarSign,
  ArrowUpLeft,
  ArrowRight,
  GitBranch,
  Package,
  Scissors,
  HeartPulse,
  Apple,
  ShoppingBasket,
  Building2,
  Activity,
  ShoppingBag,
  ListTodo,
  AlertTriangle,
  Lock,
  Unlock,
  Table,
  CreditCard,
  RefreshCw,
  Copy,
  ExternalLink,
  Eye,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  FolderPlus,
  Pencil,
  RotateCcw,
  Save,
  Palette,
  KeyRound,
  SlidersHorizontal,
  UtensilsCrossed,
  LayoutGrid,
  Square,
  Video,
  Radio,
} from 'lucide-react';
import {
  BREAKFAST_POS_THEMES,
  type BreakfastPosThemeId,
} from '../services/breakfastPosEngine';
import { SoftwareOrderSystemView } from './SoftwareOrderSystemView';
import { PersonalTodoBoard } from './PersonalTodoBoard';
import {
  MemberMinimalTopBar,
  type MemberMinimalTopBarProps,
} from './MemberMinimalTopBar';
import {
  getOverdueCount,
  syncMemberTodosToGas,
  TODOS_UPDATED_EVENT,
  notifyTodosUpdated,
} from '../services/gasTodoSyncService';

type ActiveSysKey =
  | 'HOME'
  | 'ALL'
  | 'ORG_TREE'
  | 'BOOKING'
  | 'ORDER_STORE'
  | 'TODO_BOARD'
  | keyof typeof SYS_CONFIG
  | (string & {});
type AspectMode = PhotoAspectMode;
type DateFilterMode = 'ALL' | 'TODAY' | 'TOMORROW' | 'DAY_AFTER' | 'WEEK';

interface UnifiedCardItem {
  id: string;
  sysType: string;
  sysLabel: string;
  baseKey: string;
  isMaster: boolean;
  title: string;
  channel: string;
  subtitle: string;
  status: string;
  photoUrl: string;
  updatedAt: string;
  avatarChar: string;
  avatarBg: string;
  dateValues: string[];
  rawFields: DynamicRecord;
  fieldsDisplay: Array<{ label: string; value: string }>;
  bookingApt?: BookingAppointment;
  contactMaster?: ContactMasterRecord;
}

interface MemberFiveStarWorkspaceProps {
  memberMid: string;
  initialOrgNodeId?: string;
  portalThemeId?: BreakfastPosThemeId;
  onChangePortalTheme?: (themeId: BreakfastPosThemeId) => void;
  externalCrudToggleTick?: number;
  externalDrawerOpenTick?: number;
  onCrudModeChange?: (active: boolean) => void;
  onNavigateToPortal?: () => void;
  onNavigateToBooking?: () => void;
  onOpenBreakfastSystem?: () => void;
  onOpenHairSalonSystem?: () => void;
  onOpenLightBoxStudio?: () => void;
  onOpenBoardroom?: () => void;
  onOpenStageHost?: (tab?: 'ceremony' | 'gala' | 'karaoke') => void;
  onOpenAiResearch?: () => void;
  onOpenCivicOffice?: () => void;
  onOpenThemedPavilions?: (pavilion?: 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium') => void;
  onOpenGreetingCards?: () => void;
  onOpenFamilyErp?: (tab?: 'ledger' | 'inventory' | 'masters' | 'query' | 'plan') => void;
  onNodesChanged?: () => void;
  onNavigateToRegisterWithClient?: (client: {
    name: string;
    phone: string;
    line?: string;
    sponsorMid: string;
  }) => void;
  /** When passed by App.tsx, merges both bars into ONE unified header with Left [☰] and Right [☰] */
  unifiedTopBar?: Omit<MemberMinimalTopBarProps, 'workspaceBar'>;
  fullWidth?: boolean;
}

const DEFAULT_WORKSPACE_CRUD_PASSCODE = '8888';
const WORKSPACE_CRUD_PASSCODE_KEY = 'member_fivestar_crud_passcode_v1';

interface WorkspaceCustomTexts {
  workspaceTitle: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
}

function loadWorkspaceCustomTexts(memberMid: string): WorkspaceCustomTexts {
  const defaults: WorkspaceCustomTexts = {
    workspaceTitle: '全能五星工作區',
    welcomeTitle: '',
    welcomeSubtitle: '',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(
      `member_fivestar_custom_texts_v1_${memberMid.trim().toUpperCase()}`
    );
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WorkspaceCustomTexts>;
    return {
      workspaceTitle:
        typeof parsed.workspaceTitle === 'string' && parsed.workspaceTitle.trim()
          ? parsed.workspaceTitle
          : defaults.workspaceTitle,
      welcomeTitle: typeof parsed.welcomeTitle === 'string' ? parsed.welcomeTitle : '',
      welcomeSubtitle: typeof parsed.welcomeSubtitle === 'string' ? parsed.welcomeSubtitle : '',
    };
  } catch {
    return defaults;
  }
}

const BASE_GRADIENTS: Record<string, { badge: string; bg: string; gradient: string }> = {
  CONTACT: { badge: '通訊 CRM', bg: '#065fd4', gradient: 'from-blue-600 via-sky-500 to-cyan-400' },
  EVENT: { badge: '活動行銷', bg: '#d97706', gradient: 'from-amber-500 via-orange-500 to-rose-500' },
  ATOMY: { badge: '經銷組織', bg: '#4f46e5', gradient: 'from-indigo-600 via-blue-500 to-cyan-500' },
  ELDER: { badge: '銀髮關懷', bg: '#0d9488', gradient: 'from-teal-600 via-emerald-500 to-green-400' },
  PRODUCT: { badge: '產銷訂單', bg: '#ea580c', gradient: 'from-orange-600 via-amber-500 to-yellow-500' },
  FRUIT: { badge: '生鮮蔬果', bg: '#16a34a', gradient: 'from-green-600 via-lime-500 to-emerald-400' },
  GROCERY: { badge: '居家庫存', bg: '#0284c7', gradient: 'from-sky-600 via-cyan-500 to-teal-400' },
  NAIL: { badge: '美甲預約', bg: '#db2777', gradient: 'from-pink-600 via-rose-500 to-fuchsia-400' },
  ASSOC: { badge: '公會聯誼', bg: '#7c3aed', gradient: 'from-violet-600 via-purple-500 to-indigo-400' },
  TCM: { badge: '推拿養生', bg: '#b45309', gradient: 'from-amber-700 via-orange-600 to-yellow-500' },
  BOOKING: { badge: '第3種 AI', bg: '#059669', gradient: 'from-emerald-600 via-teal-500 to-cyan-500' },
  TODO: { badge: '代辦事項', bg: '#2563eb', gradient: 'from-blue-600 via-indigo-500 to-violet-500' },
};

const SETTLED_STATUSES = ['已完成', '已成交', '已出貨', '已結案', '賣出', '已繳'];
const STARTABLE_STATUSES = ['預約中', '待處理', '入庫', '跟進中', '未繳'];
const EXECUTABLE_STATUSES = ['執行中', '進行中', '處理中', '施作中'];

function getPackIcon(baseKey: string) {
  switch (baseKey) {
    case 'CONTACT':
      return Contact;
    case 'EVENT':
      return Calendar;
    case 'BOOKING':
      return CalendarClock;
    case 'TODO':
      return ListTodo;
    case 'ATOMY':
      return Network;
    case 'ELDER':
      return HeartPulse;
    case 'PRODUCT':
      return Package;
    case 'FRUIT':
      return Apple;
    case 'GROCERY':
      return ShoppingBasket;
    case 'NAIL':
      return Scissors;
    case 'ASSOC':
      return Building2;
    case 'TCM':
      return Activity;
    default:
      return FileText;
  }
}

function findAmountFieldId(conf?: SysModuleConfig): string | null {
  if (!conf) return null;
  const f = conf.fields.find((fld) =>
    ['消費金額', '總金額', '金額', '預估金額'].includes(fld.id)
  );
  return f ? f.id : null;
}

function getRecordDateValues(conf: SysModuleConfig | undefined, rec: DynamicRecord): string[] {
  if (!conf) return [];
  const vals: string[] = [];
  conf.fields.forEach((f) => {
    if (f.type === 'date' && rec[f.id]) {
      vals.push(rec[f.id].slice(0, 10));
    }
  });
  return vals;
}

function upgradeHdPhotoUrl(rawUrl: string, targetWidth = 1400): string {
  const s = (rawUrl || '').trim();
  if (!s || s.startsWith('data:')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.hostname.includes('drive.google.com')) {
      if (parsed.pathname === '/thumbnail') {
        const currentSz = parsed.searchParams.get('sz') || '';
        const match = currentSz.match(/^w(\d+)$/i);
        const curW = match ? parseInt(match[1], 10) : 0;
        if (!curW || curW < targetWidth) {
          parsed.searchParams.set('sz', `w${targetWidth}`);
        }
        return parsed.toString();
      }
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch?.[1]) {
        return `https://drive.google.com/thumbnail?sz=w${targetWidth}&id=${fileMatch[1]}`;
      }
    }
  } catch {
    // keep raw url
  }
  return s;
}

async function compressImageFile(file: File): Promise<string> {
  // 嚴格壓縮至 <= 43,000 字元（約 31KB WebP/JPEG），確保：
  // 1) 100% 符合 Google Sheets 單儲存格 50,000 字元上限（連既有 Code.gs 都不會截斷或清空照片）
  // 2) 在手機 4G/5G 訊號弱的餐廳/聚餐現場也能秒傳雲端，不會因封包過大逾時遺失
  const MAX_DATA_URL_LEN = 43_000;
  const steps = [
    { maxDim: 1080, quality: 0.82 },
    { maxDim: 920, quality: 0.78 },
    { maxDim: 800, quality: 0.74 },
    { maxDim: 680, quality: 0.68 },
    { maxDim: 560, quality: 0.62 },
    { maxDim: 460, quality: 0.56 },
    { maxDim: 380, quality: 0.50 },
  ];

  const testCanvas = document.createElement('canvas');
  testCanvas.width = 2;
  testCanvas.height = 2;
  const supportsWebp = testCanvas
    .toDataURL('image/webp', 0.8)
    .startsWith('data:image/webp');
  const mimeType = supportsWebp ? 'image/webp' : 'image/jpeg';

  const encodeDrawable = (
    source: CanvasImageSource,
    naturalW: number,
    naturalH: number
  ): string => {
    let best = '';
    for (const step of steps) {
      let width = naturalW;
      let height = naturalH;
      const longest = Math.max(width, height);
      if (longest > step.maxDim) {
        const ratio = step.maxDim / longest;
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, width, height);
      best = canvas.toDataURL(mimeType, step.quality);
      if (best.length <= MAX_DATA_URL_LEN) {
        return best;
      }
    }
    // 極端複雜高雜訊畫面二次縮圖保底，確保絕不超過 Google Sheets 安全上限
    if (best && best.length > MAX_DATA_URL_LEN) {
      for (const fallbackDim of [320, 260, 220]) {
        const ratio = Math.min(1, fallbackDim / Math.max(naturalW, naturalH));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(naturalW * ratio));
        canvas.height = Math.max(1, Math.round(naturalH * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) break;
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        const attempt = canvas.toDataURL('image/jpeg', 0.55);
        best = attempt;
        if (attempt.length <= MAX_DATA_URL_LEN) break;
      }
    }
    return best;
  };

  // 優先使用 createImageBitmap：自動修正手機拍照 EXIF 旋轉方向，並大幅降低 iOS/Android 記憶體崩潰風險
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    try {
      const bitmap = await window.createImageBitmap(file);
      try {
        const encoded = encodeDrawable(bitmap, bitmap.width, bitmap.height);
        if (encoded && encoded.startsWith('data:image/')) {
          return encoded;
        }
      } finally {
        if (typeof bitmap.close === 'function') bitmap.close();
      }
    } catch {
      // Fallback to FileReader + HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl !== 'string') {
        reject(new Error('圖片格式無效'));
        return;
      }
      const img = new Image();
      img.onerror = () => {
        // 僅在原圖本就小於安全上限且為合法圖片時才容錯回傳，否則明確提示重拍避免存成空白
        if (dataUrl.length <= MAX_DATA_URL_LEN && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(dataUrl)) {
          resolve(dataUrl);
        } else {
          reject(new Error('此手機照片格式暫無法解碼，請改從相簿選取或重新拍攝'));
        }
      };
      img.onload = () => {
        const encoded = encodeDrawable(
          img,
          img.naturalWidth || img.width || 640,
          img.naturalHeight || img.height || 480
        );
        if (encoded && encoded.startsWith('data:image/')) {
          resolve(encoded);
        } else {
          reject(new Error('圖片壓縮失敗，請重新拍攝或選取照片'));
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const MemberFiveStarWorkspace: React.FC<MemberFiveStarWorkspaceProps> = ({
  memberMid,
  initialOrgNodeId,
  portalThemeId = 'midnight',
  onChangePortalTheme,
  externalCrudToggleTick = 0,
  externalDrawerOpenTick = 0,
  onCrudModeChange,
  onNavigateToPortal,
  onNavigateToBooking,
  onOpenBreakfastSystem,
  onOpenHairSalonSystem,
  onOpenLightBoxStudio,
  onOpenBoardroom,
  onOpenStageHost,
  onOpenAiResearch,
  onOpenCivicOffice,
  onOpenThemedPavilions,
  onOpenGreetingCards,
  onOpenFamilyErp,
  onNodesChanged,
  onNavigateToRegisterWithClient,
  unifiedTopBar,
  fullWidth = false,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);
  const triggerRefresh = () => setRefreshTick((t) => t + 1);
  const [playingCardVideo, setPlayingCardVideo] = useState<{ mediaId: string; title: string } | null>(null);
  const [workspaceCloudSyncing, setWorkspaceCloudSyncing] = useState(false);
  const lastCloudPullAtRef = useRef<number>(0);
  const lastWorkspaceSyncPromiseRef = useRef<Promise<{ synced: boolean }>>(
    Promise.resolve({ synced: true })
  );

  // Password-Protected「頁面修改 (CRUD)」Mode (Default OFF = Clean Minimalist View)
  const [crudMode, setCrudMode] = useState(false);
  const [crudPasscode, setCrudPasscode] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WORKSPACE_CRUD_PASSCODE_KEY) || DEFAULT_WORKSPACE_CRUD_PASSCODE;
    } catch {
      return DEFAULT_WORKSPACE_CRUD_PASSCODE;
    }
  });
  const [crudPasswordModalOpen, setCrudPasswordModalOpen] = useState(false);
  const [crudPasswordInput, setCrudPasswordInput] = useState('');
  const [crudPasswordError, setCrudPasswordError] = useState<string | null>(null);
  const [crudChangePassModalOpen, setCrudChangePassModalOpen] = useState(false);
  const [crudNewPassInput, setCrudNewPassInput] = useState('');
  const [crudPaletteOpen, setCrudPaletteOpen] = useState(false);
  const [seniorReceiptOpen, setSeniorReceiptOpen] = useState(false);
  const [seniorReceiptInitialTag, setSeniorReceiptInitialTag] = useState<string | undefined>(undefined);
  const [eventQuickTags, setEventQuickTags] = useState<string[]>(() => loadEventQuickTags());
  const [editingSubEventTags, setEditingSubEventTags] = useState(false);
  const [subTagDrafts, setSubTagDrafts] = useState<string[]>(() => loadEventQuickTags());
  const [newSubTagInput, setNewSubTagInput] = useState('');
  const [lightBoxModalConfig, setLightBoxModalConfig] = useState<{
    mode: 'panel' | 'form';
    systemId: string;
    systemLabel: string;
    targetSysKey?: string;
    recommendedAspect: LightBoxAspectId;
    autoWatermark?: boolean;
    initialCaptureKind?: 'photo' | 'video';
    initialTab?: 'studio' | 'live';
  } | null>(null);
  // Senior-friendly mobile space optimization: collapse system panel controls & LightBox wall into a single clickable header opening a high-contrast white backed floating card
  const [panelFloatingMenuOpen, setPanelFloatingMenuOpen] = useState(false);
  const [panelLightBoxWallOpen, setPanelLightBoxWallOpen] = useState(false);
  const workspacePanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return subscribeSystemLightBoxAttachments(() => {
      setRefreshTick((t) => t + 1);
    });
  }, []);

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

  useEffect(() => {
    return subscribeEventQuickTags((nextTags) => {
      setEventQuickTags(nextTags);
      setSubTagDrafts(nextTags);
    });
  }, []);

  useEffect(() => {
    const applyFocusSys = (sysKey: string | null) => {
      if (!sysKey) return;
      setActiveSys(sysKey as ActiveSysKey);
      triggerRefresh();
    };
    try {
      const pending = window.sessionStorage.getItem('erp_fivestar_pending_sys_v1');
      if (pending) {
        window.sessionStorage.removeItem('erp_fivestar_pending_sys_v1');
        applyFocusSys(pending);
      }
    } catch {
      // ignore
    }
    const onFocusSys = (ev: Event) => {
      const sysKey = (ev as CustomEvent<{ sysKey?: string }>).detail?.sysKey || null;
      if (sysKey) {
        try {
          window.sessionStorage.removeItem('erp_fivestar_pending_sys_v1');
        } catch {
          // ignore
        }
        applyFocusSys(sysKey);
      }
    };
    window.addEventListener('erp-fivestar-focus-sys', onFocusSys);
    const onNativePublished = (ev: Event) => {
      const detail = (ev as CustomEvent<{ workspaceSysKey?: string; createdTitle?: string }>).detail;
      if (detail?.workspaceSysKey) {
        triggerRefresh();
      }
    };
    window.addEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
    return () => {
      window.removeEventListener('erp-fivestar-focus-sys', onFocusSys);
      window.removeEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
    };
  }, []);

  const openSeniorReceiptWithTag = (tag?: string) => {
    setSeniorReceiptInitialTag(tag);
    setSeniorReceiptOpen(true);
  };

  const handleSaveSubEventTags = () => {
    const cleaned = saveEventQuickTags(subTagDrafts);
    setEventQuickTags(cleaned);
    setSubTagDrafts(cleaned);
    setEditingSubEventTags(false);
    showToast('已儲存副檔快速按鈕（同步套用到拍照簽收）');
  };

  const handleAddSubEventTag = () => {
    const trimmed = newSubTagInput.trim();
    if (!trimmed) return;
    const cleaned = saveEventQuickTags([...subTagDrafts, trimmed]);
    setEventQuickTags(cleaned);
    setSubTagDrafts(cleaned);
    setNewSubTagInput('');
    showToast(`已新增按鈕「${trimmed}」`);
  };

  const handleDeleteSubEventTag = (idx: number) => {
    if (subTagDrafts.length <= 1) return;
    const cleaned = saveEventQuickTags(subTagDrafts.filter((_, i) => i !== idx));
    setEventQuickTags(cleaned);
    setSubTagDrafts(cleaned);
  };
  const [customTexts, setCustomTexts] = useState<WorkspaceCustomTexts>(() =>
    loadWorkspaceCustomTexts(memberMid)
  );
  const [drawerSections, setDrawerSections] = useState({
    nav: true,
    modules: true,
    font: false,
    image: false,
    theme: false,
    cloud: false,
  });
  const [expandedDrawerPacks, setExpandedDrawerPacks] = useState<Record<string, boolean>>({});
  const toggleDrawerSection = (key: keyof typeof drawerSections) => {
    setDrawerSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const toggleDrawerPack = (baseKey: string) => {
    setExpandedDrawerPacks((prev) => ({ ...prev, [baseKey]: !prev[baseKey] }));
  };
  const prevExternalCrudTickRef = useRef(externalCrudToggleTick);
  const prevExternalDrawerTickRef = useRef(externalDrawerOpenTick);

  useEffect(() => {
    setCustomTexts(loadWorkspaceCustomTexts(memberMid));
  }, [memberMid]);

  useEffect(() => {
    onCrudModeChange?.(crudMode);
  }, [crudMode, onCrudModeChange]);

  const updateCustomTexts = useCallback(
    (patch: Partial<WorkspaceCustomTexts>) => {
      setCustomTexts((prev) => {
        const next = { ...prev, ...patch };
        try {
          window.localStorage.setItem(
            `member_fivestar_custom_texts_v1_${memberMid.trim().toUpperCase()}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [memberMid]
  );

  const handleOpenCrudPasswordModal = useCallback(() => {
    setCrudPasswordInput('');
    setCrudPasswordError(null);
    setCrudPasswordModalOpen(true);
  }, []);

  const handleVerifyCrudPassword = useCallback(() => {
    if (crudPasswordInput.trim() === crudPasscode) {
      setCrudMode(true);
      setCrudPasswordModalOpen(false);
      setCrudPasswordInput('');
      setCrudPasswordError(null);
    } else {
      setCrudPasswordError('密碼錯誤，請重新輸入（預設密碼：8888）。');
    }
  }, [crudPasswordInput, crudPasscode]);

  const handleSaveAndLockCrud = useCallback(() => {
    try {
      window.localStorage.setItem(
        `member_fivestar_custom_texts_v1_${memberMid.trim().toUpperCase()}`,
        JSON.stringify(customTexts)
      );
    } catch {
      // ignore storage errors
    }
    setCrudMode(false);
    setCrudPaletteOpen(false);
    setSidebarReorderMode(false);
  }, [memberMid, customTexts]);

  useEffect(() => {
    if (externalCrudToggleTick !== prevExternalCrudTickRef.current) {
      prevExternalCrudTickRef.current = externalCrudToggleTick;
      if (crudMode) {
        handleSaveAndLockCrud();
      } else {
        handleOpenCrudPasswordModal();
      }
    }
  }, [externalCrudToggleTick, crudMode, handleSaveAndLockCrud, handleOpenCrudPasswordModal]);

  useEffect(() => {
    if (externalDrawerOpenTick !== prevExternalDrawerTickRef.current) {
      prevExternalDrawerTickRef.current = externalDrawerOpenTick;
      setMobileSidebarOpen((v) => !v);
    }
  }, [externalDrawerOpenTick]);

  const handleSaveNewCrudPasscode = useCallback(() => {
    const trimmed = crudNewPassInput.trim();
    if (trimmed.length < 4) {
      return;
    }
    setCrudPasscode(trimmed);
    try {
      window.localStorage.setItem(WORKSPACE_CRUD_PASSCODE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
    setCrudChangePassModalOpen(false);
    setCrudNewPassInput('');
  }, [crudNewPassInput]);

  // Unlocked Industry Packs + Custom User Sidebar Modules + Drag-and-Drop Order per member
  const [unlockedPacks, setUnlockedPacks] = useState<string[]>(() =>
    getMemberUnlockedPacks(memberMid)
  );
  const [customModules, setCustomModules] = useState<CustomMemberModuleDef[]>(() =>
    getMemberCustomModules(memberMid)
  );
  const [sidebarPackOrder, setSidebarPackOrder] = useState<string[]>(() =>
    getMemberSidebarPackOrder(memberMid)
  );
  const [sidebarTopOrder, setSidebarTopOrder] = useState<SidebarTopNavId[]>(() =>
    getMemberSidebarTopOrder(memberMid)
  );
  const [sidebarReorderMode, setSidebarReorderMode] = useState(false);
  const [draggedPackKey, setDraggedPackKey] = useState<string | null>(null);
  const [dragOverPackKey, setDragOverPackKey] = useState<string | null>(null);
  const [draggedTopId, setDraggedTopId] = useState<SidebarTopNavId | null>(null);
  const [dragOverTopId, setDragOverTopId] = useState<SidebarTopNavId | null>(null);
  const [addSidebarModalOpen, setAddSidebarModalOpen] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemCatsText, setNewItemCatsText] = useState('進行中, 待追蹤, 已完成');
  const [newItemNameLabel, setNewItemNameLabel] = useState('名稱 / 標題');
  const [newItemColor, setNewItemColor] = useState('text-indigo-600');
  const [customSelectWriteMode, setCustomSelectWriteMode] = useState<Record<string, boolean>>({});
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [cloudSheetPreviewTab, setCloudSheetPreviewTab] = useState<string | null>(null);

  useEffect(() => {
    setUnlockedPacks(getMemberUnlockedPacks(memberMid));
    setCustomModules(getMemberCustomModules(memberMid));
    setSidebarPackOrder(getMemberSidebarPackOrder(memberMid));
    setSidebarTopOrder(getMemberSidebarTopOrder(memberMid));
  }, [memberMid]);

  const customModuleConfigMap = useMemo(() => {
    const map: Record<string, SysModuleConfig> = {};
    customModules.forEach((def) => {
      map[`${def.baseKey}_M`] = buildCustomSysConfig(def);
    });
    return map;
  }, [customModules]);

  const resolveSysConf = useCallback(
    (sysKey: string): SysModuleConfig | undefined => {
      return SYS_CONFIG[sysKey] || customModuleConfigMap[sysKey];
    },
    [customModuleConfigMap]
  );

  // Ordered visible sidebar packs (unlocked built-in packs + user-created custom modules)
  const orderedSidebarPacks = useMemo(() => {
    const builtIn = INDUSTRY_PACKS.filter((p) => unlockedPacks.includes(p.baseKey)).map((p) => ({
      baseKey: p.baseKey,
      title: p.title,
      desc: p.desc,
      isCustom: false as const,
      iconColor: '',
    }));
    const custom = customModules.map((m) => ({
      baseKey: m.baseKey,
      title: m.title,
      desc: `自訂選單項目（分類：${m.cats.join(' / ')}）`,
      isCustom: true as const,
      iconColor: m.iconColor,
    }));
    const all = [...builtIn, ...custom];
    const orderIdx = new Map<string, number>();
    sidebarPackOrder.forEach((key, idx) => orderIdx.set(key, idx));
    return [...all].sort((a, b) => {
      const ia = orderIdx.has(a.baseKey) ? orderIdx.get(a.baseKey)! : 9999;
      const ib = orderIdx.has(b.baseKey) ? orderIdx.get(b.baseKey)! : 9999;
      return ia - ib;
    });
  }, [unlockedPacks, customModules, sidebarPackOrder]);

  const reorderPackKeys = useCallback(
    (sourceKey: string, targetKey: string) => {
      if (!sourceKey || !targetKey || sourceKey === targetKey) return;
      const currentKeys = orderedSidebarPacks.map((p) => p.baseKey);
      const fromIdx = currentKeys.indexOf(sourceKey);
      const toIdx = currentKeys.indexOf(targetKey);
      if (fromIdx < 0 || toIdx < 0) return;
      const next = [...currentKeys];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      setSidebarPackOrder(next);
      saveMemberSidebarPackOrder(memberMid, next);
    },
    [orderedSidebarPacks, memberMid]
  );

  const movePackByOffset = useCallback(
    (baseKey: string, delta: -1 | 1) => {
      const currentKeys = orderedSidebarPacks.map((p) => p.baseKey);
      const idx = currentKeys.indexOf(baseKey);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= currentKeys.length) return;
      const next = [...currentKeys];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      setSidebarPackOrder(next);
      saveMemberSidebarPackOrder(memberMid, next);
    },
    [orderedSidebarPacks, memberMid]
  );

  const reorderTopNav = useCallback(
    (sourceId: SidebarTopNavId, targetId: SidebarTopNavId) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      const fromIdx = sidebarTopOrder.indexOf(sourceId);
      const toIdx = sidebarTopOrder.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0) return;
      const next = [...sidebarTopOrder];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      setSidebarTopOrder(next);
      saveMemberSidebarTopOrder(memberMid, next);
    },
    [sidebarTopOrder, memberMid]
  );

  const moveTopNavByOffset = useCallback(
    (id: SidebarTopNavId, delta: -1 | 1) => {
      const idx = sidebarTopOrder.indexOf(id);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= sidebarTopOrder.length) return;
      const next = [...sidebarTopOrder];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      setSidebarTopOrder(next);
      saveMemberSidebarTopOrder(memberMid, next);
    },
    [sidebarTopOrder, memberMid]
  );

  const persistUnlockedPacks = useCallback(
    (nextPacks: string[]) => {
      setUnlockedPacks(nextPacks);
      // saveMemberUnlockedPacks 自動觸發跨裝置 meta + packs 雲端與 Google Sheets 雙向寫入
      saveMemberUnlockedPacks(memberMid, nextPacks);
    },
    [memberMid]
  );

  // Navigation & View States (開機自動恢復最後離開之工作區模組與版面狀態)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => Boolean(loadRestorableBootLayout()?.workspaceSidebarCollapsed)
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [aiQuickMenuOpen, setAiQuickMenuOpen] = useState<boolean>(
    () => Boolean(loadRestorableBootLayout()?.workspaceAiQuickMenuOpen)
  );
  const [activeSys, setActiveSys] = useState<ActiveSysKey>(() => {
    if (initialOrgNodeId) return 'ORG_TREE';
    const savedSys = loadRestorableBootLayout()?.workspaceSys;
    if (savedSys && savedSys !== 'HOME') {
      return savedSys as ActiveSysKey;
    }
    return 'ALL';
  });
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilterMode>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [fontScalePx, setFontScalePx] = useState<number>(() => loadFontPreferences().sizePx);
  const [fontFamilyKey, setFontFamilyKey] = useState<FontFamilyKey>(() => loadFontPreferences().family);

  useEffect(() => {
    patchLastLayoutSnapshot({
      workspaceSys: activeSys,
      workspaceSidebarCollapsed: sidebarCollapsed,
      workspaceAiQuickMenuOpen: aiQuickMenuOpen,
    });
  }, [activeSys, sidebarCollapsed, aiQuickMenuOpen]);

  useEffect(() => {
    const onFontUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<FontPreferences>).detail;
      if (detail) {
        setFontScalePx(detail.sizePx);
        setFontFamilyKey(detail.family);
      }
    };
    window.addEventListener(FONT_UPDATED_EVENT, onFontUpdated);
    return () => window.removeEventListener(FONT_UPDATED_EVENT, onFontUpdated);
  }, []);

  useEffect(() => {
    const normMid = memberMid.trim().toUpperCase();
    const onTodosUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ memberMid?: string }>).detail;
      if (!detail?.memberMid || detail.memberMid.trim().toUpperCase() === normMid) {
        setRefreshTick((t) => t + 1);
      }
    };
    const onCloudUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ memberMid?: string }>).detail;
      if (!detail?.memberMid || detail.memberMid.trim().toUpperCase() === normMid) {
        setRefreshTick((t) => t + 1);
      }
    };
    const onMetaUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ memberMid?: string }>).detail;
      if (!detail?.memberMid || detail.memberMid.trim().toUpperCase() === normMid) {
        setUnlockedPacks(getMemberUnlockedPacks(memberMid));
        setCustomModules(getMemberCustomModules(memberMid));
        setRefreshTick((t) => t + 1);
      }
    };
    window.addEventListener(TODOS_UPDATED_EVENT, onTodosUpdated);
    window.addEventListener(CLOUD_VAULT_UPDATED_EVENT, onCloudUpdated);
    window.addEventListener(MEMBER_WORKSPACE_META_UPDATED_EVENT, onMetaUpdated);
    return () => {
      window.removeEventListener(TODOS_UPDATED_EVENT, onTodosUpdated);
      window.removeEventListener(CLOUD_VAULT_UPDATED_EVENT, onCloudUpdated);
      window.removeEventListener(MEMBER_WORKSPACE_META_UPDATED_EVENT, onMetaUpdated);
    };
  }, [memberMid]);

  // Cross-device cloud sync: flush pending local photos first, then pull latest records without ever wiping local photos
  const syncWorkspaceFromCloud = useCallback(
    async (manual = false) => {
      const now = Date.now();
      if (!manual && now - lastCloudPullAtRef.current < 2500) return;
      lastCloudPullAtRef.current = now;
      ensurePendingSyncAutoFlushListeners();
      setWorkspaceCloudSyncing(true);
      try {
        // 先補傳本機尚未上傳完成的離線/弱網照片與紀錄，避免被雲端舊資料覆蓋
        await flushPendingSyncOutbox();

        const res = await apiFetchMemberWorkspace(memberMid);
        if (!res.ok) {
          if (manual) {
            setToastMsg(res.error || '目前無法連線雲端同步伺服器');
            window.setTimeout(() => setToastMsg(null), 3200);
          }
          return;
        }

        if (res.bootstrap) {
          erpEngine.hydrateFromServer(res.bootstrap);
        }

        const metaResult = applyRemoteMemberWorkspaceMeta(memberMid, {
          unlockedPacks: res.unlockedPacks,
          subscriptions: res.subscriptions,
          profession: res.profession,
          customModules: res.customModules,
          orderReceipts: res.orderReceipts,
          metaUpdatedAt: res.metaUpdatedAt,
        });
        setUnlockedPacks(metaResult.unlockedPacks);
        setCustomModules(metaResult.customModules);
        if (metaResult.needsUploadLocal) {
          void pushMemberWorkspaceMetaNow(memberMid);
        }

        const serverBySys = res.recordsBySys || {};
        const customSysKeys = metaResult.customModules.map((m) => `${m.baseKey}_M`);
        const dynamicSysKeys = [
          ...Object.keys(SYS_CONFIG).filter(
            (k) => !['CONTACT_M', 'CONTACT_T', 'EVENT_M', 'EVENT_T', 'BOOKING_T'].includes(k)
          ),
          ...customSysKeys,
        ];
        const allSysKeys = Array.from(new Set([...dynamicSysKeys, ...Object.keys(serverBySys)]));
        const seedIdPattern = /^[A-Z]{2,3}-00[1-3]$/;

        for (const sysKey of allSysKeys) {
          const remoteList = Array.isArray(serverBySys[sysKey]) ? serverBySys[sysKey] : [];
          const localList = loadMemberDynamicRecords(memberMid, sysKey);
          const mergedMap = new Map<string, DynamicRecord>();

          // Put local records first, then overlay server records while NEVER wiping a real local photo with empty ""
          for (const rec of localList) {
            if (rec?.ID) mergedMap.set(String(rec.ID).trim(), rec);
          }
          const remoteIds = new Set<string>();
          for (const rec of remoteList) {
            if (rec?.ID) {
              const id = String(rec.ID).trim();
              remoteIds.add(id);
              const prevLocal = mergedMap.get(id);
              const bestPhoto = preserveBestPhotoUrl(rec['照片連結'], prevLocal?.['照片連結']);
              const mergedRec: DynamicRecord = {
                ...(prevLocal || {}),
                ...rec,
                ...(bestPhoto ? { 照片連結: bestPhoto } : {}),
              };
              mergedMap.set(id, mergedRec);

              // 若本機有真實照片但雲端該筆照片空白，自動將本機照片補傳修復雲端
              if (isRealUserPhotoUrl(prevLocal?.['照片連結']) && !isRealUserPhotoUrl(rec['照片連結'])) {
                void syncTaskWithReliableOutbox({
                  taskId: `WS:${memberMid}:${sysKey}:${id}`,
                  kind: 'WORKSPACE_RECORD',
                  memberMid,
                  sysType: sysKey,
                  recordId: id,
                  record: mergedRec,
                  createdAt: Date.now(),
                  attempts: 0,
                });
              }
            }
          }

          // Auto-upload any user-created or photo-bearing local records not yet on server (migrates existing phone data)
          for (const rec of localList) {
            const id = String(rec?.ID || '').trim();
            if (!id || remoteIds.has(id)) continue;
            const isUserCreatedOrEdited =
              !seedIdPattern.test(id) || Boolean(rec['照片連結'] && String(rec['照片連結']).trim());
            if (isUserCreatedOrEdited) {
              void syncTaskWithReliableOutbox({
                taskId: `WS:${memberMid}:${sysKey}:${id}`,
                kind: 'WORKSPACE_RECORD',
                memberMid,
                sysType: sysKey,
                recordId: id,
                record: rec,
                createdAt: Date.now(),
                attempts: 0,
              });
            }
          }

          if (remoteList.length > 0) {
            saveMemberDynamicRecords(memberMid, sysKey, Array.from(mergedMap.values()));
          }
        }

        setRefreshTick((t) => t + 1);
        if (manual) {
          setToastMsg('已完成跨裝置雲端同步！手機與桌機照片及建檔資料已完全一致。');
          window.setTimeout(() => setToastMsg(null), 3200);
        }
      } finally {
        setWorkspaceCloudSyncing(false);
      }
    },
    [memberMid]
  );

  useEffect(() => {
    void syncWorkspaceFromCloud(false);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncWorkspaceFromCloud(false);
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncWorkspaceFromCloud(false);
      }
    }, 20000);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [syncWorkspaceFromCloud]);

  const updateWorkspaceFont = (next: Partial<FontPreferences>) => {
    const merged: FontPreferences = {
      family: next.family ?? fontFamilyKey,
      sizePx: next.sizePx ?? fontScalePx,
    };
    setFontFamilyKey(merged.family);
    setFontScalePx(merged.sizePx);
    saveFontPreferences(merged);
  };
  const [aspectMode, setAspectModeState] = useState<AspectMode>(() => loadPhotoAspectMode('4/3'));
  const setAspectMode = (next: AspectMode) => {
    setAspectModeState(next);
    savePhotoAspectMode(next);
  };
  useEffect(() => {
    return subscribePhotoAspectMode((mode) => setAspectModeState(mode));
  }, []);
  const [mobileCardCols, setMobileCardCols] = useState<PhotoGridColsMode>(() =>
    loadPhotoGridCols('member_workspace', 2)
  );
  useEffect(() => {
    return subscribePhotoGridCols((cols) => setMobileCardCols(cols), 'member_workspace');
  }, []);
  const handleSelectMobileCardCols = (cols: PhotoGridColsMode) => {
    setMobileCardCols(cols);
    savePhotoGridCols(cols, 'member_workspace');
  };
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Player preview banner state
  const [playerItem, setPlayerItem] = useState<UnifiedCardItem | null>(null);

  // Multi-select LINE Share Mode state
  const [shareMode, setShareMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [shareGroupName, setShareGroupName] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Lightbox state
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [lightboxMeta, setLightboxMeta] = useState<{ title: string; subtitle?: string } | null>(null);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);

  // 活動花絮 (EVENT_M / EVENT_T) 僅在使用者尚未自行選擇單排／雙排時預設為單欄大圖，絕不覆寫使用者上次保存的選擇
  useEffect(() => {
    if ((activeSys === 'EVENT_M' || activeSys === 'EVENT_T') && !hasSavedPhotoGridCols('member_workspace')) {
      setMobileCardCols(1);
    }
  }, [activeSys]);

  // Right Slide-Over Drawer state (View / Edit / Create)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'view' | 'edit' | 'create'>('view');
  const [drawerItem, setDrawerItem] = useState<UnifiedCardItem | null>(null);
  const [formDrawerExpanded, setFormDrawerExpanded] = useState(true);

  // Dynamic Form State
  const [formTargetSys, setFormTargetSys] = useState<string>('CONTACT_M');
  const [formValues, setFormValues] = useState<DynamicRecord>({});
  const [formPhotoUrl, setFormPhotoUrl] = useState<string>('');

  // Inline Checkout Modal (Zero window.prompt)
  const [checkoutModalItem, setCheckoutModalItem] = useState<UnifiedCardItem | null>(null);
  const [checkoutAmountInput, setCheckoutAmountInput] = useState<string>('0');

  // Scoped ORG_TREE Explorer State
  const [orgInspectNodeId, setOrgInspectNodeId] = useState<string>(() => initialOrgNodeId || '');
  const [orgSearchQuery, setOrgSearchQuery] = useState<string>('');

  // Cloud Folder & Spreadsheet Vault Modal State
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  useEffect(() => {
    if (initialOrgNodeId) {
      setOrgInspectNodeId(initialOrgNodeId);
      setActiveSys('ORG_TREE');
    }
  }, [initialOrgNodeId]);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  // Load strictly scoped data for logged-in member
  const member: Member | undefined = erpEngine.getMemberById(memberMid);
  const report = erpEngine.getMemberFullNodeReport(memberMid);
  const bookingProfile = erpEngine.getBookingProfile(memberMid);

  const directReferralMids = useMemo(() => {
    const set = new Set<string>([memberMid]);
    report?.referrals.directReferralMembers.forEach((m) => set.add(m.mid));
    return set;
  }, [memberMid, report]);

  // Build unified items across all unlocked modules + BOOKING
  const allModuleItems = useMemo(() => {
    const list: UnifiedCardItem[] = [];

    // Helper to push a DynamicRecord based on SYS_CONFIG
    const pushConfigRecord = (
      sysType: string,
      rec: DynamicRecord,
      extra?: {
        subtitleOverride?: string;
        channelOverride?: string;
        contactMaster?: ContactMasterRecord;
      }
    ) => {
      const conf = resolveSysConf(sysType);
      if (!conf) return;
      const gMeta = BASE_GRADIENTS[conf.baseKey] || BASE_GRADIENTS.CONTACT;
      const nameVal =
        rec[conf.nameField] ||
        rec['姓名'] ||
        rec['客戶姓名'] ||
        rec['診所與單位'] ||
        rec['品名'] ||
        rec['活動主題'] ||
        rec.ID ||
        '未命名';
      const statusVal = rec[conf.catField] || rec['狀態'] || conf.defaultCat;
      const line1Val = rec[conf.cardLine1.key] || '-';
      const line2Val = rec[conf.cardLine2.key] || '-';

      const fieldsDisplay: Array<{ label: string; value: string }> = [
        { label: 'ID 編號', value: rec.ID || '-' },
      ];
      conf.fields.forEach((f) => {
        fieldsDisplay.push({
          label: f.label.replace(' 👈*', '').replace(' *', ''),
          value: rec[f.id] || '-',
        });
      });
      if (rec['更新時間']) {
        fieldsDisplay.push({ label: '更新時間', value: rec['更新時間'] });
      }

      list.push({
        id: rec.ID,
        sysType,
        sysLabel: conf.name,
        baseKey: conf.baseKey,
        isMaster: sysType.endsWith('_M'),
        title: nameVal,
        channel: extra?.channelOverride || `${gMeta.badge} · ${conf.name}`,
        subtitle:
          extra?.subtitleOverride ||
          `${conf.cardLine1.label}: ${line1Val} · ${conf.cardLine2.label}: ${line2Val}`,
        status: statusVal,
        photoUrl: rec['照片連結'] || '',
        updatedAt: rec['更新時間'] || new Date().toISOString(),
        avatarChar: nameVal.slice(0, 1) || '資',
        avatarBg: gMeta.bg,
        dateValues: getRecordDateValues(conf, rec),
        rawFields: rec,
        fieldsDisplay,
        contactMaster: extra?.contactMaster,
      });
    };

    // 1. CONTACT_M & CONTACT_T (strictly owned by logged-in memberMid; zero upline/demo leaks)
    if (unlockedPacks.includes('CONTACT')) {
      erpEngine.getAllContacts().forEach((c: ContactMasterRecord) => {
        const isOwned = c.ownerMid === memberMid;
        if (!isOwned) return;
        pushConfigRecord(
          'CONTACT_M',
          {
            ID: c.id,
            類別: c.status || '親朋好友',
            狀態: c.status || '親朋好友',
            姓名: c.name,
            手機: c.phone,
            電話: c.tel || '',
            Line: c.line || '',
            Email: c.email || '',
            地址: c.address || '',
            照片連結: c.photoUrl || '',
            更新時間: new Date(c.updatedAt).toLocaleString(),
          },
          {
            channelOverride: `通訊錄系統 · ${c.memberMid || '個人開發名單'}`,
            subtitleOverride: `${c.phone || '未填手機'} · ${c.address || '未填地址'}`,
            contactMaster: c,
          }
        );
      });

      erpEngine.getAllContactTrackings().forEach((t: ContactTrackingRecord) => {
        const isOwned = t.ownerMid === memberMid;
        if (!isOwned) return;
        pushConfigRecord(
          'CONTACT_T',
          {
            ID: t.id,
            狀態: t.status,
            姓名: t.name,
            聯繫日期: t.contactDate,
            聯繫方式: t.contactMethod,
            洽談內容: t.discussionContent,
            下一步計畫: t.nextStepPlan || '',
            照片連結: t.photoUrl || '',
            更新時間: new Date(t.updatedAt).toLocaleString(),
          },
          {
            channelOverride: `聯繫紀錄 · ${t.contactDate}`,
            subtitleOverride: `${t.contactMethod} · ${t.discussionContent}`,
          }
        );
      });
    }

    // 2. EVENT_M & EVENT_T (from erpEngine)
    if (unlockedPacks.includes('EVENT')) {
      erpEngine.getAllEvents().forEach((ev: EventMasterRecord) => {
        pushConfigRecord(
          'EVENT_M',
          {
            ID: ev.id,
            活動分類: ev.status || '會議',
            狀態: ev.status || '會議',
            活動主題: ev.eventTheme,
            照片標題: ev.leader || ev.eventTheme,
            拍攝地點: ev.location,
            備註: ev.notes || '',
            照片連結: ev.photoUrl || '',
            更新時間: new Date(ev.updatedAt).toLocaleString(),
          },
          {
            channelOverride: `活動花絮系統 · ${ev.status || '會議'}`,
            subtitleOverride: `${ev.leader || ev.eventTheme} · ${ev.location}`,
          }
        );
      });

      erpEngine.getAllEventTrackings().forEach((et: EventTrackingRecord) => {
        pushConfigRecord(
          'EVENT_T',
          {
            ID: et.id,
            活動分類: et.status || '會議',
            狀態: et.status || '會議',
            活動主題: et.eventTheme,
            照片標題: et.photoTitle,
            拍攝地點: et.shootLocation,
            備註: et.contentNotes || '',
            照片連結: et.photoUrl || '',
            更新時間: new Date(et.updatedAt).toLocaleString(),
          },
          {
            channelOverride: `活動花絮 · ${et.eventTheme}`,
            subtitleOverride: `${et.photoTitle} · ${et.shootLocation}`,
          }
        );
      });
    }

    // 3. Dual-Track Modules (BOOKING_M + 8 Industry Packs scoped to memberMid)
    unlockedPacks.forEach((baseKey) => {
      if (baseKey === 'CONTACT' || baseKey === 'EVENT') return;
      const mKey = `${baseKey}_M`;
      const tKey = `${baseKey}_T`;
      if (SYS_CONFIG[mKey]) {
        const recs = loadMemberDynamicRecords(memberMid, mKey);
        recs.forEach((r) => pushConfigRecord(mKey, r));
      }
      if (baseKey !== 'BOOKING' && SYS_CONFIG[tKey]) {
        const recs = loadMemberDynamicRecords(memberMid, tKey);
        recs.forEach((r) => pushConfigRecord(tKey, r));
      }
    });

    // 3B. Member-Created Custom Sidebar Modules
    customModules.forEach((def) => {
      const mKey = `${def.baseKey}_M`;
      const recs = loadMemberDynamicRecords(memberMid, mKey);
      recs.forEach((r) => pushConfigRecord(mKey, r));
    });

    // 4. Scoped 個人預約系統 (BOOKING_T) Appointments
    erpEngine.getAppointmentsByOwner(memberMid).forEach((apt) => {
      const statusLabel =
        apt.status === 'PENDING'
          ? '待確認預約'
          : apt.status === 'CONFIRMED'
          ? '已確認時段'
          : apt.status === 'COMPLETED'
          ? '已完成服務'
          : '已取消';
      list.push({
        id: apt.appointmentId,
        sysType: 'BOOKING_T',
        sysLabel: '2. 個人預約明細',
        baseKey: 'BOOKING',
        isMaster: false,
        title: `${apt.clientName} · ${apt.serviceTitle}`,
        channel: `第 3 種 AI 預約 (${apt.licenseId})`,
        subtitle: `${apt.date} ${apt.timeSlot} · ${apt.clientPhone}`,
        status: statusLabel,
        photoUrl: '',
        updatedAt: apt.createdAt,
        avatarChar: apt.clientName.slice(0, 1) || '預',
        avatarBg: '#059669',
        dateValues: [apt.date],
        rawFields: {
          ID: apt.appointmentId,
          狀態: statusLabel,
          姓名: apt.clientName,
          手機: apt.clientPhone,
          電話: apt.clientTel || '',
          預約日期: apt.date,
          預約時段: apt.timeSlot,
          事由: apt.reason || apt.serviceTitle,
          備註: apt.notes || '',
          詳細情況: apt.detail || '',
        },
        fieldsDisplay: [
          { label: '預約單號', value: apt.appointmentId },
          { label: '預約授權碼', value: `${apt.licenseId} (30天免費體驗·月租100元)` },
          { label: '狀態', value: statusLabel },
          { label: '預約人姓名', value: apt.clientName },
          { label: '手機號碼', value: apt.clientPhone },
          { label: '市話 / 電話', value: apt.clientTel || '-' },
          { label: 'Line ID', value: apt.clientLine || '-' },
          { label: '事由 / 預約項目', value: apt.reason || apt.serviceTitle },
          { label: '預約日期與時間', value: `${apt.date} ${apt.timeSlot}` },
          { label: '備註', value: apt.notes || '-' },
          { label: '詳細情況', value: apt.detail || '-' },
        ],
        bookingApt: apt,
      });
    });

    return list;
  }, [memberMid, directReferralMids, unlockedPacks, customModules, resolveSysConf, refreshTick]);

  // Active SYS_CONFIG when viewing a specific dual-track or custom module
  const activeConf: SysModuleConfig | undefined =
    activeSys !== 'ALL' &&
    activeSys !== 'ORG_TREE' &&
    activeSys !== 'BOOKING' &&
    activeSys !== 'ORDER_STORE' &&
    activeSys !== 'TODO_BOARD'
      ? resolveSysConf(activeSys)
      : undefined;

  const cloudVault = useMemo(
    () => ensureMemberCloudWorkspace(memberMid),
    [memberMid, refreshTick]
  );

  const activeModulePerm = useMemo(() => {
    if (activeConf) {
      return getModuleWritePermission(memberMid, activeConf.baseKey);
    }
    if (activeSys === 'BOOKING') {
      return getModuleWritePermission(memberMid, 'BOOKING');
    }
    return null;
  }, [memberMid, activeConf, activeSys, refreshTick]);

  const hasDateFieldInActive = useMemo(() => {
    if (activeSys === 'BOOKING') return true;
    if (!activeConf) return false;
    return activeConf.fields.some((f) => f.type === 'date');
  }, [activeSys, activeConf]);

  // Counts per sysType
  const sysCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: allModuleItems.length, BOOKING_T: 0 };
    allModuleItems.forEach((item) => {
      map[item.sysType] = (map[item.sysType] || 0) + 1;
    });
    map.BOOKING = map.BOOKING_T || 0;
    return map;
  }, [allModuleItems]);

  const overdueTodoCount = useMemo(
    () => getOverdueCount(memberMid),
    [memberMid, refreshTick]
  );

  // 開機浮貼逾期提醒：登入/啟動時若有逾期個人待辦，浮貼顯示 10 秒後自動消失
  const [overdueToastSecondsLeft, setOverdueToastSecondsLeft] = useState<number>(0);
  const overdueToastShownMidRef = useRef<string | null>(null);

  useEffect(() => {
    if (overdueTodoCount <= 0) {
      setOverdueToastSecondsLeft(0);
      return;
    }
    if (overdueToastShownMidRef.current === memberMid) return;
    overdueToastShownMidRef.current = memberMid;
    setOverdueToastSecondsLeft(10);
  }, [memberMid, overdueTodoCount]);

  const showOverdueStartupToast =
    overdueToastSecondsLeft > 0 &&
    overdueTodoCount > 0 &&
    activeSys !== 'TODO_BOARD' &&
    activeSys !== 'TODO_T' &&
    activeSys !== 'TODO_M';

  useEffect(() => {
    if (!showOverdueStartupToast) return;
    const timer = window.setInterval(() => {
      setOverdueToastSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showOverdueStartupToast]);

  // Items currently belonging to selected activeSys
  const sysScopedItems = useMemo(() => {
    if (activeSys === 'ALL') return allModuleItems;
    if (activeSys === 'ORG_TREE' || activeSys === 'ORDER_STORE' || activeSys === 'TODO_BOARD') return [];
    if (activeSys === 'BOOKING') {
      return allModuleItems.filter((item) => item.sysType === 'BOOKING_T' || item.sysType === 'BOOKING');
    }
    return allModuleItems.filter((item) => item.sysType === activeSys);
  }, [allModuleItems, activeSys]);

  // Category chip counts within current activeSys
  const catChipCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: sysScopedItems.length };
    sysScopedItems.forEach((item) => {
      counts[item.status] = (counts[item.status] || 0) + 1;
    });
    return counts;
  }, [sysScopedItems]);

  // Merge preset categories + member's custom handwritten categories + actual record statuses
  const activeDisplayCats = useMemo(() => {
    if (!activeConf) return [];
    const existingStatuses = sysScopedItems.map((i) => i.status).filter(Boolean);
    return getMergedSelectOptions(
      memberMid,
      activeConf.key,
      activeConf.catField,
      activeConf.cats,
      existingStatuses
    );
  }, [memberMid, activeConf, sysScopedItems, refreshTick]);

  // Revenue KPI Calculation for _T modules with an amount field
  const revenueKpi = useMemo(() => {
    if (!activeConf || !activeConf.key.endsWith('_T')) return null;
    const amountKey = findAmountFieldId(activeConf);
    if (!amountKey) return null;

    const todayStr = getOffsetDateStr(0);
    const monthPrefix = todayStr.slice(0, 7);
    let todayTotal = 0;
    let monthTotal = 0;
    let settledCount = 0;

    sysScopedItems.forEach((item) => {
      if (!SETTLED_STATUSES.includes(item.status)) return;
      const amt = Number(item.rawFields[amountKey] || 0);
      if (isNaN(amt)) return;
      settledCount += 1;

      const endDt = item.rawFields['結束時間'] || '';
      const dateStr =
        endDt.slice(0, 10) ||
        item.dateValues[0] ||
        (item.rawFields['更新時間'] ? todayStr : '');

      if (dateStr === todayStr) {
        todayTotal += amt;
      }
      if (!dateStr || dateStr.startsWith(monthPrefix)) {
        monthTotal += amt;
      }
    });

    return {
      amountLabel: amountKey,
      todayTotal,
      monthTotal,
      settledCount,
    };
  }, [activeConf, sysScopedItems]);

  // Final filtered card items
  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const today = getOffsetDateStr(0);
    const tomorrow = getOffsetDateStr(1);
    const dayAfter = getOffsetDateStr(2);
    const weekEnd = getOffsetDateStr(6);

    return sysScopedItems.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;

      if (dateFilter !== 'ALL' && hasDateFieldInActive) {
        const dv = item.dateValues;
        if (dv.length === 0) return false;
        if (dateFilter === 'TODAY' && !dv.some((d) => d === today)) return false;
        if (dateFilter === 'TOMORROW' && !dv.some((d) => d === tomorrow)) return false;
        if (dateFilter === 'DAY_AFTER' && !dv.some((d) => d === dayAfter)) return false;
        if (dateFilter === 'WEEK' && !dv.some((d) => d >= today && d <= weekEnd)) return false;
      }

      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
      );
    });
  }, [sysScopedItems, statusFilter, dateFilter, hasDateFieldInActive, searchTerm]);

  // Unlocked module options for "Create" select dropdown (follows custom sidebar order)
  const unlockedModuleKeys = useMemo(() => {
    const keys: string[] = [];
    orderedSidebarPacks.forEach((pack) => {
      const mKey = `${pack.baseKey}_M`;
      const tKey = `${pack.baseKey}_T`;
      if (resolveSysConf(mKey)) keys.push(mKey);
      if (resolveSysConf(tKey)) keys.push(tKey);
    });
    return keys;
  }, [orderedSidebarPacks, resolveSysConf]);

  // Scoped ORG_TREE permitted node IDs (strictly rooted at memberMid's own subtree!)
  const scopedOrgData = useMemo(() => {
    if (!report) return null;
    const rootBiId = report.member.binaryNodeId;
    const allowedBiSet = new Set<string>([rootBiId]);
    report.binaryDownline.leftLegNodes.forEach((n) => allowedBiSet.add(n.nodeId));
    report.binaryDownline.rightLegNodes.forEach((n) => allowedBiSet.add(n.nodeId));
    report.ownedBinaryNodes.forEach((n) => allowedBiSet.add(n.nodeId));

    const currentNodeId =
      orgInspectNodeId && allowedBiSet.has(orgInspectNodeId) ? orgInspectNodeId : rootBiId;
    const subtree = erpEngine.getBinarySubtree(currentNodeId, 3);
    const canGoUp = currentNodeId !== rootBiId && Boolean(subtree?.parentId && allowedBiSet.has(subtree.parentId));

    const allAccessibleNodes: NodeRecord[] = [
      ...report.ownedBinaryNodes,
      ...report.binaryDownline.leftLegNodes,
      ...report.binaryDownline.rightLegNodes,
    ];
    // Deduplicate
    const uniqueMap = new Map<string, NodeRecord>();
    allAccessibleNodes.forEach((n) => uniqueMap.set(n.nodeId, n));

    return {
      rootBiId,
      allowedBiSet,
      currentNodeId,
      subtree,
      canGoUp,
      downlineNodesList: Array.from(uniqueMap.values()),
    };
  }, [report, orgInspectNodeId, refreshTick]);

  // Switch system handler
  const handleSwitchSys = (sysKey: ActiveSysKey) => {
    setActiveSys(sysKey);
    setStatusFilter('ALL');
    setDateFilter('ALL');
    setPlayerItem(null);
    setMobileSidebarOpen(false);
    setPanelFloatingMenuOpen(false);
    setPanelLightBoxWallOpen(false);
    if (sysKey === 'ORG_TREE' && report?.member.binaryNodeId) {
      setOrgInspectNodeId(report.member.binaryNodeId);
    }
  };

  // Toggle industry pack (allocates a Binary Tree node when newly unlocked)
  const handleTogglePack = (baseKey: string) => {
    if (baseKey === 'CONTACT' || baseKey === 'EVENT') {
      showToast('「通訊錄 CRM」與「活動行銷」為新會員 1+1 AI 軟體標配，不可停用');
      return;
    }
    const exists = unlockedPacks.includes(baseKey);
    const next = exists
      ? unlockedPacks.filter((k) => k !== baseKey)
      : [...unlockedPacks, baseKey];
    persistUnlockedPacks(next);

    if (!exists) {
      const packMeta = INDUSTRY_PACKS.find((p) => p.baseKey === baseKey);
      const packTitle = packMeta?.title || baseKey;
      const now = new Date();
      const expIso = new Date(now.getTime() + 30 * 24 * 3600 * 1000).toISOString();

      if (baseKey === 'BOOKING') {
        const bk = erpEngine.activateBookingTrial(memberMid, { allocateBinaryNode: true });
        showToast(`已開通「${packTitle}」並同步排入雙軌節點 ${bk.binaryNodeId || ''}`);
      } else {
        const subs = getMemberModuleSubscriptions(memberMid, member?.trialExpiresAt);
        const cur = subs[baseKey];
        const allocated = erpEngine.allocateBinaryNodeForSoftware({
          memberMid,
          softwareKey: baseKey,
          softwareTitle: packTitle,
          existingBinaryNodeId: cur?.binaryNodeId,
          status: 'TRIAL_ACTIVE',
          expiresAt: cur?.expiresAt || expIso,
          executeSettlement: false,
        });
        subs[baseKey] = {
          moduleKey: baseKey,
          licenseCode: cur?.licenseCode || `SW-${baseKey}-${memberMid.replace(/[^A-Z0-9]/gi, '')}`,
          status: cur && cur.status !== 'NOT_ORDERED' ? cur.status : 'TRIAL_ACTIVE',
          activatedAt: cur?.activatedAt || now.toISOString(),
          expiresAt: cur?.expiresAt || expIso,
          monthlyRentNtd: 100,
          totalRenewalsCount: cur?.totalRenewalsCount || 0,
          binaryNodeId: allocated.binaryNode.nodeId,
          binaryParentId: allocated.binaryNode.parentId,
          binaryPosition:
            allocated.binaryNode.placementPosition === 'L' || allocated.binaryNode.placementPosition === 'R'
              ? allocated.binaryNode.placementPosition
              : undefined,
          binaryDepth: allocated.binaryNode.depth,
        };
        saveMemberModuleSubscriptions(memberMid, subs);
        if (allocated.isNewlyAllocated) {
          showToast(`已開通「${packTitle}」並加入雙軌節點 ${allocated.binaryNode.nodeId}！`);
        }
      }
      syncMemberPurchasedProductsToNodes(memberMid);
      notifyNodesUpdated(memberMid);
      onNodesChanged?.();
    } else if (typeof activeSys === 'string' && activeSys.startsWith(`${baseKey}_`)) {
      setActiveSys('ALL');
    }
    triggerRefresh();
  };

  // Share mode handlers
  const handleToggleShareMode = () => {
    const next = !shareMode;
    setShareMode(next);
    if (!next) setSelectedIds([]);
  };

  const handleToggleSelectCard = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExecuteShare = () => {
    if (selectedIds.length === 0) {
      showToast('請先點選至少 1 張要分享的資料卡片');
      return;
    }
    const targetGroup = shareGroupName.trim() || '未指定群組 (已複製精選卡片摘要)';
    const chosen = allModuleItems.filter((i) => selectedIds.includes(i.id));
    const lines = chosen.map(
      (c, idx) => `${idx + 1}. [${c.id}] ${c.title} (${c.status}) - ${c.subtitle}`
    );
    const shareText = `【藍海 AI SaaS 全能五星系統 · 會員分享】\n發送人：${member?.name || memberMid} (${memberMid})\n目標 LINE 群組：${targetGroup}\n---\n${lines.join('\n')}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    showToast(`已將 ${chosen.length} 筆精選資料彙整發送至「${targetGroup}」（同步複製剪貼簿）`);
    setShareMode(false);
    setSelectedIds([]);
    setShareGroupName('');
  };

  // Helper to build default values for a SYS_CONFIG / custom module form
  const buildDefaultFormValues = (sysKey: string, overrides?: DynamicRecord): DynamicRecord => {
    const conf = resolveSysConf(sysKey) || SYS_CONFIG.CONTACT_M;
    const vals: DynamicRecord = {};
    const today = getOffsetDateStr(0);

    conf.fields.forEach((f) => {
      if (f.id === conf.catField) {
        vals[f.id] =
          statusFilter !== 'ALL'
            ? statusFilter
            : conf.defaultCat;
      } else if (f.type === 'date') {
        vals[f.id] = f.id === '生日' ? '' : today;
      } else if (f.type === 'select' && f.options && f.options.length > 0) {
        vals[f.id] = f.options[0];
      } else {
        vals[f.id] = '';
      }
    });

    if (sysKey === 'ATOMY_M' && !overrides?.['推薦人']) {
      vals['推薦人'] = memberMid;
    }
    if (sysKey === 'FRUIT_T' && !overrides?.['經手人']) {
      vals['經手人'] = member?.name || memberMid;
    }

    return { ...vals, ...(overrides || {}) };
  };

  const handleCreateCustomSidebarModule = () => {
    const title = newItemTitle.trim();
    if (!title) {
      showToast('請輸入要新增的左側選單項目名稱');
      return;
    }
    const cats = newItemCatsText
      .split(/[,，、/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const created = addMemberCustomModule(memberMid, {
      title,
      cats,
      nameFieldLabel: newItemNameLabel.trim() || '名稱 / 標題',
      iconColor: newItemColor || 'text-indigo-600',
    });
    const nextCustoms = getMemberCustomModules(memberMid);
    setCustomModules(nextCustoms);

    const currentKeys = orderedSidebarPacks.map((p) => p.baseKey);
    const nextOrder = [...currentKeys.filter((k) => k !== created.baseKey), created.baseKey];
    setSidebarPackOrder(nextOrder);
    saveMemberSidebarPackOrder(memberMid, nextOrder);

    setNewItemTitle('');
    setNewItemCatsText('進行中, 待追蹤, 已完成');
    setNewItemNameLabel('名稱 / 標題');
    setAddSidebarModalOpen(false);
    handleSwitchSys(`${created.baseKey}_M`);
    triggerRefresh();
    showToast(`已新增左側選單項目「${created.title}」，可隨時拖移調整位置與建檔！`);
  };

  const handleDeleteCustomSidebarModule = (baseKey: string, title: string) => {
    const nextCustoms = removeMemberCustomModule(memberMid, baseKey);
    setCustomModules(nextCustoms);
    const nextOrder = sidebarPackOrder.filter((k) => k !== baseKey);
    setSidebarPackOrder(nextOrder);
    saveMemberSidebarPackOrder(memberMid, nextOrder);
    if (activeSys === `${baseKey}_M`) {
      setActiveSys('ALL');
    }
    triggerRefresh();
    showToast(`已從左側選單移除自訂項目「${title}」`);
  };

  const openDrawerView = (item: UnifiedCardItem) => {
    setDrawerItem(item);
    setDrawerMode('view');
    setDrawerOpen(true);
  };

  const openDrawerCreate = (
    targetSysOverride?: string,
    prefillValues?: DynamicRecord,
    inheritedPhoto?: string
  ) => {
    const fallbackSys =
      activeSys !== 'ALL' &&
      activeSys !== 'ORG_TREE' &&
      activeSys !== 'BOOKING' &&
      activeSys !== 'ORDER_STORE' &&
      activeSys !== 'TODO_BOARD'
        ? activeSys
        : unlockedModuleKeys[0] || 'CONTACT_M';
    const targetSys = targetSysOverride || fallbackSys;

    const perm = getModuleWritePermission(memberMid, targetSys);
    if (!perm.canCreate) {
      showToast(
        perm.readOnlyReason ||
          `「${perm.softwareTitle}」尚未續約，目前僅能查看舊資料，不能新增資料！`
      );
      return;
    }

    setDrawerItem(null);
    setFormTargetSys(targetSys);
    setFormValues(buildDefaultFormValues(targetSys, prefillValues));
    setCustomSelectWriteMode({});
    setFormPhotoUrl(inheritedPhoto || '');
    setFormDrawerExpanded(true);
    setDrawerMode('create');
    setDrawerOpen(true);
  };

  const handleEnterEdit = () => {
    if (!drawerItem) return;
    if (drawerItem.sysType === 'BOOKING' || drawerItem.sysType === 'BOOKING_T') {
      setDrawerOpen(false);
      onNavigateToBooking?.();
      return;
    }
    setFormTargetSys(drawerItem.sysType);
    setFormValues({ ...drawerItem.rawFields });
    setCustomSelectWriteMode({});
    setFormPhotoUrl(drawerItem.photoUrl || '');
    setFormDrawerExpanded(true);
    setDrawerMode('edit');
  };

  // Master -> Transaction Jump ("建立新紀錄 (自動跳轉)")
  const handleJumpMasterToTrack = (masterItem: UnifiedCardItem) => {
    const conf = resolveSysConf(masterItem.sysType);
    if (!conf) return;
    const perm = getModuleWritePermission(memberMid, conf.baseKey);
    if (!perm.canCreate) {
      showToast(
        perm.readOnlyReason ||
          `「${perm.softwareTitle}」尚未續約，僅可查看主檔與歷史紀錄，不能新增追蹤資料！`
      );
      return;
    }
    const tKey = `${conf.baseKey}_T`;
    const tConf = resolveSysConf(tKey);
    if (!tConf) return;

    const inheritedName =
      masterItem.rawFields[conf.nameField] || masterItem.title || '';
    const prefill: DynamicRecord = {
      [tConf.nameField]: inheritedName,
    };
    const inheritedPhone = masterItem.rawFields['手機'] || masterItem.rawFields['長者手機'];
    if (inheritedPhone && tConf.fields.some((f) => f.id === '手機')) {
      prefill['手機'] = inheritedPhone;
    }
    if (conf.baseKey === 'PRODUCT' && masterItem.rawFields['價格']) {
      prefill['總金額'] = masterItem.rawFields['價格'];
      prefill['數量'] = '1';
    }

    // Ensure pack is unlocked & switch to _T view
    if (!unlockedPacks.includes(conf.baseKey)) {
      const next = [...unlockedPacks, conf.baseKey];
      persistUnlockedPacks(next);
    }

    setActiveSys(tKey as ActiveSysKey);
    setStatusFilter('ALL');
    setDateFilter('ALL');
    openDrawerCreate(tKey, prefill, masterItem.photoUrl);
    showToast(`已從 ${masterItem.id} 帶入「${inheritedName}」建立新追蹤紀錄！`);
  };

  // Persist save (Create or Edit) to erpEngine or scoped localStorage
  const persistModuleRecord = (
    sysType: string,
    mode: 'create' | 'edit',
    existingId: string | undefined,
    values: DynamicRecord,
    photoUrl: string
  ): DynamicRecord => {
    const conf = resolveSysConf(sysType) || SYS_CONFIG.CONTACT_M;
    const nowStr = new Date().toLocaleDateString();

    if (sysType === 'BOOKING_T' && mode === 'create') {
      const apt = erpEngine.createAppointment({
        ownerMid: memberMid,
        date: values['日期'] || getOffsetDateStr(0),
        timeSlot: values['時間'] || '14:00',
        clientName: values['姓名'],
        clientPhone: values['手機'] || values['電話'] || '未填寫',
        clientTel: values['電話'],
        reason: values['事由'],
        notes: values['備註'],
        detail: values['詳細情況'],
      });
      return { ...values, ID: apt.appointmentId, 更新時間: nowStr };
    }

    if (sysType === 'CONTACT_M') {
      const catVal = values['類別'] || values['狀態'] || conf.defaultCat;
      if (mode === 'edit' && existingId) {
        erpEngine.updateContact(existingId, {
          status: catVal,
          name: values['姓名'],
          phone: values['手機'],
          tel: values['電話'],
          line: values['Line'],
          email: values['Email'],
          address: values['地址'],
          photoUrl,
        });
        return { ...values, 類別: catVal, 狀態: catVal, ID: existingId, 照片連結: photoUrl, 更新時間: nowStr };
      } else {
        const rec = erpEngine.addContact({
          status: catVal,
          name: values['姓名'],
          phone: values['手機'] || '0900-000-000',
          tel: values['電話'],
          line: values['Line'],
          email: values['Email'],
          address: values['地址'],
          photoUrl,
          ownerMid: memberMid,
        });
        return { ...values, 類別: catVal, 狀態: catVal, ID: rec.id, 照片連結: photoUrl, 更新時間: nowStr };
      }
    }

    if (sysType === 'CONTACT_T') {
      if (mode === 'edit' && existingId) {
        erpEngine.updateContactTracking(existingId, {
          status: values['狀態'],
          name: values['姓名'],
          contactDate: values['聯繫日期'],
          contactMethod: values['聯繫方式'],
          discussionContent: values['洽談內容'],
          nextStepPlan: values['下一步計畫'],
          photoUrl,
        });
        return { ...values, ID: existingId, 照片連結: photoUrl, 更新時間: nowStr };
      } else {
        const rec = erpEngine.addContactTracking({
          status: values['狀態'] || conf.defaultCat,
          name: values['姓名'],
          contactDate: values['聯繫日期'] || getOffsetDateStr(0),
          contactMethod: values['聯繫方式'] || 'Line',
          discussionContent: values['洽談內容'] || '完成初步接洽紀錄',
          nextStepPlan: values['下一步計畫'] || '追蹤後續體驗需求',
          photoUrl,
          ownerMid: memberMid,
          memberMid,
        });
        return { ...values, ID: rec.id, 照片連結: photoUrl, 更新時間: nowStr };
      }
    }

    if (sysType === 'EVENT_M') {
      const catVal = values['活動分類'] || values['狀態'] || conf.defaultCat;
      const photoTitle = values['照片標題'] || values['負責人'] || values['活動主題'] || member?.name || memberMid;
      const shootLoc = values['拍攝地點'] || values['地點'] || '活動會場';
      if (mode === 'edit' && existingId) {
        erpEngine.updateEvent(existingId, {
          status: catVal,
          eventTheme: values['活動主題'],
          date: values['日期'] || getOffsetDateStr(0),
          location: shootLoc,
          budget: values['預算'] ?? 0,
          leader: photoTitle,
          notes: values['備註'],
          photoUrl,
        });
        return { ...values, 活動分類: catVal, ID: existingId, 照片連結: photoUrl, 更新時間: nowStr };
      } else {
        const rec = erpEngine.addEvent({
          status: catVal,
          eventTheme: values['活動主題'],
          date: values['日期'] || getOffsetDateStr(0),
          location: shootLoc,
          budget: Number(values['預算']) || 0,
          leader: photoTitle,
          notes: values['備註'],
          photoUrl,
        });
        return { ...values, 活動分類: catVal, ID: rec.id, 照片連結: photoUrl, 更新時間: nowStr };
      }
    }

    if (sysType === 'EVENT_T') {
      const catVal = values['活動分類'] || values['狀態'] || conf.defaultCat;
      const noteVal = values['備註'] || values['內容備註'] || '活動花絮紀錄';
      if (mode === 'edit' && existingId) {
        erpEngine.updateEventTracking(existingId, {
          status: catVal,
          eventTheme: values['活動主題'],
          photoTitle: values['照片標題'],
          shootLocation: values['拍攝地點'],
          contentNotes: noteVal,
          photoUrl,
        });
        return { ...values, 活動分類: catVal, ID: existingId, 照片連結: photoUrl, 更新時間: nowStr };
      } else {
        const rec = erpEngine.addEventTracking({
          status: catVal,
          eventTheme: values['活動主題'],
          photoTitle: values['照片標題'] || values['活動主題'],
          shootLocation: values['拍攝地點'] || '活動會場',
          contentNotes: noteVal,
          photoUrl,
        });
        return { ...values, 活動分類: catVal, ID: rec.id, 照片連結: photoUrl, 更新時間: nowStr };
      }
    }

    // Dynamic Modules scoped per memberMid (localStorage cache + reliable outbox cloud sync)
    const list = loadMemberDynamicRecords(memberMid, sysType);
    if (mode === 'edit' && existingId) {
      const savedRec = { ...values, ID: existingId, 照片連結: photoUrl, 更新時間: nowStr };
      const updated = list.map((r) => (r.ID === existingId ? { ...r, ...savedRec } : r));
      saveMemberDynamicRecords(memberMid, sysType, updated);
      ensurePendingSyncAutoFlushListeners();
      lastWorkspaceSyncPromiseRef.current = syncTaskWithReliableOutbox({
        taskId: `WS:${memberMid}:${sysType}:${existingId}`,
        kind: 'WORKSPACE_RECORD',
        memberMid,
        sysType,
        recordId: existingId,
        record: savedRec,
        createdAt: Date.now(),
        attempts: 0,
      });
      if (sysType === 'TODO_T') {
        void syncMemberTodosToGas(memberMid, 'upsertTodo', { todo: savedRec });
        notifyTodosUpdated(memberMid);
      }
      return savedRec;
    } else {
      const prefix = sysType.slice(0, 2) + (sysType.endsWith('_M') ? 'M' : 'T');
      const newId = `${prefix}-${String(Date.now()).slice(-5)}`;
      const newRec: DynamicRecord = {
        ...values,
        ID: newId,
        照片連結: photoUrl,
        更新時間: nowStr,
      };
      saveMemberDynamicRecords(memberMid, sysType, [newRec, ...list]);
      ensurePendingSyncAutoFlushListeners();
      lastWorkspaceSyncPromiseRef.current = syncTaskWithReliableOutbox({
        taskId: `WS:${memberMid}:${sysType}:${newId}`,
        kind: 'WORKSPACE_RECORD',
        memberMid,
        sysType,
        recordId: newId,
        record: newRec,
        createdAt: Date.now(),
        attempts: 0,
      });
      if (sysType === 'TODO_T') {
        void syncMemberTodosToGas(memberMid, 'upsertTodo', { todo: newRec });
        notifyTodosUpdated(memberMid);
      }
      return newRec;
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setFormPhotoUrl(compressed);
      const kb = Math.max(1, Math.round((compressed.length * 0.75) / 1024));
      showToast(`已完成照片最佳化壓縮（約 ${kb}KB）並載入預覽，請按「儲存」上傳雲端！`);
    } catch (err: any) {
      showToast(err?.message || '載入圖片時發生異常，請重新拍攝或從相簿選取');
    }
    e.target.value = '';
  };

  const handleSaveDrawer = (continueCreating: boolean) => {
    const conf = resolveSysConf(formTargetSys);
    if (!conf) return;

    if (drawerMode === 'create') {
      const perm = getModuleWritePermission(memberMid, formTargetSys);
      if (!perm.canCreate) {
        showToast(
          perm.readOnlyReason ||
            `「${perm.softwareTitle}」未續約，僅能查看舊資料，不可新增紀錄！`
        );
        return;
      }
    }

    // Required field check
    for (const f of conf.fields) {
      if (f.required && !String(formValues[f.id] || '').trim()) {
        showToast(`請填寫必填欄位：${f.label.replace(' 👈*', '').replace(' *', '')}`);
        return;
      }
    }

    // Auto-save any handwritten custom select values so this member can pick them next time
    conf.fields.forEach((f) => {
      if (f.type === 'select') {
        const cleanVal = String(formValues[f.id] || '').trim();
        if (cleanVal && !(f.options || []).includes(cleanVal)) {
          addMemberCustomSelectOption(memberMid, formTargetSys, f.id, cleanVal);
        }
      }
    });

    const isCrmOrEvent = ['CONTACT_M', 'CONTACT_T', 'EVENT_M', 'EVENT_T'].includes(formTargetSys);
    const saved = persistModuleRecord(
      formTargetSys,
      drawerMode === 'edit' ? 'edit' : 'create',
      drawerItem?.id,
      formValues,
      formPhotoUrl
    );

    const syncPromise = isCrmOrEvent
      ? erpEngine.getLastReliableSyncPromise()
      : lastWorkspaceSyncPromiseRef.current;

    const actionLabel =
      drawerMode === 'edit' ? `已更新 ${saved.ID}` : `已新增 ${conf.name} (${saved.ID})`;
    showToast(`${actionLabel}，正在確認雲端備份...`);
    void syncPromise.then((res) => {
      if (res?.synced) {
        showToast(`${actionLabel}，照片與資料已成功備份至雲端！`);
      } else {
        showToast(`${actionLabel}（目前訊號不穩，已先安全暫存本機，連上網路將自動補傳雲端！）`);
      }
    });
    triggerRefresh();

    if (continueCreating) {
      const keepStatus = formValues[conf.catField] || conf.defaultCat;
      setDrawerMode('create');
      setDrawerItem(null);
      setFormPhotoUrl('');
      setCustomSelectWriteMode({});
      setFormValues(
        buildDefaultFormValues(formTargetSys, { [conf.catField]: keepStatus })
      );
    } else {
      setDrawerOpen(false);
    }
  };

  // Workflow Progression Step 1: 開始推進狀態 (自動打卡)
  const handleStartWorkflow = (item: UnifiedCardItem) => {
    const conf = resolveSysConf(item.sysType);
    if (!conf) return;

    let nextStatus = '進行中';
    if (item.status === '預約中') {
      nextStatus = conf.cats.includes('執行中')
        ? '執行中'
        : conf.cats.includes('施作中')
        ? '施作中'
        : '進行中';
    } else if (item.status === '待處理') {
      nextStatus = conf.cats.includes('已出貨')
        ? '已出貨'
        : conf.cats.includes('處理中')
        ? '處理中'
        : '進行中';
    } else if (item.status === '入庫') {
      nextStatus = conf.cats.includes('出庫/吃完') ? '出庫/吃完' : '已完成';
    } else if (item.status === '跟進中') {
      nextStatus = conf.cats.includes('已成交') ? '已成交' : '已結案';
    } else if (item.status === '未繳') {
      nextStatus = conf.cats.includes('已繳') ? '已繳' : '已完成';
    }

    const nowDt = getCurrentDateTimeStr();
    const updatedValues: DynamicRecord = {
      ...item.rawFields,
      [conf.catField]: nextStatus,
    };
    if (conf.fields.some((f) => f.id === '開始時間')) {
      updatedValues['開始時間'] = nowDt;
    }

    persistModuleRecord(item.sysType, 'edit', item.id, updatedValues, item.photoUrl);
    triggerRefresh();
    setDrawerOpen(false);
    showToast(`${item.id} 已推進至「${nextStatus}」（打卡：${nowDt.replace('T', ' ')}）`);
  };

  // Workflow Progression Step 2: Open inline React Checkout Modal
  const handleOpenCheckoutModal = (item: UnifiedCardItem) => {
    const conf = resolveSysConf(item.sysType);
    const amtKey = findAmountFieldId(conf);
    const defaultAmt = amtKey ? item.rawFields[amtKey] || '1000' : '0';
    setCheckoutAmountInput(defaultAmt);
    setCheckoutModalItem(item);
  };

  const handleConfirmCheckout = () => {
    if (!checkoutModalItem) return;
    const conf = resolveSysConf(checkoutModalItem.sysType);
    if (!conf) return;

    const amtKey = findAmountFieldId(conf);
    const finalStatus = conf.cats.includes('已完成')
      ? '已完成'
      : conf.cats.includes('已成交')
      ? '已成交'
      : conf.cats.includes('已訪視')
      ? '已訪視'
      : conf.cats[conf.cats.length - 1] || '已完成';

    const nowDt = getCurrentDateTimeStr();
    const updatedValues: DynamicRecord = {
      ...checkoutModalItem.rawFields,
      [conf.catField]: finalStatus,
    };
    if (conf.fields.some((f) => f.id === '結束時間')) {
      updatedValues['結束時間'] = nowDt;
    }
    if (amtKey) {
      updatedValues[amtKey] = String(Number(checkoutAmountInput) || 0);
    }

    persistModuleRecord(
      checkoutModalItem.sysType,
      'edit',
      checkoutModalItem.id,
      updatedValues,
      checkoutModalItem.photoUrl
    );
    triggerRefresh();
    setCheckoutModalItem(null);
    setDrawerOpen(false);
    showToast(
      amtKey
        ? `結帳完成！${checkoutModalItem.id} 已轉入「${finalStatus}」並計入營收 NT$ ${Number(checkoutAmountInput || 0).toLocaleString()}`
        : `${checkoutModalItem.id} 已確認完成「${finalStatus}」！`
    );
  };

  const resetAllFilters = () => {
    setActiveSys('ALL');
    setStatusFilter('ALL');
    setDateFilter('ALL');
    setSearchTerm('');
    setPlayerItem(null);
    setMobileSidebarOpen(false);
  };

  // Dynamic font helper
  const fontScaleRatio = fontScalePx / 16;

  // Compute grid classes from selected aspect ratio + mobile 單圖/雙圖 toggle
  const getGridClassName = () => {
    const mobileColClass = mobileCardCols === 1 ? 'grid-cols-1' : 'grid-cols-2';
    if (aspectMode === 'detail') {
      return 'grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 max-h-[70vh] overflow-y-auto pr-1';
    }
    if (aspectMode === '3/4') {
      return `grid ${mobileColClass} sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5`;
    }
    if (aspectMode === '1/1') {
      return `grid ${mobileColClass} sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-3.5`;
    }
    return `grid ${mobileColClass} sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-3.5`;
  };

  const getThumbnailAspectStyle = (): React.CSSProperties => {
    return { aspectRatio: getPhotoAspectCssRatio(aspectMode) };
  };

  const renderThumbnailGraphic = (
    item: UnifiedCardItem,
    _compact = false,
    mode: 'card' | 'preview' = 'card'
  ) => {
    const hasValidImg = Boolean(item.photoUrl) && !brokenImages[item.id];
    const resolvedSrc = hasValidImg
      ? upgradeHdPhotoUrl(item.photoUrl, mode === 'preview' ? 1920 : 1200)
      : resolveAiModuleCoverImage(item.baseKey);

    const videoIdRaw = item.rawFields?.['光匣影片ID'];
    const videoMediaId = typeof videoIdRaw === 'string' && videoIdRaw.trim() ? videoIdRaw.trim() : null;

    return (
      <div className="salon-photo-frame w-full h-full flex items-center justify-center relative">
        <img
          src={resolvedSrc}
          alt={item.title}
          loading={mode === 'preview' ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy={hasValidImg ? 'no-referrer' : undefined}
          onError={() => {
            if (hasValidImg) {
              setBrokenImages((prev) => ({ ...prev, [item.id]: true }));
            }
          }}
          className={
            mode === 'preview'
              ? 'salon-photo-img w-full h-full object-cover object-center relative z-10'
              : 'salon-photo-img w-full h-full object-cover object-center relative z-10 group-hover:scale-[1.04]'
          }
        />
        {videoMediaId && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPlayingCardVideo({ mediaId: videoMediaId, title: item.title });
            }}
            title="直接播放光匣影片"
            className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-600/95 hover:bg-rose-500 text-white text-[11px] font-extrabold shadow-lg border border-white/25 cursor-pointer"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>播放影片</span>
          </button>
        )}
      </div>
    );
  };

  // Recursive renderer for scoped ORG_TREE nodes
  const renderOrgBinaryNode = (treeNode: any, depthLeft: number): React.ReactNode => {
    if (!treeNode) return null;
    const isRootOfView = treeNode.nodeId === scopedOrgData?.currentNodeId;
    const isMine = treeNode.mid === memberMid;
    const leftChild = treeNode.children?.find((c: any) => c.placementPosition === 'L');
    const rightChild = treeNode.children?.find((c: any) => c.placementPosition === 'R');

    return (
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setOrgInspectNodeId(treeNode.nodeId)}
          className={`w-48 sm:w-52 rounded-xl border p-2.5 text-left transition-all cursor-pointer shadow-xs ${
            isRootOfView
              ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-blue-400'
              : isMine
              ? 'bg-blue-50 border-blue-300 text-slate-900 hover:border-blue-500'
              : 'bg-white border-slate-200 text-slate-800 hover:border-blue-400'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className={isRootOfView ? 'text-sky-300 font-bold' : 'text-[#065fd4] font-bold'}>
              {treeNode.nodeId}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-semibold ${
                isRootOfView
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {treeNode.placementPosition === 'ROOT' ? 'ROOT' : treeNode.placementPosition === 'L' ? '左線 L' : '右線 R'} · Lv.{treeNode.depth}
            </span>
          </div>
          <div className="font-bold text-xs mt-1 truncate">
            {treeNode.memberName} ({treeNode.mid})
          </div>
          {treeNode.softwareTitle && (
            <div
              className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold truncate max-w-full ${
                isRootOfView
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                  : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
              }`}
            >
              {treeNode.softwareTitle}
            </div>
          )}
          <div className={`text-[10px] mt-0.5 flex items-center justify-between ${isRootOfView ? 'text-slate-300' : 'text-slate-500'}`}>
            <span>推薦: {treeNode.sponsorMid}</span>
            <span className="font-mono font-semibold">收益 {treeNode.totalEarnings} 點</span>
          </div>
        </button>

        {depthLeft > 0 && (leftChild || rightChild) && (
          <div className="mt-4 pt-4 border-t border-dashed border-slate-300 grid grid-cols-2 gap-3 sm:gap-6 relative w-full max-w-3xl">
            <div className="flex flex-col items-center">
              {leftChild ? (
                renderOrgBinaryNode(leftChild, depthLeft - 1)
              ) : (
                <div className="w-40 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-2.5 text-center text-[11px] text-slate-400">
                  左線空缺 (待滑落)
                </div>
              )}
            </div>
            <div className="flex flex-col items-center">
              {rightChild ? (
                renderOrgBinaryNode(rightChild, depthLeft - 1)
              ) : (
                <div className="w-40 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-2.5 text-center text-[11px] text-slate-400">
                  右線空缺 (待滑落)
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Determine whether View Drawer offers _M-> _T or _T workflow actions
  const drawerConf = drawerItem ? resolveSysConf(drawerItem.sysType) : undefined;
  const drawerAmountKey = findAmountFieldId(drawerConf);
  const canStartWorkflow =
    drawerItem &&
    drawerConf &&
    drawerConf.key.endsWith('_T') &&
    STARTABLE_STATUSES.includes(drawerItem.status);
  const canCheckoutComplete =
    drawerItem &&
    drawerConf &&
    drawerConf.key.endsWith('_T') &&
    (EXECUTABLE_STATUSES.includes(drawerItem.status) ||
      (!SETTLED_STATUSES.includes(drawerItem.status) &&
        drawerItem.status !== '取消' &&
        (Boolean(drawerAmountKey) || drawerItem.sysType === 'ELDER_T')));

  const activeThemeMeta =
    BREAKFAST_POS_THEMES.find((t) => t.id === portalThemeId) || BREAKFAST_POS_THEMES[0];
  const darkThemeList = BREAKFAST_POS_THEMES.filter((t) => !t.isLight);
  const lightThemeList = BREAKFAST_POS_THEMES.filter((t) => t.isLight);

  const handleUnifiedSelectSys = (
    tabId: 'HOME' | 'ALL' | 'TODO_BOARD' | 'BOOKING' | 'ORG_TREE' | 'ORDER_STORE'
  ) => {
    setAiQuickMenuOpen(false);
    if (tabId === 'ALL') {
      resetAllFilters();
    } else if (tabId === 'TODO_BOARD') {
      if (!unlockedPacks.includes('TODO')) {
        persistUnlockedPacks([...unlockedPacks, 'TODO']);
      }
      handleSwitchSys('TODO_BOARD');
    } else {
      handleSwitchSys(tabId);
    }
  };

  const workspaceCardContent = (
    <div
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800/90 shadow-xl overflow-hidden flex flex-col relative min-h-[760px]"
      style={{ fontSize: `${fontScalePx}px` }}
    >
      {/* Inline Notification Toast (Zero window.alert) */}
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-slate-100 px-4 py-2.5 rounded-xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ================= WORKSPACE BAR (Only rendered if NOT merged into unifiedTopBar) ================= */}
      {!unifiedTopBar && (
      <header className="h-12 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-2.5 sm:px-3.5 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-30">
        {/* Left: Visible [☰] Detail Drawer Button + Editable Workspace Title */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className="w-8 h-8 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-100 transition-colors cursor-pointer shrink-0"
            title="開啟三條線工作區細節抽屜（AI 選單、字體、圖片格式、底色與雲端）"
            aria-label="開啟工作區三條線細節抽屜"
            aria-expanded={mobileSidebarOpen}
          >
            {mobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {crudMode ? (
            <div className="flex items-center gap-1.5 bg-slate-950 border border-amber-500/80 rounded-lg px-2 py-1">
              <Pencil className="w-3 h-3 text-amber-400 shrink-0" />
              <input
                type="text"
                value={customTexts.workspaceTitle}
                onChange={(e) => updateCustomTexts({ workspaceTitle: e.target.value })}
                aria-label="修改工作區標題"
                className="w-28 sm:w-40 bg-transparent text-xs sm:text-sm font-bold text-amber-200 focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleSwitchSys('ALL')}
              className="text-xs sm:text-sm font-bold text-slate-100 hover:text-emerald-400 whitespace-nowrap truncate max-w-[130px] sm:max-w-[180px] transition-colors cursor-pointer"
            >
              {customTexts.workspaceTitle}
            </button>
          )}
        </div>

        {/* Center: Visible Single-Line Scrollable Quick Sub-Tabs */}
        <nav
          aria-label="工作區快速分頁"
          className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1 sm:gap-3 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'ALL', label: 'AI選單' },
              {
                id: 'TODO_BOARD',
                label: overdueTodoCount > 0 ? `待辦 (${overdueTodoCount}逾期)` : `待辦 (${sysCounts.TODO_T || 0})`,
              },
              { id: 'BOOKING', label: `預約 (${sysCounts.BOOKING || 0})` },
            ] as const
          ).map((tab) => {
            const isActive =
              (tab.id === 'ALL' && (aiQuickMenuOpen || activeSys === 'ALL')) ||
              (tab.id !== 'ALL' &&
                !aiQuickMenuOpen &&
                (activeSys === tab.id ||
                  (tab.id === 'TODO_BOARD' && (activeSys === 'TODO_M' || activeSys === 'TODO_T'))));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'ALL') {
                    setAiQuickMenuOpen((v) => !v);
                  } else if (tab.id === 'TODO_BOARD') {
                    setAiQuickMenuOpen(false);
                    if (!unlockedPacks.includes('TODO')) {
                      persistUnlockedPacks([...unlockedPacks, 'TODO']);
                    }
                    handleSwitchSys('TODO_BOARD');
                  } else {
                    setAiQuickMenuOpen(false);
                    handleSwitchSys(tab.id);
                  }
                }}
                className={`h-12 px-2.5 sm:px-3.5 text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-emerald-400 border-emerald-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Search Toggle + Cloud Sync + Share + Add + CRUD Lock/Save */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            title="搜尋姓名、商品、活動、預約單或 ID"
            aria-label="切換搜尋列"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              mobileSearchOpen || searchTerm
                ? 'bg-sky-950/70 border-sky-500/60 text-sky-300'
                : 'bg-slate-950/80 hover:bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void syncWorkspaceFromCloud(true)}
            disabled={workspaceCloudSyncing}
            title="立即同步手機與桌機雲端資料與照片"
            className="w-8 h-8 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-700 text-sky-400 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${workspaceCloudSyncing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleToggleShareMode}
            title="多選分享至 LINE 群組"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              shareMode
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-slate-950/80 hover:bg-slate-800 border-slate-700 text-emerald-400'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={Boolean(activeModulePerm && !activeModulePerm.canCreate)}
            onClick={() => openDrawerCreate()}
            title={
              activeModulePerm && !activeModulePerm.canCreate
                ? '此 AI 軟體未續約：僅能查看舊資料，不能新增資料'
                : '新增目前模組專屬資料'
            }
            className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              activeModulePerm && !activeModulePerm.canCreate
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
            }`}
          >
            {activeModulePerm && !activeModulePerm.canCreate ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">新增</span>
          </button>

          {crudMode ? (
            <button
              type="button"
              onClick={handleSaveAndLockCrud}
              title="存檔並返回乾淨正式頁面"
              className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>存檔</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenCrudPasswordModal}
              title="頁面修改（需輸入密碼解鎖）"
              className="h-8 px-2.5 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/70 text-amber-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">頁面修改</span>
              <Lock className="w-3 h-3 opacity-80" />
            </button>
          )}
        </div>
      </header>
      )}

      {/* ================= AI 選單：早餐店 POS 風格視覺圖卡快選網格 ================= */}
      {aiQuickMenuOpen && (() => {
        const aiMenuCards: AiMenuVisualCardItem[] = [
          {
            id: 'ai-menu-senior-photo-receipt',
            category: '私人日常',
            subTag: '免打字簽收',
            title: '聚會拍照簽收（免打字）',
            desc: '比照專業運送拍照簽收：一鍵拍照、自動壓印時間地點與手指簽名',
            countLabel: `${sysCounts.EVENT_T || 0} 筆`,
            actionHint: '一鍵拍照',
            imageUrl: resolveAiModuleCoverImage('EVENT'),
            primaryLabel: '立即拍照簽收',
            highlight: true,
            onPrimaryClick: () => {
              setAiQuickMenuOpen(false);
              setSeniorReceiptOpen(true);
            },
          },
          {
            id: 'ai-menu-all',
            category: '總覽',
            subTag: '全模組明細',
            title: '全部資料總覽',
            desc: '檢視全部模組主檔與流水紀錄',
            countLabel: `${sysCounts.ALL || 0} 筆`,
            actionHint: '點擊檢視',
            imageUrl: resolveAiModuleCoverImage('ALL'),
            primaryLabel: '開啟',
            isActive: activeSys === 'ALL',
            onPrimaryClick: () => {
              resetAllFilters();
              setAiQuickMenuOpen(false);
            },
          },
          ...orderedSidebarPacks.map<AiMenuVisualCardItem>((pack) => {
            const mKey = `${pack.baseKey}_M`;
            const tKey = `${pack.baseKey}_T`;
            const mConf = resolveSysConf(mKey);
            const tConf = resolveSysConf(tKey);
            const packCount = (sysCounts[mKey] || 0) + (sysCounts[tKey] || 0);
            const primaryConf = mConf || tConf;
            const isPackActive = activeSys === mKey || activeSys === tKey;
            const isPersonalPack = ['CONTACT', 'EVENT', 'GROCERY', 'ELDER'].includes(pack.baseKey);

            return {
              id: `ai-menu-pack-${pack.baseKey}`,
              category: pack.isCustom ? '自訂模組' : isPersonalPack ? '私人日常' : '專業模組',
              subTag: pack.isCustom ? '自訂系統' : tConf ? '主檔 · 明細' : '資料管理',
              title: pack.title,
              desc: primaryConf?.name || pack.title,
              countLabel: `${packCount} 筆`,
              actionHint: '點擊進入',
              imageUrl: resolveAiModuleCoverImage(pack.baseKey),
              primaryLabel: mConf ? '主檔' : '進入',
              secondaryLabel:
                mConf && tConf ? `明細 (${sysCounts[tKey] || 0})` : undefined,
              isActive: isPackActive,
              onPrimaryClick: () => {
                if (primaryConf) {
                  handleSwitchSys(primaryConf.key);
                }
                setAiQuickMenuOpen(false);
              },
              onSecondaryClick:
                mConf && tConf
                  ? () => {
                      handleSwitchSys(tConf.key);
                      setAiQuickMenuOpen(false);
                    }
                  : undefined,
            };
          }),
          {
            id: 'ai-menu-todo',
            category: '私人日常',
            subTag: '拖曳看板',
            title: '個人待辦任務面板',
            desc: '每日待辦事項與到期提醒',
            countLabel: `${sysCounts.TODO_T || 0} 筆`,
            actionHint: '點擊進入',
            imageUrl: resolveAiModuleCoverImage('TODO'),
            primaryLabel: '進入',
            alertText: overdueTodoCount > 0 ? `${overdueTodoCount} 逾期` : undefined,
            isActive: activeSys === 'TODO_BOARD' || activeSys === 'TODO_T',
            onPrimaryClick: () => {
              handleSwitchSys('TODO_BOARD');
              setAiQuickMenuOpen(false);
            },
          },
          {
            id: 'ai-menu-booking',
            category: '私人日常',
            subTag: '時段排程',
            title: '個人預約系統',
            desc: '管理預約時段與客戶自助預約',
            countLabel: `${sysCounts.BOOKING || 0} 筆`,
            actionHint: '點擊進入',
            imageUrl: resolveAiModuleCoverImage('BOOKING'),
            primaryLabel: '進入',
            isActive: activeSys === 'BOOKING',
            onPrimaryClick: () => {
              handleSwitchSys('BOOKING');
              setAiQuickMenuOpen(false);
            },
          },
          ...(onOpenBoardroom
            ? [
                {
                  id: 'ai-menu-executive-boardroom',
                  category: '企業高管與專業模組',
                  subTag: '月租專業版',
                  title: '企業高管 AI 會議室',
                  desc: '多人簡報、分組討論、即時逐字稿與 Gemini AI 寫入 ERP 代辦',
                  countLabel: '30天免費體驗',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('TODO'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenBoardroom();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenFamilyErp
            ? [
                {
                  id: 'ai-menu-family-ledger-erp',
                  category: '企業高管與專業模組',
                  subTag: '免費體驗 30 天・月租 300 元',
                  title: '家庭日常生活收支明細＆進銷存系統（主檔・副檔・查詢）',
                  desc: '涵蓋食衣住行育樂、醫療、保險、旅行與孝親稅捐全家收支流水帳，搭配生活物資進貨／領用耗用／盤點庫存連動與多維查詢匯出',
                  countLabel: '30天免費體驗',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('TODO'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenFamilyErp('ledger');
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenGreetingCards
            ? [
                {
                  id: 'ai-menu-greeting-card-studio',
                  category: '企業高管與專業模組',
                  subTag: '免費體驗 30 天・月租 100 元',
                  title: '親朋好友平時節慶關懷專業照片圖卡系統',
                  desc: '套用精選實拍底圖或上傳個人照片，一鍵製作早安晚安、天冷叮嚀、生日與傳統節慶無浮水印高畫質圖卡並傳送 LINE 親友',
                  countLabel: '30天免費體驗',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('EVENT'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenGreetingCards();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenThemedPavilions
            ? [
                {
                  id: 'ai-menu-themed-live-pavilions',
                  category: '企業高管與專業模組',
                  subTag: '共用系統引擎・5 大主題館',
                  title: '五大特色主題直播館｜球賽・藝人・植寵水族認養',
                  desc: '在地社區球賽冠名贊助與親友加油、街頭藝人掃碼打賞點歌，以及植物園果樹契作、寵物公益認養與水族館生態認養直播',
                  countLabel: '5 大直播主題館',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('EVENT'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenThemedPavilions('sports');
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenCivicOffice
            ? [
                {
                  id: 'ai-menu-civic-office-hub',
                  category: '企業高管與專業模組',
                  subTag: '民代・里鄰長專用',
                  title: '立委・議員・里長・鄰長｜政務選服輔助系統',
                  desc: '選民陳情會勘追蹤、紅白帖跑攤管理、活動拍照攝影直播區、里鄰廣播語音播報、獨居長輩關懷與 AI 政務起草',
                  countLabel: '6 大選服模組',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('CRM'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenCivicOffice();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenAiResearch
            ? [
                {
                  id: 'ai-menu-ai-research-docs',
                  category: '企業高管與專業模組',
                  subTag: '即時查證・研究文件',
                  title: 'AI 專業專題資料文件搜尋',
                  desc: '即時網路檢索最新資料、附引證來源、自動生成白皮書／SOP／簡報大綱並匯出 Word',
                  countLabel: 'AI 專題書庫',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('JOURNAL'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenAiResearch();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenStageHost
            ? [
                {
                  id: 'ai-menu-ceremony-host',
                  category: '主持與娛樂舞台系統',
                  subTag: '婚喪喜慶・大會',
                  title: '婚喪喜慶・大會主持人系統',
                  desc: '婚禮喜宴、追思告別式、壽宴與大會流程表、大字提詞機、唱名與音效控台',
                  countLabel: '4大典禮模式',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('EVENTS'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenStageHost('ceremony');
                  },
                } as AiMenuVisualCardItem,
                {
                  id: 'ai-menu-gala-host',
                  category: '主持與娛樂舞台系統',
                  subTag: '尾牙春酒・晚會',
                  title: '晚會主持人專業系統',
                  desc: '互動摸彩抽獎機、大螢幕開獎投影、分組即時記分板、倒數 3-2-1 與帶動音效',
                  countLabel: '抽獎・記分板',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('MARKETING'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenStageHost('gala');
                  },
                } as AiMenuVisualCardItem,
                {
                  id: 'ai-menu-karaoke-ktv',
                  category: '主持與娛樂舞台系統',
                  subTag: 'KTV・掃碼點歌',
                  title: '卡拉OK點歌系統',
                  desc: '號碼點歌、國台日粵金曲庫、手機掃碼同步點歌、升降 Key、人聲麥克風回音與全螢幕大電視',
                  countLabel: '手機掃碼點歌',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('LIVESTREAM'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenStageHost('karaoke');
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenBreakfastSystem
            ? [
                {
                  id: 'ai-menu-breakfast-pos',
                  category: '企業高管與專業模組',
                  subTag: '獨立模組專業版',
                  title: '專屬早餐店 POS 系統（專業版）',
                  desc: '掃碼點餐、菜單編輯、廚房出餐、收銀結帳與原料進銷存',
                  countLabel: '30天體驗',
                  actionHint: '點擊進入',
                  imageUrl: resolveAiModuleCoverImage('BREAKFAST'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenBreakfastSystem();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenHairSalonSystem
            ? [
                {
                  id: 'ai-menu-hair-salon-pos',
                  category: '餐飲與訂購',
                  subTag: '美業沙龍',
                  title: '美髮沙龍 POS 智慧系統',
                  desc: '髮長加價、現場工位、設計師業績、染膏 BOM 與髮型履歷',
                  countLabel: '全新上線',
                  actionHint: '點擊進入',
                  imageUrl: SALON_HERO_COVER_PHOTO,
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenHairSalonSystem();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          ...(onOpenLightBoxStudio
            ? [
                {
                  id: 'ai-menu-lightbox-studio',
                  category: '活動與商務',
                  subTag: '光匣拍攝',
                  title: '光匣｜專業拍照與錄影',
                  desc: '正中裁切比例、樂齡大字語音、電影監看輔助與離線存證媒體庫',
                  countLabel: '全新模組',
                  actionHint: '點擊開啟',
                  imageUrl: resolveAiModuleCoverImage('EVENT'),
                  primaryLabel: '開啟',
                  highlight: true,
                  onPrimaryClick: () => {
                    setAiQuickMenuOpen(false);
                    onOpenLightBoxStudio();
                  },
                } as AiMenuVisualCardItem,
              ]
            : []),
          {
            id: 'ai-menu-order-store',
            category: '餐飲與訂購',
            subTag: '模組加購',
            title: 'AI 軟體訂購中心',
            desc: '開通更多行業 AI 模組與續約管理',
            countLabel: '30天免費',
            actionHint: '點擊前往',
            imageUrl: resolveAiModuleCoverImage('ORDER_STORE'),
            primaryLabel: '前往',
            highlight: true,
            isActive: activeSys === 'ORDER_STORE',
            onPrimaryClick: () => {
              handleSwitchSys('ORDER_STORE');
              setAiQuickMenuOpen(false);
            },
          },
        ];

        return (
          <section
            aria-label="AI 選單圖卡"
            className="bg-slate-950/95 border-b border-slate-800 px-3 sm:px-5 py-3.5 max-h-[78vh] overflow-y-auto"
          >
            <div className="max-w-6xl mx-auto">
              <MemberAiMenuCardGrid
                items={aiMenuCards}
                searchPlaceholder="快搜 AI 選單..."
                headerLeft={
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-sm font-bold text-slate-100 truncate">
                      AI 選單圖卡
                    </span>
                    <span className="text-xs text-slate-400 hidden sm:inline whitespace-nowrap">
                      · 依分類快篩或搜尋點選進入
                    </span>
                  </div>
                }
                headerRight={
                  <button
                    type="button"
                    onClick={() => setAiQuickMenuOpen(false)}
                    aria-label="收合 AI 選單圖卡"
                    className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <span>收合</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                }
              />
            </div>
          </section>
        );
      })()}

      {/* Collapsible Search Bar (only when explicitly toggled open via search button) */}
      {mobileSearchOpen && (
        <div className="bg-slate-900/95 border-b border-slate-800 px-3 sm:px-4 py-2 flex items-center gap-2">
          <div className="flex-1 max-w-xl mx-auto h-9 bg-slate-950 border border-slate-700 focus-within:border-emerald-500 rounded-lg px-3 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                const v = e.target.value;
                setSearchTerm(v);
                if (activeSys === 'HOME' && v.trim()) {
                  setActiveSys('ALL');
                }
              }}
              placeholder={
                activeConf
                  ? activeConf.searchMsg.replace('🔍 ', '')
                  : '搜尋姓名、商品、活動、預約單或 ID...'
              }
              className="w-full bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="清除搜尋文字"
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setMobileSearchOpen(false);
            }}
            className="text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap cursor-pointer px-2"
          >
            關閉
          </button>
        </div>
      )}

      {/* Password-Protected CRUD Master Control Strip (Visible ONLY when unlocked) */}
      {crudMode && (
        <div className="bg-amber-950/60 border-b border-amber-500/50 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200 font-bold">
            <Unlock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>頁面修改（CRUD）已解鎖 · 可修改標題、底色、個人需求、職業與選單順序</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onChangePortalTheme && (
              <button
                type="button"
                onClick={() => setCrudPaletteOpen((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/60 text-amber-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>底色：{activeThemeMeta.label}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAddSidebarModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-sky-400" />
              <span>增項目</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSidebarReorderMode(true);
                setMobileSidebarOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <GripVertical className="w-3.5 h-3.5 text-amber-400" />
              <span>選單換位</span>
            </button>
            <button
              type="button"
              onClick={() => setPackModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              <span>開通模組</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCrudNewPassInput('');
                setCrudChangePassModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>改密碼</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAndLockCrud}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>存檔並返回</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= MAIN WRAPPER (On-Demand Slide-Out Drawer + Full-Width Content) ================= */}
      <div className="flex flex-1 relative">
        <div
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden={!mobileSidebarOpen}
          className={`fixed inset-0 bg-black/55 backdrop-blur-[2px] z-[59] transition-opacity duration-200 ${
            mobileSidebarOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* RIGHT THREE-LINE [☰] CATEGORIZED COLLAPSIBLE DETAIL DRAWER */}
        <aside
          aria-label="右側工作區細節收納抽屜"
          className={`bg-slate-900 border-l border-slate-800 text-slate-100 flex flex-col shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] fixed inset-y-0 right-0 z-[60] w-[310px] max-w-[88vw] shadow-2xl ${
            mobileSidebarOpen
              ? 'translate-x-0 pointer-events-auto'
              : 'translate-x-full pointer-events-none'
          }`}
        >
          {/* Drawer Top Bar */}
          <div className="flex items-center justify-between px-3.5 h-13 border-b border-slate-800 shrink-0 gap-2">
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-100 truncate">工作區細節收納選單</div>
              <div className="text-[11px] font-mono text-emerald-400 truncate">
                {member?.mid || memberMid} · 依分類開合細節
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const allOpen =
                    drawerSections.nav &&
                    drawerSections.modules &&
                    drawerSections.font &&
                    drawerSections.image &&
                    drawerSections.theme &&
                    drawerSections.cloud;
                  const nextVal = !allOpen;
                  setDrawerSections({
                    nav: nextVal,
                    modules: nextVal,
                    font: nextVal,
                    image: nextVal,
                    theme: nextVal,
                    cloud: nextVal,
                  });
                  const nextPacks: Record<string, boolean> = {};
                  orderedSidebarPacks.forEach((p) => {
                    nextPacks[p.baseKey] = nextVal;
                  });
                  setExpandedDrawerPacks(nextPacks);
                }}
                className="h-8 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 whitespace-nowrap cursor-pointer"
              >
                {drawerSections.nav &&
                drawerSections.modules &&
                drawerSections.font &&
                drawerSections.image &&
                drawerSections.theme &&
                drawerSections.cloud
                  ? '全收合'
                  : '全展開'}
              </button>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="收合模組抽屜"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Drawer Scroll Body: Quick Shortcuts + Sync/Share + Categorized Collapsible Detail Accordions */}
          <div className="flex-1 overflow-y-auto p-2.5 pb-6 space-y-2.5">
            {/* Primary Right-Drawer Shortcuts: 組織網 / 訂購中心 / 雲端 / 早餐店 */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAiQuickMenuOpen(false);
                  handleSwitchSys('ORG_TREE');
                  setMobileSidebarOpen(false);
                }}
                className={`h-9 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  activeSys === 'ORG_TREE'
                    ? 'bg-emerald-600/20 border-emerald-500/70 text-emerald-300'
                    : 'bg-slate-950/85 hover:bg-slate-800 border-slate-800 text-slate-200'
                }`}
              >
                <Network className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">組織網</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAiQuickMenuOpen(false);
                  handleSwitchSys('ORDER_STORE');
                  setMobileSidebarOpen(false);
                }}
                className={`h-9 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  activeSys === 'ORDER_STORE'
                    ? 'bg-amber-950/70 border-amber-500/70 text-amber-300'
                    : 'bg-slate-950/85 hover:bg-slate-800 border-slate-800 text-slate-200'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">訂購中心</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setCloudModalOpen(true);
                }}
                className="h-9 px-2.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-800 text-sky-400 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">雲端 ({cloudVault.sheetTabs.length})</span>
              </button>

              {onOpenBreakfastSystem && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSidebarOpen(false);
                    onOpenBreakfastSystem();
                  }}
                  className="h-9 px-2.5 rounded-lg bg-amber-950/40 hover:bg-amber-950/70 border border-amber-500/45 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">早餐店 POS</span>
                </button>
              )}

              {onOpenHairSalonSystem && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSidebarOpen(false);
                    onOpenHairSalonSystem();
                  }}
                  className="h-9 px-2.5 rounded-lg bg-amber-950/35 hover:bg-amber-950/65 border border-amber-500/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">美髮沙龍 POS</span>
                </button>
              )}

              {onOpenLightBoxStudio && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileSidebarOpen(false);
                    onOpenLightBoxStudio();
                  }}
                  className="h-9 px-2.5 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/60 text-[#F3F4F6] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0 text-[#E5A93B]" />
                  <span className="truncate">光匣拍照錄影</span>
                </button>
              )}
            </div>

            {/* Quick Action Strip: Cloud Sync & LINE Share */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void syncWorkspaceFromCloud(true)}
                disabled={workspaceCloudSyncing}
                className="h-8 px-2.5 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-800 text-sky-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${workspaceCloudSyncing ? 'animate-spin' : ''}`} />
                <span>雲端同步</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleToggleShareMode();
                  setMobileSidebarOpen(false);
                }}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  shareMode
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-emerald-400'
                }`}
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>{shareMode ? '結束分享' : 'LINE 分享'}</span>
              </button>
            </div>

            {/* DETAIL GROUP 1: 快速工作區分頁 */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleDrawerSection('nav')}
                aria-expanded={drawerSections.nav}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Home className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">快速工作區分頁</span>
                </div>
                {drawerSections.nav ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {drawerSections.nav && (
                <div className="px-2 pb-2 pt-1 space-y-1 border-t border-slate-800/80">
                  {sidebarTopOrder.map((navId, navIdx) => {
                    const isDragTarget = dragOverTopId === navId && draggedTopId !== navId;
                    const isBeingDragged = draggedTopId === navId;

                    const renderCoreButton = () => {
                      if (navId === 'ALL') {
                        return (
                          <button
                            type="button"
                            onClick={resetAllFilters}
                            className={`flex-1 min-w-0 flex items-center px-2.5 h-9 gap-2.5 rounded-lg transition-colors cursor-pointer ${
                              activeSys === 'ALL'
                                ? 'bg-slate-800 font-bold text-emerald-400'
                                : 'hover:bg-slate-800/70 text-slate-300'
                            }`}
                          >
                            <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="text-xs truncate">全部模組總覽 ({sysCounts.ALL || 0})</span>
                          </button>
                        );
                      }
                      if (navId === 'ORG_TREE') {
                        return (
                          <button
                            type="button"
                            onClick={() => handleSwitchSys('ORG_TREE')}
                            className={`flex-1 min-w-0 flex items-center px-2.5 h-9 gap-2.5 rounded-lg transition-colors cursor-pointer ${
                              activeSys === 'ORG_TREE'
                                ? 'bg-slate-800 font-bold text-emerald-400'
                                : 'hover:bg-slate-800/70 text-slate-300'
                            }`}
                          >
                            <Network className="w-4 h-4 text-indigo-400 shrink-0" />
                            <span className="text-xs truncate">組織網矩陣 ({memberMid})</span>
                          </button>
                        );
                      }
                      if (navId === 'BOOKING') {
                        return (
                          <button
                            type="button"
                            onClick={() => handleSwitchSys('BOOKING')}
                            className={`flex-1 min-w-0 flex items-center px-2.5 h-9 justify-between gap-2 rounded-lg transition-colors cursor-pointer ${
                              activeSys === 'BOOKING'
                                ? 'bg-slate-800 font-bold text-emerald-400'
                                : 'hover:bg-slate-800/70 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center min-w-0 gap-2.5">
                              <CalendarClock className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span className="text-xs truncate">AI 個人預約</span>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-emerald-400 font-semibold shrink-0">
                              {sysCounts.BOOKING || 0}
                            </span>
                          </button>
                        );
                      }
                      if (navId === 'TODO_BOARD') {
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (!unlockedPacks.includes('TODO')) {
                                const next = [...unlockedPacks, 'TODO'];
                                persistUnlockedPacks(next);
                                syncMemberPurchasedProductsToNodes(memberMid);
                                notifyNodesUpdated(memberMid);
                                onNodesChanged?.();
                                showToast('已免費開通「代辦事項系統 (TODO_M/T)」30 天體驗並同步加入名下節點清冊！');
                              }
                              handleSwitchSys('TODO_BOARD');
                            }}
                            className={`flex-1 min-w-0 flex items-center px-2.5 h-9 justify-between gap-2 rounded-lg transition-colors cursor-pointer ${
                              activeSys === 'TODO_BOARD' || activeSys === 'TODO_M' || activeSys === 'TODO_T'
                                ? 'bg-slate-800 font-bold text-emerald-400'
                                : 'hover:bg-slate-800/70 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center min-w-0 gap-2.5">
                              <ListTodo className="w-4 h-4 text-sky-400 shrink-0" />
                              <span className="text-xs truncate">個人待辦任務面板</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {overdueTodoCount > 0 && (
                                <span className="text-[10px] font-bold text-rose-400 tabular-nums">
                                  {overdueTodoCount}逾期
                                </span>
                              )}
                              <span className="text-[11px] font-mono tabular-nums text-sky-400 font-semibold">
                                {sysCounts.TODO_T || 0}
                              </span>
                            </div>
                          </button>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => handleSwitchSys('ORDER_STORE')}
                          className={`flex-1 min-w-0 flex items-center px-2.5 h-9 justify-between gap-2 rounded-lg transition-colors cursor-pointer ${
                            activeSys === 'ORDER_STORE'
                              ? 'bg-amber-950/70 font-bold text-amber-300'
                              : 'hover:bg-slate-800/70 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center min-w-0 gap-2.5">
                            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-xs truncate">AI 軟體訂購系統</span>
                          </div>
                          <span className="text-[10px] font-bold text-amber-400 shrink-0">30天免費</span>
                        </button>
                      );
                    };

                    return (
                      <div
                        key={navId}
                        draggable={crudMode}
                        onDragStart={(e) => {
                          if (!crudMode) return;
                          setDraggedTopId(navId);
                          setDraggedPackKey(null);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `TOP::${navId}`);
                        }}
                        onDragOver={(e) => {
                          if (!draggedTopId) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverTopId !== navId) setDragOverTopId(navId);
                        }}
                        onDragLeave={() => {
                          if (dragOverTopId === navId) setDragOverTopId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedTopId && draggedTopId !== navId) {
                            reorderTopNav(draggedTopId, navId);
                            showToast('已更新選單排序！');
                          }
                          setDraggedTopId(null);
                          setDragOverTopId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedTopId(null);
                          setDragOverTopId(null);
                        }}
                        className={`group flex items-center gap-0.5 rounded-lg transition-all ${
                          isDragTarget ? 'ring-2 ring-emerald-500 bg-emerald-950/40' : ''
                        } ${isBeingDragged ? 'opacity-45' : ''}`}
                      >
                        {crudMode && (
                          <span
                            title="按住拖移可換位"
                            className="p-1 text-slate-500 group-hover:text-amber-400 cursor-grab active:cursor-grabbing shrink-0"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {renderCoreButton()}
                        {crudMode && sidebarReorderMode && (
                          <div className="flex items-center gap-0.5 pr-1 shrink-0">
                            <button
                              type="button"
                              disabled={navIdx === 0}
                              onClick={() => moveTopNavByOffset(navId, -1)}
                              aria-label="上移"
                              className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={navIdx === sidebarTopOrder.length - 1}
                              onClick={() => moveTopNavByOffset(navId, 1)}
                              aria-label="下移"
                              className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* DETAIL GROUP 2: 我的 AI 選單（分模組開合主檔／明細） */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <div className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors">
                <button
                  type="button"
                  onClick={() => toggleDrawerSection('modules')}
                  aria-expanded={drawerSections.modules}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">
                    我的 AI 選單 ({orderedSidebarPacks.length})
                  </span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {crudMode ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setAddSidebarModalOpen(true)}
                        className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        <span>增項目</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSidebarReorderMode((v) => !v)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer whitespace-nowrap ${
                          sidebarReorderMode
                            ? 'bg-amber-600 text-white border-amber-500'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                        }`}
                      >
                        {sidebarReorderMode ? '完成' : '換位'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSidebarOpen(false);
                        handleOpenCrudPasswordModal();
                      }}
                      className="text-[10px] font-semibold text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      <span>解鎖</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleDrawerSection('modules')}
                    aria-label="開合 AI 選單分組"
                    className="text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {drawerSections.modules ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {drawerSections.modules && (
                <div className="px-2 pb-2.5 pt-1.5 space-y-1.5 border-t border-slate-800/80">
                  {crudMode && sidebarReorderMode && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-200">
                      <span>拖移 ⋮⋮ 或點 ↑↓ 換位</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSidebarPackOrder([]);
                          saveMemberSidebarPackOrder(memberMid, []);
                          setSidebarTopOrder([...DEFAULT_SIDEBAR_TOP_ORDER]);
                          saveMemberSidebarTopOrder(memberMid, [...DEFAULT_SIDEBAR_TOP_ORDER]);
                          showToast('已恢復選單預設順序');
                        }}
                        className="font-bold text-amber-300 hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>重設</span>
                      </button>
                    </div>
                  )}

                  {orderedSidebarPacks.map((pack, packIdx) => {
                    const IconComp = pack.isCustom ? Layers : getPackIcon(pack.baseKey);
                    const mKey = `${pack.baseKey}_M`;
                    const tKey = `${pack.baseKey}_T`;
                    const mConf = resolveSysConf(mKey);
                    const tConf = resolveSysConf(tKey);
                    const subConfs = [mConf, tConf].filter((c): c is SysModuleConfig => Boolean(c));
                    const packTotalCount =
                      (sysCounts[mKey] || 0) + (sysCounts[tKey] || 0);
                    const isPackActive = activeSys === mKey || activeSys === tKey;
                    const isPackExpanded =
                      expandedDrawerPacks[pack.baseKey] !== undefined
                        ? expandedDrawerPacks[pack.baseKey]
                        : isPackActive || sidebarReorderMode;
                    const isDragTarget = dragOverPackKey === pack.baseKey && draggedPackKey !== pack.baseKey;
                    const isBeingDragged = draggedPackKey === pack.baseKey;

                    return (
                      <div
                        key={pack.baseKey}
                        draggable={crudMode}
                        onDragStart={(e) => {
                          if (!crudMode) return;
                          setDraggedPackKey(pack.baseKey);
                          setDraggedTopId(null);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `PACK::${pack.baseKey}`);
                        }}
                        onDragOver={(e) => {
                          if (!draggedPackKey) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverPackKey !== pack.baseKey) setDragOverPackKey(pack.baseKey);
                        }}
                        onDragLeave={() => {
                          if (dragOverPackKey === pack.baseKey) setDragOverPackKey(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedPackKey && draggedPackKey !== pack.baseKey) {
                            reorderPackKeys(draggedPackKey, pack.baseKey);
                            showToast(`已調整「${pack.title}」選單順序！`);
                          }
                          setDraggedPackKey(null);
                          setDragOverPackKey(null);
                        }}
                        onDragEnd={() => {
                          setDraggedPackKey(null);
                          setDragOverPackKey(null);
                        }}
                        className={`rounded-lg border transition-all ${
                          isDragTarget
                            ? 'ring-2 ring-emerald-500 bg-emerald-950/40 border-emerald-500/60'
                            : isPackActive
                              ? 'bg-slate-900/90 border-emerald-500/40'
                              : 'bg-slate-900/40 border-slate-800/80'
                        } ${isBeingDragged ? 'opacity-45' : ''}`}
                      >
                        {/* Module Pack Accordion Row */}
                        <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {crudMode && (
                              <span
                                title="按住拖移換位"
                                className="text-slate-500 hover:text-amber-400 cursor-grab active:cursor-grabbing shrink-0"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleDrawerPack(pack.baseKey)}
                              aria-expanded={isPackExpanded}
                              className="flex-1 min-w-0 flex items-center justify-between gap-1.5 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <IconComp
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isPackActive ? 'text-emerald-400' : 'text-sky-400'
                                  }`}
                                />
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isPackActive ? 'text-emerald-300' : 'text-slate-200'
                                  }`}
                                >
                                  {pack.title}
                                </span>
                                {pack.isCustom && (
                                  <span className="text-[10px] text-sky-400 shrink-0">·自訂</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                  {packTotalCount}
                                </span>
                                {isPackExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                )}
                              </div>
                            </button>
                          </div>

                          {crudMode && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              {sidebarReorderMode && (
                                <>
                                  <button
                                    type="button"
                                    disabled={packIdx === 0}
                                    onClick={() => movePackByOffset(pack.baseKey, -1)}
                                    aria-label="上移項目"
                                    className="p-0.5 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={packIdx === orderedSidebarPacks.length - 1}
                                    onClick={() => movePackByOffset(pack.baseKey, 1)}
                                    aria-label="下移項目"
                                    className="p-0.5 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              {pack.isCustom && sidebarReorderMode && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCustomSidebarModule(pack.baseKey, pack.title)}
                                  title="移除此自訂選單項目"
                                  className="p-0.5 rounded hover:bg-rose-950 text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Expandable Sub-Details: 主檔 & 追蹤/明細 */}
                        {isPackExpanded && subConfs.length > 0 && (
                          <div className="px-1.5 pb-1.5 pt-1 space-y-1 border-t border-slate-800/70">
                            {subConfs.map((conf) => {
                              const isActive = activeSys === conf.key;
                              return (
                                <button
                                  key={conf.key}
                                  type="button"
                                  onClick={() => handleSwitchSys(conf.key)}
                                  className={`w-full flex items-center px-2.5 h-8 justify-between rounded-md transition-colors cursor-pointer ${
                                    isActive
                                      ? 'bg-emerald-600/20 border border-emerald-500/40 font-bold text-emerald-300'
                                      : 'hover:bg-slate-800/80 text-slate-300'
                                  }`}
                                >
                                  <span className="text-[11px] truncate">• {conf.name}</span>
                                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                                    {sysCounts[conf.key] || 0}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {crudMode && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setAddSidebarModalOpen(true)}
                        className="py-1.5 px-2 rounded-lg border border-dashed border-slate-700 hover:border-emerald-500 text-slate-300 hover:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>自訂選單</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPackModalOpen(true)}
                        className="py-1.5 px-2 rounded-lg border border-slate-700 hover:border-sky-500 bg-slate-900 text-sky-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>開通模組</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* DETAIL GROUP 3: 字體與字級設定 */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleDrawerSection('font')}
                aria-expanded={drawerSections.font}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">字體與字級設定</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-bold">
                    {fontScalePx}px
                  </span>
                  {drawerSections.font ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </button>

              {drawerSections.font && (
                <div className="px-3 pb-3 pt-2 space-y-2 border-t border-slate-800/80">
                  <select
                    aria-label="側欄選擇字體"
                    value={fontFamilyKey}
                    onChange={(e) =>
                      updateWorkspaceFont({ family: e.target.value as FontFamilyKey })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {FONT_FAMILY_OPTIONS.map((opt) => (
                      <option
                        key={opt.key}
                        value={opt.key}
                        style={{ fontFamily: opt.cssFamily }}
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="側欄選擇字體大小"
                    value={String(fontScalePx)}
                    onChange={(e) =>
                      updateWorkspaceFont({ sizePx: Number(e.target.value) || 16 })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {FONT_SIZE_OPTIONS.map((opt) => (
                      <option key={opt.px} value={String(opt.px)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateWorkspaceFont({
                          sizePx: Math.max(13, Number((fontScalePx - 1).toFixed(0))),
                        })
                      }
                      className="py-1.5 px-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      A- 縮小
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateWorkspaceFont({
                          sizePx: Math.min(22, Number((fontScalePx + 1).toFixed(0))),
                        })
                      }
                      className="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      A+ 放大
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* DETAIL GROUP 4: 圖片格式設定 */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleDrawerSection('image')}
                aria-expanded={drawerSections.image}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">圖片格式設定</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-semibold text-sky-300">
                    {getPhotoAspectLabel(aspectMode)}
                  </span>
                  {drawerSections.image ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </button>

              {drawerSections.image && (
                <div className="px-3 pb-3 pt-2 space-y-2 border-t border-slate-800/80">
                  <div className="text-[10px] font-semibold text-sky-300">HD 自動取正中比例</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: '16/9' as AspectMode, label: 'YouTube 16:9' },
                      { id: '3/4' as AspectMode, label: '海報 3:4' },
                      { id: '4/3' as AspectMode, label: '簡報 4:3' },
                      { id: '1/1' as AspectMode, label: '方形 1:1' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAspectMode(opt.id)}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          aspectMode === opt.id
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAspectMode('detail')}
                      className={`col-span-2 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        aspectMode === 'detail'
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-900 text-sky-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      照片明細 (可滾動)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* DETAIL GROUP 5: 24 款底色主題與頁面修改（CRUD） */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleDrawerSection('theme')}
                aria-expanded={drawerSections.theme}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Palette className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">
                    底色主題與頁面修改
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-slate-500"
                    style={{ backgroundColor: activeThemeMeta.canvasHex }}
                  />
                  {drawerSections.theme ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </button>

              {drawerSections.theme && (
                <div className="px-3 pb-3 pt-2 space-y-2.5 border-t border-slate-800/80">
                  {onChangePortalTheme && (
                    <>
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 mb-1.5">
                          深色系（12 色）· 目前：{activeThemeMeta.label}
                        </div>
                        <div className="grid grid-cols-6 gap-1.5">
                          {darkThemeList.map((t) => {
                            const selected = t.id === portalThemeId;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                title={t.label}
                                aria-label={t.label}
                                onClick={() => onChangePortalTheme(t.id)}
                                className={`h-7 rounded-md border flex items-center justify-center transition-transform cursor-pointer ${
                                  selected
                                    ? 'border-emerald-400 ring-2 ring-emerald-400/50 scale-105'
                                    : 'border-slate-700 hover:scale-105'
                                }`}
                                style={{ backgroundColor: t.canvasHex }}
                              >
                                {selected && <Check className="w-3 h-3 text-white" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 mb-1.5">淺色系（12 色）</div>
                        <div className="grid grid-cols-6 gap-1.5">
                          {lightThemeList.map((t) => {
                            const selected = t.id === portalThemeId;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                title={t.label}
                                aria-label={t.label}
                                onClick={() => onChangePortalTheme(t.id)}
                                className={`h-7 rounded-md border flex items-center justify-center transition-transform cursor-pointer ${
                                  selected
                                    ? 'border-emerald-600 ring-2 ring-emerald-500/40 scale-105'
                                    : 'border-slate-400/60 hover:scale-105'
                                }`}
                                style={{ backgroundColor: t.canvasHex }}
                              >
                                {selected && <Check className="w-3 h-3 text-slate-900" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {crudMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleSaveAndLockCrud();
                        setMobileSidebarOpen(false);
                      }}
                      className="w-full h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>存檔並鎖定頁面修改</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSidebarOpen(false);
                        handleOpenCrudPasswordModal();
                      }}
                      className="w-full h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>解鎖頁面修改（CRUD）</span>
                      <Lock className="w-3 h-3 opacity-80" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* DETAIL GROUP 6: 專屬會員整合服務 */}
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => toggleDrawerSection('cloud')}
                aria-expanded={drawerSections.cloud}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">
                    專屬雲端與整合服務 ({cloudVault.sheetTabs.length}頁)
                  </span>
                </div>
                {drawerSections.cloud ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {drawerSections.cloud && (
                <div className="px-3 pb-3 pt-2 space-y-1.5 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSidebarOpen(false);
                      setCloudModalOpen(true);
                    }}
                    className="w-full text-left text-xs text-sky-400 hover:underline font-semibold py-1 cursor-pointer flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>專屬雲端資料夾 & 試算表 ({cloudVault.sheetTabs.length}頁)</span>
                  </button>
                  {onNavigateToPortal && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSidebarOpen(false);
                        onNavigateToPortal();
                      }}
                      className="w-full text-left text-xs text-slate-300 hover:text-emerald-400 font-semibold py-1 cursor-pointer"
                    >
                      → 切換至個人戰情室 (1+1 節點)
                    </button>
                  )}
                  {onNavigateToBooking && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSidebarOpen(false);
                        onNavigateToBooking();
                      }}
                      className="w-full text-left text-xs text-emerald-400 hover:underline font-semibold py-1 cursor-pointer"
                    >
                      → AI 個人預約 ({bookingProfile ? bookingProfile.licenseId : '免費30天'})
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ================= MAIN CONTENT AREA ================= */}
        <main className="flex-1 min-w-0 flex flex-col bg-slate-950">
          {/* Filter toolbar is now unified inside each 主檔 / 副檔 framed panel below */}

          {/* ================= SCOPED ORG_TREE MATRIX VIEW ================= */}
          {activeSys === 'ORG_TREE' && (
            <div className="p-4 sm:p-5 space-y-5">
              <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="text-emerald-400 font-bold">
                        會員專屬組織視角 · 嚴格隔離鎖定
                      </span>
                      <span>·</span>
                      <span className="font-mono text-slate-400">
                        ROOT: {scopedOrgData?.rootBiId}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-100 mt-1">
                      {member?.name} ({memberMid}) 雙軌 1+1 組織網與直推矩陣
                    </h2>
                    <p className="text-xs text-slate-400">
                      僅顯示您本人節點 ({member?.binaryNodeId} / {member?.monolineNodeId}) 傘下延伸組織與直推體系，無法越權檢視上層或無關組織。
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!scopedOrgData?.canGoUp}
                      onClick={() => {
                        const parentId = scopedOrgData?.subtree?.parentId;
                        if (parentId && scopedOrgData?.allowedBiSet.has(parentId)) {
                          setOrgInspectNodeId(parentId);
                        }
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                        scopedOrgData?.canGoUp
                          ? 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-700 cursor-pointer'
                          : 'bg-slate-950/50 text-slate-500 border-slate-800 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                      <span>返回上層</span>
                    </button>
                    {scopedOrgData && scopedOrgData.currentNodeId !== scopedOrgData.rootBiId && (
                      <button
                        type="button"
                        onClick={() => setOrgInspectNodeId(scopedOrgData.rootBiId)}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-[#065fd4] text-white hover:bg-blue-700 cursor-pointer"
                      >
                        回到我的根節點
                      </button>
                    )}
                  </div>
                </div>

                {/* Scoped Org Stats Strip */}
                {report && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400 font-medium">第 1 組單軌公排節點</div>
                        <div className="text-base font-bold font-mono text-sky-400 mt-0.5">
                          {report.member.monolineNodeId}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          累積單軌分紅 {report.financialSummary.monolineEarnings} 點
                        </div>
                      </div>
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400 font-medium">雙軌卡位總席數</div>
                        <div className="text-base font-bold font-mono text-indigo-300 mt-0.5 tabular-nums">
                          {report.ownedBinaryNodes.length} 席 ({report.member.binaryNodeId} 起)
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          主節點傘下：左 {report.binaryDownline.leftLegNodes.length} / 右 {report.binaryDownline.rightLegNodes.length} 席
                        </div>
                      </div>
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400 font-medium">直推 15 代總人數</div>
                        <div className="text-base font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
                          {report.downstream15Gen.total15GenCount} 人
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          第一代親推 {report.referrals.directReferralMembers.length} 人
                        </div>
                      </div>
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400 font-medium">名下全節點總收益</div>
                        <div className="text-base font-bold font-mono text-amber-400 mt-0.5 tabular-nums">
                          {report.financialSummary.totalEarningsFromAllNodes} 點
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          持有 {report.totalOwnedNodesCount} 個節點單位
                        </div>
                      </div>
                    </div>

                    {/* Owned AI Software Binary Nodes Quick Selector */}
                    {report.ownedBinaryNodes.length > 0 && (
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-200">
                            我名下已加入雙軌二元樹之 AI 系統節點 ({report.ownedBinaryNodes.length} 席) — 點擊切換視角：
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSwitchSys('ORDER_STORE')}
                            className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
                          >
                            + 前往 AI 軟體訂購中心加購新雙軌節點 →
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {report.ownedBinaryNodes.map((bn) => {
                            const isFocused = scopedOrgData?.currentNodeId === bn.nodeId;
                            return (
                              <button
                                key={bn.nodeId}
                                type="button"
                                onClick={() => setOrgInspectNodeId(bn.nodeId)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all cursor-pointer flex items-center gap-1.5 ${
                                  isFocused
                                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                                }`}
                              >
                                <span className="font-bold">{bn.nodeId}</span>
                                <span className={`font-sans text-[11px] ${isFocused ? 'text-white' : 'text-sky-400 font-semibold'}`}>
                                  {bn.softwareTitle || '第2組雙軌分身'}
                                </span>
                                <span className={`text-[10px] ${isFocused ? 'text-emerald-100' : 'text-slate-400'}`}>
                                  ({bn.placementPosition === 'L' ? 'L' : bn.placementPosition === 'R' ? 'R' : 'ROOT'} · D{bn.depth})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Downline Quick Locator (Scoped ONLY to own subtree) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orgSearchQuery}
                      onChange={(e) => setOrgSearchQuery(e.target.value)}
                      placeholder="搜尋傘下節點 ID 或姓名 (例: C-25000064)"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const q = orgSearchQuery.trim().toUpperCase();
                      if (!q || !scopedOrgData) return;
                      const match = scopedOrgData.downlineNodesList.find(
                        (n) =>
                          n.nodeId.toUpperCase() === q ||
                          n.mid.toUpperCase() === q ||
                          n.name.includes(orgSearchQuery.trim())
                      );
                      if (match && scopedOrgData.allowedBiSet.has(match.nodeId)) {
                        setOrgInspectNodeId(match.nodeId);
                        showToast(`已定位至傘下節點 ${match.nodeId}`);
                      } else {
                        showToast('您的傘下組織中找不到此節點（非本人體系資料已隔離）');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    定位傘下節點
                  </button>
                </div>

                {/* Binary Tree Visual Canvas */}
                <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-6 overflow-x-auto">
                  {scopedOrgData?.subtree ? (
                    renderOrgBinaryNode(scopedOrgData.subtree, 2)
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-400">
                      尚無雙軌樹狀節點資料
                    </div>
                  )}
                </div>
              </div>

              {/* Direct Referrals Quick CRM Table */}
              {report && (
                <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-5">
                  <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2 mb-3">
                    <GitBranch className="w-4 h-4 text-emerald-400" />
                    <span>我的第一代直推會員名單 ({report.referrals.directReferralMembers.length})</span>
                  </h3>
                  {report.referrals.directReferralMembers.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">
                      目前尚無直推下線會員，可點擊「通訊主檔」將開發名單推薦開通 1+1！
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {report.referrals.directReferralMembers.map((dm) => (
                        <div
                          key={dm.mid}
                          className="border border-slate-800 rounded-xl p-3 bg-slate-950/70 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-100 truncate">
                              {dm.name} <span className="font-mono text-xs text-emerald-400">({dm.mid})</span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {dm.phone} · 雙軌 {dm.binaryNodeId}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSys('CONTACT_T');
                              openDrawerCreate('CONTACT_T', { 姓名: dm.name });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-sky-400 text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            寫入跟進
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= AI SOFTWARE FULL DUAL-TRACK ORDERING SYSTEM ================= */}
          {activeSys === 'ORDER_STORE' && (
            <div className="p-3 sm:p-5">
              <SoftwareOrderSystemView
                memberMid={memberMid}
                theme="dark"
                onOpenModule={(key) => {
                  if (key === 'BOOKING') {
                    handleSwitchSys('BOOKING');
                  } else if (SYS_CONFIG[`${key}_M`]) {
                    handleSwitchSys(`${key}_M`);
                  }
                }}
                onOrderCompleted={() => {
                  setUnlockedPacks(getMemberUnlockedPacks(memberMid));
                  syncMemberPurchasedProductsToNodes(memberMid);
                  notifyNodesUpdated(memberMid);
                  triggerRefresh();
                  onNodesChanged?.();
                }}
                onInspectBinaryNode={(nodeId) => {
                  setOrgInspectNodeId(nodeId);
                  setActiveSys('ORG_TREE');
                }}
                onOpenBreakfastSystem={onOpenBreakfastSystem}
              />
            </div>
          )}

          {/* ================= PERSONAL TODO KANBAN BOARD VIEW ================= */}
          {activeSys === 'TODO_BOARD' && (
            <div className="p-3 sm:p-5">
              <PersonalTodoBoard
                memberMid={memberMid}
                theme="dark"
                onTodosChanged={triggerRefresh}
                onOpenModuleDetails={() => handleSwitchSys('TODO_T')}
              />
            </div>
          )}

          {/* ================= UNIFIED 主檔 / 副檔 AI選單明細 FORMAT PANEL ================= */}
          {activeSys !== 'HOME' && activeSys !== 'ORG_TREE' && activeSys !== 'ORDER_STORE' && activeSys !== 'TODO_BOARD' && (() => {
            const panelBaseKey = activeConf
              ? activeConf.baseKey
              : activeSys === 'BOOKING'
                ? 'BOOKING'
                : 'ALL';
            const pairedMasterKey = panelBaseKey !== 'ALL' ? `${panelBaseKey}_M` : '';
            const pairedTrackKey = panelBaseKey !== 'ALL' ? `${panelBaseKey}_T` : '';
            const pairedMasterConf = pairedMasterKey ? resolveSysConf(pairedMasterKey) : undefined;
            const pairedTrackConf = pairedTrackKey ? resolveSysConf(pairedTrackKey) : undefined;
            const hasPairedMasterTrack = Boolean(pairedMasterConf && (pairedTrackConf || activeSys === 'BOOKING'));
            const isCurrentlyMaster = Boolean(activeConf?.key.endsWith('_M'));
            const PanelIcon =
              panelBaseKey === 'ALL'
                ? Layers
                : panelBaseKey === 'BOOKING'
                  ? CalendarClock
                  : getPackIcon(panelBaseKey);
            const panelTitle = activeConf
              ? activeConf.name
              : activeSys === 'BOOKING'
                ? '個人預約明細'
                : '全部資料總覽';
            const panelRoleLabel = activeConf
              ? isCurrentlyMaster
                ? '主檔面板'
                : '副檔明細面板'
              : activeSys === 'BOOKING'
                ? '副檔預約明細'
                : '全模組總覽面板';

            return (
              <div className="p-3 sm:p-5 lg:p-6 max-w-6xl mx-auto w-full space-y-3.5 pb-24">
                {/* Optional Revenue KPI Dashboard (for _T modules with Amount) */}
                {revenueKpi && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                        <TrendingUp className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs text-slate-400 font-medium truncate">
                          {activeConf?.name} · 即時營收結算看板（已結案／已完成／已成交）
                        </div>
                        <div className="text-sm font-bold text-slate-100 mt-0.5">
                          累積成交筆數：{revenueKpi.settledCount} 筆（欄位：{revenueKpi.amountLabel}）
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 shrink-0">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2">
                        <div className="text-[11px] text-emerald-400 font-semibold">今日業績</div>
                        <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-100">
                          NT$ {revenueKpi.todayTotal.toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2">
                        <div className="text-[11px] text-sky-400 font-semibold">本月累計業績</div>
                        <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-100">
                          NT$ {revenueKpi.monthTotal.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Read-Only Subscription Notice */}
                {activeModulePerm && !activeModulePerm.canCreate && (
                  <div className="bg-amber-950/30 border border-amber-500/40 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-200 flex items-start gap-2.5">
                      <Lock className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-rose-300">
                          「{activeModulePerm.softwareTitle}」未續約唯讀歸檔模式（只能查看舊資料，不能新增資料）
                        </div>
                        <div className="mt-0.5 text-slate-300">
                          {activeModulePerm.readOnlyReason} 您仍可正常搜尋與瀏覽下方所有既有歷史資料卡片，以及打開專屬試算表查閱紀錄。
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = renewMemberModuleNow(memberMid, activeModulePerm.baseKey);
                        triggerRefresh();
                        onNodesChanged?.();
                        showToast(res.message);
                      }}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>續約 NT$ 100 (+30天) 解鎖新增</span>
                    </button>
                  </div>
                )}

                {/* Todo Board Switch Notice */}
                {(activeSys === 'TODO_T' || activeSys === 'TODO_M') && (
                  <div className="bg-slate-900 border border-sky-500/40 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-300">
                      <span className="font-bold text-sky-400">提示：</span>
                      <span>可切換至「個人待辦任務面板」進行拖曳切換狀態（待處理／處理中／已完成）與逾期提醒。</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchSys('TODO_BOARD')}
                      className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-lg shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      切換拖曳看板視圖 →
                    </button>
                  </div>
                )}

                {/* Main Framed Panel (Senior-Friendly Compact Clickable Header + Solid White Backed Floating Control Card) */}
                {(() => {
                  const panelLightBoxCount = listSystemLightBoxAttachments(`workspace:${panelBaseKey}`).length;
                  const activeStatusLabel =
                    statusFilter === 'ALL'
                      ? activeSys === 'BOOKING'
                        ? `全部預約 (${catChipCounts.ALL || 0})`
                        : activeConf
                          ? `全部 (${catChipCounts.ALL || 0})`
                          : `全部 (${sysCounts.ALL || 0})`
                      : `${statusFilter} (${catChipCounts[statusFilter] || 0})`;
                  const activeDateLabel =
                    dateFilter === 'TODAY'
                      ? '今日'
                      : dateFilter === 'TOMORROW'
                        ? '明天'
                        : dateFilter === 'DAY_AFTER'
                          ? '後天'
                          : dateFilter === 'WEEK'
                            ? '一週內'
                            : '';
                  const hasActivePanelFilters =
                    statusFilter !== 'ALL' ||
                    (hasDateFieldInActive && dateFilter !== 'ALL') ||
                    Boolean(searchTerm.trim());
                  const panelPortalTarget =
                    typeof document !== 'undefined'
                      ? (workspacePanelRef.current?.closest('.ais-viewport-frame') as HTMLElement | null) ||
                        document.body
                      : null;

                  const closePanelFloatingMenu = () => {
                    setPanelFloatingMenuOpen(false);
                    setPanelLightBoxWallOpen(false);
                  };

                  const openPanelLightBox = (modeKind: 'photo' | 'video' | 'live') => {
                    closePanelFloatingMenu();
                    setLightBoxModalConfig({
                      mode: 'panel',
                      systemId: `workspace:${panelBaseKey}`,
                      systemLabel: `${panelTitle}主頁`,
                      targetSysKey:
                        activeConf?.key ||
                        (activeSys === 'EVENT_M' || activeSys === 'EVENT_T'
                          ? activeSys
                          : undefined),
                      recommendedAspect:
                        panelBaseKey === 'EVENT' ||
                        panelBaseKey === 'SALON' ||
                        panelBaseKey === 'NAIL'
                          ? '3:4'
                          : '4:3',
                      autoWatermark: panelBaseKey === 'EVENT',
                      initialCaptureKind: modeKind === 'photo' ? 'photo' : 'video',
                      initialTab: modeKind === 'live' ? 'live' : 'studio',
                    });
                  };

                  return (
                    <section
                      ref={workspacePanelRef}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-3"
                    >
                      {/* 1. Compact Senior-Friendly System Header with Direct 直播/視訊 / 拍照 / 攝影 / 功能與篩選 Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                        <button
                          type="button"
                          data-no-triple-tap="true"
                          onClick={() => setPanelFloatingMenuOpen((prev) => !prev)}
                          aria-expanded={panelFloatingMenuOpen}
                          aria-label={`開啟或隱藏「${panelTitle}」功能與篩選背板卡片`}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:bg-slate-800/45 rounded-xl px-1.5 py-1 -mx-1.5 transition-colors cursor-pointer"
                        >
                          <span
                            className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                              isCurrentlyMaster ? 'bg-sky-600' : 'bg-emerald-600'
                            }`}
                          >
                            <PanelIcon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-extrabold text-slate-100 truncate">
                              {panelTitle}
                            </div>
                            <div
                              className={`text-xs font-semibold truncate tabular-nums ${
                                isCurrentlyMaster ? 'text-sky-300' : 'text-emerald-300'
                              }`}
                            >
                              {activeStatusLabel}
                              {activeDateLabel ? ` · ${activeDateLabel}` : ''}
                              {searchTerm.trim() ? ` · 搜「${searchTerm.trim()}」` : ''}
                            </div>
                          </div>
                        </button>

                        <div
                          data-no-triple-tap="true"
                          className="flex flex-wrap items-center gap-1.5 shrink-0 font-sans"
                        >
                          <button
                            type="button"
                            onClick={() => openPanelLightBox('live')}
                            aria-label={`${panelTitle} 直播/視訊`}
                            className="h-9 px-3 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                          >
                            <Radio className="w-4 h-4 text-[#000000] shrink-0" />
                            <span>直播/視訊</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openPanelLightBox('photo')}
                            aria-label={`${panelTitle} 拍照`}
                            className="h-9 px-3 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                          >
                            <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                            <span>拍照</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openPanelLightBox('video')}
                            aria-label={`${panelTitle} 攝影`}
                            className="h-9 px-3 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                          >
                            <Video className="w-4 h-4 text-[#000000] shrink-0" />
                            <span>攝影</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPanelFloatingMenuOpen((prev) => !prev)}
                            aria-expanded={panelFloatingMenuOpen}
                            aria-label={`開啟或隱藏「${panelTitle}」功能與篩選`}
                            className={`h-9 px-3 rounded-xl border-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors ${
                              panelFloatingMenuOpen
                                ? 'bg-[#a7f3d0] border-[#059669] text-[#000000]'
                                : hasActivePanelFilters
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

                      {/* Floating High-Contrast Solid White Backed Card (Tap Header Once to Open, Tap Backdrop / 隱藏 / Esc to Hide) */}
                      {panelFloatingMenuOpen &&
                        panelPortalTarget &&
                        createPortal(
                          <div
                            data-no-triple-tap="true"
                            role="dialog"
                            aria-modal="true"
                            aria-label={`${panelTitle} 功能與篩選卡片`}
                            onClick={closePanelFloatingMenu}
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
                                    {panelTitle}
                                  </div>
                                  <div className="text-xs font-extrabold text-[#000000] truncate tabular-nums">
                                    {panelRoleLabel} · 共 {filteredItems.length} 筆
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={closePanelFloatingMenu}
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
                                {hasPairedMasterTrack && (
                                  <div
                                    className="grid grid-cols-2 gap-2"
                                    role="group"
                                    aria-label="主檔與副檔切換"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSwitchSys(pairedMasterKey);
                                        closePanelFloatingMenu();
                                      }}
                                      className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black tabular-nums transition-colors cursor-pointer ${
                                        activeSys === pairedMasterKey
                                          ? 'bg-[#bae6fd] border-[#0284c7] text-[#000000] shadow-xs'
                                          : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                      }`}
                                    >
                                      主檔 ({sysCounts[pairedMasterKey] || 0})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSwitchSys(
                                          pairedTrackConf ? pairedTrackKey : 'BOOKING'
                                        );
                                        closePanelFloatingMenu();
                                      }}
                                      className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black tabular-nums transition-colors cursor-pointer ${
                                        activeSys === pairedTrackKey ||
                                        (panelBaseKey === 'BOOKING' && activeSys === 'BOOKING')
                                          ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                          : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                      }`}
                                    >
                                      副檔 ({pairedTrackConf ? sysCounts[pairedTrackKey] || 0 : sysCounts.BOOKING || 0})
                                    </button>
                                  </div>
                                )}

                                {/* Primary Action Buttons (新增 / 光匣拍照錄影 / 拍照簽收 / 模組) */}
                                <div className="grid grid-cols-2 gap-2">
                                  {activeConf && (
                                    <button
                                      type="button"
                                      disabled={Boolean(activeModulePerm && !activeModulePerm.canCreate)}
                                      onClick={() => {
                                        closePanelFloatingMenu();
                                        openDrawerCreate(activeConf.key);
                                      }}
                                      className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black flex items-center justify-center gap-1.5 transition-colors ${
                                        activeModulePerm && !activeModulePerm.canCreate
                                          ? 'bg-[#e2e8f0] border-[#94a3b8] text-[#475569] cursor-not-allowed'
                                          : 'bg-[#86efac] hover:bg-[#4ade80] border-[#047857] text-[#000000] cursor-pointer shadow-xs'
                                      }`}
                                    >
                                      <Plus className="w-4 h-4 text-[#000000] shrink-0" />
                                      <span className="truncate">
                                        {isCurrentlyMaster ? '新增主檔' : '新增副檔'}
                                      </span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      closePanelFloatingMenu();
                                      setLightBoxModalConfig({
                                        mode: 'panel',
                                        systemId: `workspace:${panelBaseKey}`,
                                        systemLabel: `${panelTitle}主頁`,
                                        targetSysKey:
                                          activeConf?.key ||
                                          (activeSys === 'EVENT_M' || activeSys === 'EVENT_T'
                                            ? activeSys
                                            : undefined),
                                        recommendedAspect:
                                          panelBaseKey === 'EVENT' ||
                                          panelBaseKey === 'SALON' ||
                                          panelBaseKey === 'NAIL'
                                            ? '3:4'
                                            : '4:3',
                                        autoWatermark: panelBaseKey === 'EVENT',
                                      });
                                    }}
                                    className={`min-h-[44px] px-3 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors ${
                                      !activeConf ? 'col-span-2' : ''
                                    }`}
                                  >
                                    <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                    <span className="truncate">光匣拍照錄影</span>
                                  </button>

                                  {(activeSys === 'EVENT_M' || activeSys === 'EVENT_T') && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        closePanelFloatingMenu();
                                        openSeniorReceiptWithTag(undefined);
                                      }}
                                      className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[#fcd34d] hover:bg-[#fbbf24] border-2 border-[#b45309] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                                    >
                                      <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                      <span>拍照簽收（免打字）</span>
                                    </button>
                                  )}

                                  {crudMode && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        closePanelFloatingMenu();
                                        setPackModalOpen(true);
                                      }}
                                      className="col-span-2 min-h-[42px] px-3 rounded-xl bg-[#e0f2fe] hover:bg-[#bae6fd] border-2 border-[#0284c7] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <Sliders className="w-4 h-4 text-[#000000] shrink-0" />
                                      <span>模組管理 ({unlockedPacks.length})</span>
                                    </button>
                                  )}
                                </div>

                                {/* Hidden-by-default LightBox Media Wall (Accessible on demand inside this white backed card) */}
                                {panelLightBoxCount > 0 && (
                                  <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2">
                                    <button
                                      type="button"
                                      onClick={() => setPanelLightBoxWallOpen((prev) => !prev)}
                                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] border-2 border-[#d97706] text-[#000000] text-sm font-black flex items-center justify-between gap-2 cursor-pointer transition-colors"
                                    >
                                      <span className="inline-flex items-center gap-1.5 min-w-0">
                                        <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                        <span className="truncate">
                                          {panelTitle}主頁・光匣實拍與錄影牆 ({panelLightBoxCount} 件)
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
                                        systemId={`workspace:${panelBaseKey}`}
                                        systemLabel={`${panelTitle}主頁`}
                                        isLightTheme
                                        compact
                                        onOpenLightBox={() => {
                                          closePanelFloatingMenu();
                                          setLightBoxModalConfig({
                                            mode: 'panel',
                                            systemId: `workspace:${panelBaseKey}`,
                                            systemLabel: `${panelTitle}主頁`,
                                            targetSysKey: activeConf?.key,
                                            recommendedAspect:
                                              panelBaseKey === 'EVENT' ||
                                              panelBaseKey === 'SALON' ||
                                              panelBaseKey === 'NAIL'
                                                ? '3:4'
                                                : '4:3',
                                            autoWatermark: panelBaseKey === 'EVENT',
                                          });
                                        }}
                                      />
                                    )}
                                  </div>
                                )}

                                {/* Category / Status Filter Chips (e.g. 全部 (2), 各狀態分類或模組切換) */}
                                <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2">
                                  <div className="text-sm font-black text-[#000000]">
                                    {activeConf || activeSys === 'BOOKING'
                                      ? '狀態／分類篩選'
                                      : '切換系統模組'}
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {activeConf ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setStatusFilter('ALL');
                                            closePanelFloatingMenu();
                                          }}
                                          className={`min-h-[42px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums truncate cursor-pointer transition-colors ${
                                            statusFilter === 'ALL'
                                              ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                              : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                          }`}
                                        >
                                          全部 ({catChipCounts.ALL || 0})
                                        </button>
                                        {activeDisplayCats.map((cat) => (
                                          <button
                                            key={cat}
                                            type="button"
                                            onClick={() => {
                                              setStatusFilter(cat);
                                              closePanelFloatingMenu();
                                            }}
                                            className={`min-h-[42px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums truncate cursor-pointer transition-colors ${
                                              statusFilter === cat
                                                ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                                : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                            }`}
                                          >
                                            {cat} ({catChipCounts[cat] || 0})
                                          </button>
                                        ))}
                                      </>
                                    ) : activeSys === 'BOOKING' ? (
                                      <>
                                        {['ALL', '待確認預約', '已確認時段', '已完成服務', '已取消'].map((st) => (
                                          <button
                                            key={st}
                                            type="button"
                                            onClick={() => {
                                              setStatusFilter(st);
                                              closePanelFloatingMenu();
                                            }}
                                            className={`min-h-[42px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums truncate cursor-pointer transition-colors ${
                                              statusFilter === st
                                                ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                                : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                            }`}
                                          >
                                            {st === 'ALL'
                                              ? `全部預約 (${catChipCounts.ALL || 0})`
                                              : `${st} (${catChipCounts[st] || 0})`}
                                          </button>
                                        ))}
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleSwitchSys('ALL');
                                            closePanelFloatingMenu();
                                          }}
                                          className="min-h-[42px] px-2.5 rounded-xl border-2 bg-[#a7f3d0] border-[#059669] text-[#000000] text-sm font-black tabular-nums truncate shadow-xs cursor-pointer"
                                        >
                                          全部 ({sysCounts.ALL || 0})
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!unlockedPacks.includes('TODO')) {
                                              const next = [...unlockedPacks, 'TODO'];
                                              persistUnlockedPacks(next);
                                            }
                                            handleSwitchSys('TODO_BOARD');
                                            closePanelFloatingMenu();
                                          }}
                                          className={`min-h-[42px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                            overdueTodoCount > 0
                                              ? 'bg-[#fecdd3] hover:bg-[#fda4af] text-[#000000] border-[#e11d48]'
                                              : 'bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#000000] border-[#0284c7]'
                                          }`}
                                        >
                                          <ListTodo className="w-4 h-4 text-[#000000] shrink-0" />
                                          <span className="truncate">
                                            待辦 ({sysCounts.TODO_T || 0})
                                          </span>
                                        </button>
                                        {orderedSidebarPacks.map((pack) => {
                                          const mKey = `${pack.baseKey}_M`;
                                          const tKey = `${pack.baseKey}_T`;
                                          const mConf = resolveSysConf(mKey);
                                          const tConf = resolveSysConf(tKey);
                                          return (
                                            <React.Fragment key={pack.baseKey}>
                                              {mConf && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleSwitchSys(mKey);
                                                    closePanelFloatingMenu();
                                                  }}
                                                  className="min-h-[42px] px-2.5 rounded-xl border-2 bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000] text-sm font-black tabular-nums truncate cursor-pointer"
                                                >
                                                  {mConf.name} ({sysCounts[mKey] || 0})
                                                </button>
                                              )}
                                              {tConf && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleSwitchSys(tKey);
                                                    closePanelFloatingMenu();
                                                  }}
                                                  className="min-h-[42px] px-2.5 rounded-xl border-2 bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000] text-sm font-black tabular-nums truncate cursor-pointer"
                                                >
                                                  {tConf.name} ({sysCounts[tKey] || 0})
                                                </button>
                                              )}
                                            </React.Fragment>
                                          );
                                        })}
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* Dynamic Date Filter (when module has date fields) */}
                                {hasDateFieldInActive && (
                                  <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2">
                                    <div className="text-sm font-black text-[#000000] flex items-center gap-1">
                                      <Calendar className="w-4 h-4 text-[#000000]" />
                                      <span>日期快篩</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {[
                                        { id: 'ALL' as DateFilterMode, label: '全部日期' },
                                        {
                                          id: 'TODAY' as DateFilterMode,
                                          label: `今日 (${getOffsetDateStr(0).slice(5)})`,
                                        },
                                        {
                                          id: 'TOMORROW' as DateFilterMode,
                                          label: `明天 (${getOffsetDateStr(1).slice(5)})`,
                                        },
                                        {
                                          id: 'DAY_AFTER' as DateFilterMode,
                                          label: `後天 (${getOffsetDateStr(2).slice(5)})`,
                                        },
                                        { id: 'WEEK' as DateFilterMode, label: '今起一週內' },
                                      ].map((df) => (
                                        <button
                                          key={df.id}
                                          type="button"
                                          onClick={() => {
                                            setDateFilter(df.id);
                                            closePanelFloatingMenu();
                                          }}
                                          className={`min-h-[40px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums cursor-pointer transition-colors ${
                                            dateFilter === df.id
                                              ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                              : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                          }`}
                                        >
                                          {df.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Quick Search + Mobile 單圖/雙圖 Toggle */}
                                <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2.5">
                                  <div className="flex items-center gap-1.5">
                                    <div className="relative flex-1">
                                      <Search className="w-4 h-4 text-[#000000] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                      <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            closePanelFloatingMenu();
                                          }
                                        }}
                                        placeholder={
                                          activeConf
                                            ? activeConf.searchMsg.replace('🔍 ', '')
                                            : '快搜標題、編號、狀態...'
                                        }
                                        aria-label="快搜資料圖卡"
                                        className="w-full h-11 pl-9 pr-8 rounded-xl bg-[#ffffff] border-2 border-[#64748b] focus:border-[#059669] text-sm font-black text-[#000000] placeholder:text-[#475569] outline-none transition-colors"
                                      />
                                      {searchTerm && (
                                        <button
                                          type="button"
                                          onClick={() => setSearchTerm('')}
                                          aria-label="清除搜尋"
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#000000] cursor-pointer"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={closePanelFloatingMenu}
                                      className="h-11 px-4 rounded-xl bg-[#86efac] hover:bg-[#4ade80] border-2 border-[#047857] text-[#000000] text-sm font-black shrink-0 cursor-pointer shadow-xs"
                                    >
                                      套用
                                    </button>
                                  </div>

                                  {aspectMode !== 'detail' && (
                                    <div
                                      className="grid grid-cols-2 gap-1.5"
                                      role="group"
                                      aria-label="手機圖卡欄位切換"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleSelectMobileCardCols(1);
                                          closePanelFloatingMenu();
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
                                          handleSelectMobileCardCols(2);
                                          closePanelFloatingMenu();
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
                                  )}

                                  {hasActivePanelFilters && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setStatusFilter('ALL');
                                        setDateFilter('ALL');
                                        setSearchTerm('');
                                        closePanelFloatingMenu();
                                      }}
                                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] text-sm font-black cursor-pointer transition-colors"
                                    >
                                      重設全部篩選（回到全部）
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>,
                          panelPortalTarget
                        )}

                  {/* 2.5 活動花絮副檔 (EVENT_T) 專屬快速按鈕列（可修改／新增，一鍵開啟拍照簽收） */}
                  {activeSys === 'EVENT_T' && (
                    <div className="rounded-xl border border-amber-500/35 bg-slate-950/75 p-2.5 sm:p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5" />
                          <span>副檔快速按鈕（點按鈕立即拍照簽收）</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingSubEventTags) {
                              handleSaveSubEventTags();
                            } else {
                              setSubTagDrafts([...eventQuickTags]);
                              setNewSubTagInput('');
                              setEditingSubEventTags(true);
                            }
                          }}
                          className="h-7 px-2.5 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{editingSubEventTags ? '儲存按鈕' : '修改／新增按鈕'}</span>
                        </button>
                      </div>

                      {!editingSubEventTags ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {eventQuickTags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => openSeniorReceiptWithTag(tag)}
                              className="h-9 px-3 rounded-xl border border-amber-500/40 bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {tag}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setSubTagDrafts([...eventQuickTags]);
                              setNewSubTagInput('');
                              setEditingSubEventTags(true);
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
                            {subTagDrafts.map((draft, idx) => (
                              <div key={idx} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={draft}
                                  onChange={(e) => {
                                    const next = [...subTagDrafts];
                                    next[idx] = e.target.value;
                                    setSubTagDrafts(next);
                                  }}
                                  placeholder="按鈕名稱"
                                  className="flex-1 h-9 px-2.5 rounded-lg border border-slate-600 bg-slate-900 text-slate-100 text-xs font-bold focus:outline-none focus:border-emerald-500"
                                />
                                <button
                                  type="button"
                                  disabled={subTagDrafts.length <= 1}
                                  onClick={() => handleDeleteSubEventTag(idx)}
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
                              value={newSubTagInput}
                              onChange={(e) => setNewSubTagInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddSubEventTag();
                                }
                              }}
                              placeholder="輸入要新增的副檔按鈕名稱..."
                              className="flex-1 h-9 px-3 rounded-lg border border-emerald-500/60 bg-slate-900 text-slate-100 text-xs font-bold focus:outline-none focus:border-emerald-400"
                            />
                            <button
                              type="button"
                              disabled={!newSubTagInput.trim()}
                              onClick={handleAddSubEventTag}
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
                                const reset = saveEventQuickTags([...DEFAULT_EVENT_QUICK_TAGS]);
                                setEventQuickTags(reset);
                                setSubTagDrafts(reset);
                                showToast('已恢復預設副檔按鈕');
                              }}
                              className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
                            >
                              恢復預設按鈕
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveSubEventTags}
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

                  {/* 3. Dynamic Date Filter is now housed inside the white backed floating menu card */}

                  {/* 4. Visual 4:3 Photo Card Grid (Identical to AI選單明細) */}
                  {filteredItems.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 space-y-2.5">
                      <p className="font-bold text-sm text-slate-200">
                        目前沒有符合篩選條件的資料圖卡
                      </p>
                      <p className="text-xs text-slate-400">
                        {activeModulePerm && !activeModulePerm.canCreate
                          ? '此模組目前處於「未續約唯讀模式」：僅供瀏覽既有舊資料，續約後即可新增資料。'
                          : '您可切換分類／日期標籤，或點擊右上方「+ 新增」快速建立資料。'}
                      </p>
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('ALL');
                            setDateFilter('ALL');
                            setSearchTerm('');
                          }}
                          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          重設篩選條件
                        </button>
                        {activeConf && (
                          <button
                            type="button"
                            disabled={Boolean(activeModulePerm && !activeModulePerm.canCreate)}
                            onClick={() => openDrawerCreate(activeConf.key)}
                            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg ${
                              activeModulePerm && !activeModulePerm.canCreate
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                            }`}
                          >
                            {activeModulePerm && !activeModulePerm.canCreate
                              ? '未續約唯讀 (禁新增)'
                              : `+ 新增${activeConf.name.replace(/^\d+\.\s*/, '')}`}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={getGridClassName()}>
                      {filteredItems.map((item) => {
                        const isSelected = selectedIds.includes(item.id);
                        const isDetailLayout = aspectMode === 'detail';
                        const trackKey = `${item.baseKey}_T`;
                        const masterKey = `${item.baseKey}_M`;
                        const hasTrackModule = item.isMaster && Boolean(resolveSysConf(trackKey));
                        const hasMasterModule = !item.isMaster && Boolean(resolveSysConf(masterKey));
                        const trackCount = sysCounts[trackKey] || 0;
                        const masterCount = sysCounts[masterKey] || 0;
                        const isNegativeStatus = /暫停|取消|逾期|停用|關閉/.test(item.status || '');
                        const isPendingStatus = /待|處理中|進行中|審核|排程/.test(item.status || '');
                        const statusOverlayColor = isNegativeStatus
                          ? 'text-rose-300'
                          : isPendingStatus
                            ? 'text-amber-300'
                            : 'text-emerald-300';

                        const isEventPhotoCard =
                          item.sysType === 'EVENT_M' || item.sysType === 'EVENT_T';
                        const resolvedFullscreenSrc =
                          item.photoUrl && !brokenImages[item.id]
                            ? item.photoUrl
                            : resolveAiModuleCoverImage(item.baseKey);

                        if (isDetailLayout) {
                          return (
                            <div
                              key={`${item.sysType}-${item.id}`}
                              onClick={() => {
                                if (shareMode) handleToggleSelectCard(item.id);
                              }}
                              className={`group flex flex-row bg-slate-950/90 border rounded-xl p-2.5 gap-3 items-center transition-all relative ${
                                shareMode && isSelected
                                  ? 'border-emerald-500 ring-1 ring-emerald-500/40 cursor-pointer'
                                  : 'border-slate-800 hover:border-emerald-500/60'
                              }`}
                            >
                              <div
                                onClick={(e) => {
                                  if (shareMode) return;
                                  e.stopPropagation();
                                  if (isEventPhotoCard) {
                                    setLightboxZoomed(false);
                                    setLightboxMeta({
                                      title: item.title,
                                      subtitle: item.subtitle,
                                    });
                                    setLightboxSrc(resolvedFullscreenSrc);
                                  } else {
                                    openDrawerView(item);
                                  }
                                }}
                                style={{ width: 112, minWidth: 112, height: 84 }}
                                className={`relative rounded-lg overflow-hidden bg-slate-900 shrink-0 ${
                                  isEventPhotoCard ? 'cursor-zoom-in' : 'cursor-pointer'
                                }`}
                              >
                                {renderThumbnailGraphic(item, true)}
                                <div className="bf-photo-scrim absolute inset-0 z-10 pointer-events-none" />
                                <div className="bf-photo-overlay absolute inset-x-0 bottom-0 z-20 px-2 pb-1.5 pt-4 flex items-end justify-between">
                                  <span className={`text-[11px] font-bold drop-shadow truncate ${statusOverlayColor}`}>
                                    {item.status}
                                  </span>
                                </div>
                              </div>

                              <div
                                onClick={(e) => {
                                  if (shareMode) return;
                                  e.stopPropagation();
                                  openDrawerView(item);
                                }}
                                className="flex-1 min-w-0 cursor-pointer space-y-0.5"
                              >
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.channel} · <span className="font-mono">{item.id}</span>
                                </div>
                                <div
                                  className="font-bold text-slate-100 leading-snug truncate"
                                  style={{ fontSize: `${0.92 * fontScaleRatio}rem` }}
                                >
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.subtitle}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {hasTrackModule && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleJumpMasterToTrack(item);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                  >
                                    副檔 ({trackCount})
                                  </button>
                                )}
                                {hasMasterModule && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSwitchSys(masterKey);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                  >
                                    主檔 ({masterCount})
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openDrawerView(item);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                                >
                                  {item.isMaster ? '主檔' : '明細'}
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={`${item.sysType}-${item.id}`}
                            onClick={() => {
                              if (shareMode) handleToggleSelectCard(item.id);
                            }}
                            className={`rounded-xl border overflow-hidden flex flex-col transition-all bg-slate-950/90 relative ${
                              shareMode && isSelected
                                ? 'border-emerald-500 ring-1 ring-emerald-500/40 cursor-pointer'
                                : 'border-slate-800 hover:border-emerald-500/60'
                            } ${shareMode ? 'cursor-pointer' : ''}`}
                          >
                            {/* Top Clickable 4:3 Salon Photo (活動花絮點擊開啟全螢幕無裁切原圖；其他模組可點右上角原圖鍵或直接開啟明細) */}
                            <div className="relative w-full shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (shareMode) return;
                                  e.stopPropagation();
                                  if (isEventPhotoCard) {
                                    setLightboxZoomed(false);
                                    setLightboxMeta({
                                      title: item.title,
                                      subtitle: item.subtitle,
                                    });
                                    setLightboxSrc(resolvedFullscreenSrc);
                                  } else {
                                    openDrawerView(item);
                                  }
                                }}
                                aria-label={isEventPhotoCard ? `全螢幕檢視原圖：${item.title}` : `開啟 ${item.title}`}
                                className={`group text-left block w-full shrink-0 ${
                                  isEventPhotoCard ? 'cursor-zoom-in' : 'cursor-pointer'
                                }`}
                              >
                                <div
                                  style={getThumbnailAspectStyle()}
                                  className="relative w-full bg-slate-900 overflow-hidden shrink-0"
                                >
                                  {renderThumbnailGraphic(item, false, 'card')}

                                  {/* Subtle Top-Left Record Code */}
                                  <span className="absolute top-2 left-2 z-20 bg-slate-950/70 backdrop-blur-sm text-slate-100 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border border-white/15">
                                    {item.id}
                                  </span>

                                  {/* Bottom High-Contrast Scrim Overlay (Dark & Light Theme Safe) */}
                                  <div className="bf-photo-scrim absolute inset-0 z-10 pointer-events-none" />
                                  <div className="bf-photo-overlay absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-3 pb-2 pt-6 flex items-end justify-between gap-2">
                                    <span
                                      className={`text-sm sm:text-base font-bold drop-shadow leading-none truncate ${statusOverlayColor}`}
                                    >
                                      {item.status || item.id}
                                    </span>
                                    <span className="text-[11px] font-semibold text-slate-100 drop-shadow whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                                      {isEventPhotoCard ? '點擊看原圖' : '點擊進入'}
                                    </span>
                                  </div>

                                  {/* Share Mode Selection Overlay */}
                                  {shareMode && (
                                    <div
                                      className={`absolute inset-0 z-30 flex items-center justify-center transition-opacity ${
                                        isSelected
                                          ? 'bg-emerald-500/55 opacity-100'
                                          : 'bg-black/15 opacity-0 group-hover:opacity-100'
                                      }`}
                                    >
                                      <div
                                        className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
                                          isSelected
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-white/85 text-slate-700'
                                        }`}
                                      >
                                        <Check className="w-5 h-5" />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </button>

                              {/* Universal 1-Tap Fullscreen Salon Original Photo Button for all modules */}
                              {!shareMode && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxZoomed(false);
                                    setLightboxMeta({
                                      title: item.title,
                                      subtitle: item.subtitle,
                                    });
                                    setLightboxSrc(resolvedFullscreenSrc);
                                  }}
                                  title="全螢幕檢視沙龍原圖"
                                  aria-label={`全螢幕檢視原圖：${item.title}`}
                                  className="absolute top-2 right-2 z-25 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/20 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {/* Card Body: Channel · Title · Key Details */}
                            <button
                              type="button"
                              onClick={(e) => {
                                if (shareMode) return;
                                e.stopPropagation();
                                openDrawerView(item);
                              }}
                              className="text-left p-2.5 sm:p-3 space-y-1 flex-1 w-full cursor-pointer"
                            >
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.channel}
                              </div>
                              <div
                                className="font-bold text-slate-100 leading-snug line-clamp-2"
                                style={{ fontSize: `${0.92 * fontScaleRatio}rem` }}
                              >
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.subtitle}
                              </div>
                            </button>

                            {/* Card Footer: 副檔 / 主檔 Quick Action + Emerald 主檔 / 明細 CTA */}
                            <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                              {hasTrackModule ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleJumpMasterToTrack(item);
                                  }}
                                  className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 truncate cursor-pointer text-left"
                                >
                                  副檔明細 ({trackCount})
                                </button>
                              ) : hasMasterModule ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSwitchSys(masterKey);
                                  }}
                                  className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 truncate cursor-pointer text-left"
                                >
                                  查看主檔 ({masterCount})
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPlayerItem(item);
                                  }}
                                  className="text-[11px] font-semibold text-slate-400 hover:text-slate-200 truncate cursor-pointer text-left"
                                >
                                  快速預覽
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDrawerView(item);
                                }}
                                className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                              >
                                {item.isMaster ? '主檔' : '明細'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                    </section>
                  );
                })()}
              </div>
            );
          })()}
        </main>
      </div>

      {/* ================= BOTTOM FLOATING SHARE BAR ================= */}
      {shareMode && (
        <div className="sticky bottom-0 left-0 right-0 z-30 bg-slate-900 border-t border-slate-800 shadow-2xl px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <div className="flex flex-col min-w-[68px]">
              <span className="text-emerald-400 font-bold text-xs">已選取</span>
              <span className="font-bold text-2xl leading-none font-mono tabular-nums text-slate-100">
                {selectedIds.length}
              </span>
            </div>
            <input
              type="text"
              value={shareGroupName}
              onChange={(e) => setShareGroupName(e.target.value)}
              placeholder="LINE 目標群組名稱（例如：台北分店團隊群）"
              className="flex-1 h-11 px-3.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleExecuteShare}
              className="h-11 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>寄送</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= RIGHT SLIDE-OVER DRAWER (AI選單明細 Unified Format) ================= */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-[460px] bg-slate-900 border-l border-slate-800 h-full shadow-2xl flex flex-col rounded-l-2xl overflow-hidden text-slate-100">
            {/* Drawer Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
                    drawerMode === 'create'
                      ? 'bg-emerald-600'
                      : drawerItem?.isMaster
                        ? 'bg-sky-600'
                        : 'bg-emerald-600'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h5 className="font-bold text-sm sm:text-base text-slate-100 truncate">
                    {drawerMode === 'create'
                      ? `新增：${resolveSysConf(formTargetSys)?.name || '專屬資料'}`
                      : drawerMode === 'edit'
                      ? `編輯${drawerItem?.isMaster ? '主檔' : '副檔明細'}`
                      : drawerItem?.title || drawerItem?.sysLabel}
                  </h5>
                  <div className="text-[11px] text-slate-400 font-mono truncate">
                    {drawerMode === 'create'
                      ? resolveSysConf(formTargetSys)?.key.endsWith('_M')
                        ? '主檔建檔面板'
                        : '副檔明細面板'
                      : `${drawerItem?.sysLabel || ''} · ${drawerItem?.id || ''}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="收合明細面板"
                className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>收合</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col">
              {/* VIEW MODE */}
              {drawerMode === 'view' && drawerItem && (
                <div className="space-y-4">
                  {/* 4:3 Salon Editorial Photo Hero with High-Contrast Scrim Overlay */}
                  <div
                    className="salon-photo-frame group relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 cursor-zoom-in"
                    style={{ aspectRatio: '4 / 3' }}
                    onClick={() => {
                      const fullSrc =
                        drawerItem.photoUrl && !brokenImages[drawerItem.id]
                          ? drawerItem.photoUrl
                          : resolveAiModuleCoverImage(drawerItem.baseKey);
                      setLightboxZoomed(false);
                      setLightboxMeta({
                        title: drawerItem.title,
                        subtitle: drawerItem.subtitle,
                      });
                      setLightboxSrc(fullSrc);
                    }}
                  >
                    {renderThumbnailGraphic(drawerItem, false, 'preview')}
                    <span className="absolute top-2.5 left-2.5 z-20 bg-slate-950/75 backdrop-blur-sm text-slate-100 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold border border-white/15">
                      {drawerItem.id}
                    </span>
                    <span className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-black/55 text-white border border-white/20 backdrop-blur-sm flex items-center justify-center">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </span>
                    <div className="bf-photo-scrim absolute inset-0 z-10 pointer-events-none" />
                    <div className="bf-photo-overlay absolute inset-x-0 bottom-0 z-20 px-3 pb-2.5 pt-8 flex items-end justify-between gap-2">
                      <span className="text-base font-bold text-emerald-300 drop-shadow leading-none truncate">
                        {drawerItem.status || drawerItem.id}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-200 drop-shadow whitespace-nowrap shrink-0">
                        點擊看全螢幕原圖
                      </span>
                    </div>
                  </div>

                  {/* Master -> Transaction Quick Jump Button */}
                  {drawerItem.isMaster && resolveSysConf(`${drawerItem.baseKey}_T`) && (
                    <button
                      type="button"
                      onClick={() => handleJumpMasterToTrack(drawerItem)}
                      className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>建立副檔明細紀錄（自動帶入姓名與照片）</span>
                    </button>
                  )}

                  {/* Transaction Workflow Buttons (_T) */}
                  {canStartWorkflow && (
                    <button
                      type="button"
                      onClick={() => handleStartWorkflow(drawerItem)}
                      className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-500 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Play className="w-4 h-4" />
                      <span>開始推進狀態（自動打卡開始時間）</span>
                    </button>
                  )}

                  {canCheckoutComplete && (
                    <button
                      type="button"
                      onClick={() => handleOpenCheckoutModal(drawerItem)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <DollarSign className="w-4 h-4" />
                      <span>
                        {drawerAmountKey ? '結帳完成（算入今日與本月營收）' : '確認完成此項副檔紀錄'}
                      </span>
                    </button>
                  )}

                  {/* Structured Field Cards (24-Theme Adaptive) */}
                  <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-slate-950/90 overflow-hidden">
                    {drawerItem.fieldsDisplay.map((f) => (
                      <div key={f.label} className="px-3.5 py-2.5 flex flex-col gap-0.5">
                        <span className="text-[11px] font-semibold text-slate-400">{f.label}</span>
                        <span className="text-sm font-medium text-slate-100 break-words">{f.value}</span>
                      </div>
                    ))}
                  </div>

                  {/* Quick Convert to 1+1 Action for Contact Prospect or Booking Appointment */}
                  {onNavigateToRegisterWithClient &&
                    (drawerItem.bookingApt ||
                      (drawerItem.contactMaster && !drawerItem.contactMaster.memberMid)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          if (drawerItem.bookingApt) {
                            const apt = drawerItem.bookingApt;
                            onNavigateToRegisterWithClient({
                              name: apt.clientName,
                              phone: apt.clientPhone,
                              line: apt.clientLine,
                              sponsorMid: memberMid,
                            });
                          } else if (drawerItem.contactMaster) {
                            const c = drawerItem.contactMaster;
                            onNavigateToRegisterWithClient({
                              name: c.name,
                              phone: c.phone,
                              line: c.line,
                              sponsorMid: memberMid,
                            });
                          }
                        }}
                        className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>一鍵帶入推薦新會員開通 AI 軟體 1+1</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={handleEnterEdit}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>
                      {drawerItem.sysType === 'BOOKING' || drawerItem.sysType === 'BOOKING_T'
                        ? '前往 AI 個人預約工作台管理'
                        : '進入編輯狀態'}
                    </span>
                  </button>
                </div>
              )}

              {/* EDIT / CREATE MODE (100% Dynamic Form Driven by SYS_CONFIG, Unified AI選單 Format) */}
              {(drawerMode === 'edit' || drawerMode === 'create') && (
                <div className="flex-1 flex flex-col space-y-3">
                  {formPhotoUrl && (
                    <div className="salon-photo-frame rounded-xl overflow-hidden border border-slate-800 shadow-sm bg-slate-950">
                      <img
                        src={upgradeHdPhotoUrl(formPhotoUrl, 1200)}
                        alt="預覽圖片"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="salon-photo-img w-full object-cover object-center"
                        style={{ aspectRatio: getPhotoAspectCssRatio(aspectMode) }}
                      />
                    </div>
                  )}

                  {drawerMode === 'create' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        資料類型模組（主檔／副檔）
                      </label>
                      <select
                        value={formTargetSys}
                        onChange={(e) => {
                          const next = e.target.value;
                          setFormTargetSys(next);
                          setCustomSelectWriteMode({});
                          setFormValues(buildDefaultFormValues(next));
                        }}
                        className="w-full border border-slate-800 rounded-xl px-3 py-2 text-sm bg-slate-950 text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        {unlockedModuleKeys.map((k) => {
                          const c = resolveSysConf(k);
                          if (!c) return null;
                          const pack = orderedSidebarPacks.find((p) => p.baseKey === c.baseKey);
                          return (
                            <option key={k} value={k}>
                              [{pack?.title || c.baseKey}] {c.name}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {/* Quick Tag Buttons inside EVENT_T Create/Edit Drawer (1-tap fill 照片標題) */}
                  {formTargetSys === 'EVENT_T' && (
                    <div className="rounded-xl border border-amber-500/35 bg-slate-950/80 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-300">
                          副檔快捷狀態按鈕（點一下自動帶入照片標題）
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {eventQuickTags.map((tag) => {
                          const isCurrent = String(formValues['照片標題'] || '').includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setFormValues((prev) => ({
                                  ...prev,
                                  照片標題: tag,
                                }))
                              }
                              className={`h-8 px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Collapsible Form Accordion */}
                  <button
                    type="button"
                    onClick={() => setFormDrawerExpanded((v) => !v)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between text-xs sm:text-sm font-bold text-slate-200 cursor-pointer"
                  >
                    <span>動態模組表單欄位（下拉亦可手寫）</span>
                    {formDrawerExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  {formDrawerExpanded && resolveSysConf(formTargetSys) && (
                    <div className="grid grid-cols-12 gap-3 pb-4">
                      {resolveSysConf(formTargetSys)!.fields.map((field) => {
                        // TCM_T Dynamic UI Rules
                        if (formTargetSys === 'TCM_T') {
                          const curSt = formValues['狀態'];
                          if (
                            curSt === '預約中' &&
                            ['開始時間', '結束時間', '消費金額'].includes(field.id)
                          ) {
                            return null;
                          }
                          if (
                            curSt === '執行中' &&
                            ['預約日期', '預約時段'].includes(field.id)
                          ) {
                            return null;
                          }
                        }

                        const colSpanClass = field.half ? 'col-span-6' : 'col-span-12';
                        const val = formValues[field.id] ?? '';
                        const selectCompositeKey = `${formTargetSys}::${field.id}`;
                        const existingFieldVals =
                          field.type === 'select'
                            ? allModuleItems
                                .filter((it) => it.sysType === formTargetSys)
                                .map((it) => String(it.rawFields[field.id] || '').trim())
                                .filter(Boolean)
                            : [];
                        const mergedSelectOpts =
                          field.type === 'select'
                            ? getMergedSelectOptions(
                                memberMid,
                                formTargetSys,
                                field.id,
                                field.options || [],
                                existingFieldVals
                              )
                            : [];
                        const isManualWriteMode =
                          field.type === 'select' && Boolean(customSelectWriteMode[selectCompositeKey]);
                        const cleanFieldLabel = field.label.replace(' 👈*', '').replace(' *', '').trim();

                        return (
                          <div key={field.id} className={colSpanClass}>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <label className="block text-xs font-semibold text-slate-300 truncate">
                                {field.label}
                              </label>
                              {field.type === 'select' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCustomSelectWriteMode((prev) => ({
                                      ...prev,
                                      [selectCompositeKey]: !prev[selectCompositeKey],
                                    }));
                                  }}
                                  className="text-[11px] font-semibold text-sky-400 hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer whitespace-nowrap"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{isManualWriteMode ? '切回選單' : '手寫自訂'}</span>
                                </button>
                              )}
                            </div>

                            {field.type === 'select' ? (
                              isManualWriteMode ? (
                                <div className="space-y-1">
                                  <input
                                    type="text"
                                    value={val}
                                    autoFocus
                                    placeholder={`直接手寫輸入${cleanFieldLabel}...`}
                                    onChange={(e) =>
                                      setFormValues((prev) => ({
                                        ...prev,
                                        [field.id]: e.target.value,
                                      }))
                                    }
                                    className="w-full border border-emerald-500 rounded-xl px-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                                  />
                                  <p className="text-[10px] text-slate-400">
                                    儲存後將自動記住此選項，下次可直接下拉點選
                                  </p>
                                </div>
                              ) : (
                                <select
                                  value={val}
                                  onChange={(e) => {
                                    const picked = e.target.value;
                                    if (picked === '__CUSTOM_WRITE__') {
                                      setCustomSelectWriteMode((prev) => ({
                                        ...prev,
                                        [selectCompositeKey]: true,
                                      }));
                                      setFormValues((prev) => ({
                                        ...prev,
                                        [field.id]: '',
                                      }));
                                      return;
                                    }
                                    setFormValues((prev) => ({
                                      ...prev,
                                      [field.id]: picked,
                                    }));
                                  }}
                                  className="w-full border border-slate-800 rounded-xl px-3 py-2 text-sm bg-slate-950 text-slate-100 focus:outline-none focus:border-emerald-500"
                                >
                                  {val && !mergedSelectOpts.includes(val) && (
                                    <option value={val}>{val}</option>
                                  )}
                                  {mergedSelectOpts.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                  <option value="__CUSTOM_WRITE__">
                                    ✏️ ＋ 自行手寫建檔...
                                  </option>
                                </select>
                              )
                            ) : field.type === 'textarea' ? (
                              <textarea
                                rows={2}
                                value={val}
                                onChange={(e) =>
                                  setFormValues((prev) => ({
                                    ...prev,
                                    [field.id]: e.target.value,
                                  }))
                                }
                                className="w-full border border-slate-800 rounded-xl px-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                              />
                            ) : (
                              <input
                                type={field.type}
                                value={val}
                                onChange={(e) =>
                                  setFormValues((prev) => ({
                                    ...prev,
                                    [field.id]: e.target.value,
                                  }))
                                }
                                className="w-full border border-slate-800 rounded-xl px-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                              />
                            )}
                          </div>
                        );
                      })}

                      <div className="col-span-12">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          照片連結 URL（或使用下方相機／相簿自動壓縮上傳）
                        </label>
                        <input
                          type="url"
                          value={formPhotoUrl}
                          onChange={(e) => setFormPhotoUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Sticky Drawer Bottom Action Toolbar */}
                  <div className="sticky bottom-0 mt-auto pt-3 pb-1 bg-slate-900 border-t border-slate-800 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setLightBoxModalConfig({
                            mode: 'form',
                            systemId: `workspace:${resolveSysConf(formTargetSys)?.baseKey || 'FORM'}`,
                            systemLabel: `${resolveSysConf(formTargetSys)?.name || '表單'}照片`,
                            targetSysKey: formTargetSys,
                            recommendedAspect:
                              formTargetSys.startsWith('EVENT') || formTargetSys.startsWith('SALON')
                                ? '3:4'
                                : '4:3',
                            autoWatermark: formTargetSys.startsWith('EVENT'),
                          })
                        }
                        className="py-2 rounded-xl bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/75 text-[#E5A93B] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span>光匣拍攝</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span>原生相機</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-4 h-4 text-sky-400 shrink-0" />
                        <span>相簿上傳</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveDrawer(false)}
                        className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Send className="w-4 h-4" />
                        <span>一般儲存</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveDrawer(true)}
                        className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Zap className="w-4 h-4" />
                        <span>存檔並續增</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= INLINE CHECKOUT CONFIRMATION MODAL (Unified Theme Format) ================= */}
      {checkoutModalItem && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-800 space-y-4 text-slate-100">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-base text-slate-100 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <span>結帳完成打卡 ({checkoutModalItem.id})</span>
              </h4>
              <button
                type="button"
                onClick={() => setCheckoutModalItem(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 space-y-1">
              <div>
                對象／品項：<span className="font-bold text-slate-100">{checkoutModalItem.title}</span>
              </div>
              <div>
                完成時間打卡：<span className="font-mono text-sky-400">{getCurrentDateTimeStr().replace('T', ' ')}</span>
              </div>
            </div>

            {findAmountFieldId(resolveSysConf(checkoutModalItem.sysType)) && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  請確認實收金額 (NTD) — 將立即算入今日與本月營收
                </label>
                <input
                  type="number"
                  value={checkoutAmountInput}
                  onChange={(e) => setCheckoutAmountInput(e.target.value)}
                  className="w-full border border-slate-800 bg-slate-950 rounded-xl px-3.5 py-2.5 text-lg font-mono font-bold text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCheckoutModalItem(null)}
                className="py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 text-sm font-semibold hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmCheckout}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer shadow-sm"
              >
                確認結帳完成
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= INDUSTRY PACKS UNLOCK SETTINGS MODAL ================= */}
      {packModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base text-slate-900">
                  AI 軟體完整雙軌模組架構開通設定 ({memberMid})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  新會員預設標配「1+1 AI 軟體」（通訊錄 CRM + 活動行銷），並可依需求開啟「個人預約系統 (BOOKING_M/T)」、「代辦事項系統 (TODO_M/T)」與 8 大產業主檔 (_M) ／流水追蹤 (_T)。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPackModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {INDUSTRY_PACKS.map((pack) => {
                const isOn = unlockedPacks.includes(pack.baseKey);
                const IconComp = getPackIcon(pack.baseKey);
                return (
                  <button
                    key={pack.baseKey}
                    type="button"
                    onClick={() => handleTogglePack(pack.baseKey)}
                    className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-3 cursor-pointer ${
                      isOn
                        ? 'bg-blue-50/70 border-[#065fd4] shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isOn ? 'bg-[#065fd4] text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{pack.title}</span>
                          {(pack.baseKey === 'CONTACT' || pack.baseKey === 'EVENT') && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                              1+1 標配
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{pack.desc}</div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        isOn
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isOn ? '已開通' : '未開通'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const allKeys = INDUSTRY_PACKS.map((p) => p.baseKey);
                    persistUnlockedPacks(allKeys);
                    triggerRefresh();
                    showToast('已全部開通 10 大產業雙軌模組（共 20 個子系統）！');
                  }}
                  className="text-xs font-bold text-[#065fd4] hover:underline cursor-pointer"
                >
                  一鍵開通全部 {INDUSTRY_PACKS.length} 套雙軌架構 ({INDUSTRY_PACKS.length * 2} 模組)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPackModalOpen(false);
                    handleSwitchSys('ORDER_STORE');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                >
                  前往軟體訂購系統 (30天免費 · 月租100)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPackModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                完成設定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MEMBER CLOUD FOLDER & GOOGLE SPREADSHEET VAULT MODAL ================= */}
      {cloudModalOpen && (() => {
        const hasRealSheet =
          isRealGoogleSheetId(cloudVault.spreadsheetId) &&
          isSafeGoogleCloudUrl(cloudVault.spreadsheetUrl);
        const hasRealFolder =
          isRealGoogleFolderId(cloudVault.folderId) &&
          isSafeGoogleCloudUrl(cloudVault.folderUrl);
        const defaultPreviewSys =
          cloudVault.sheetTabs.find((t) => t.recordCount > 0)?.sysType ||
          cloudVault.sheetTabs[0]?.sysType ||
          'CONTACT_M';

        return (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4">
          <div
            className={`bg-white rounded-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden text-slate-900 transition-all ${
              cloudSheetPreviewTab ? 'max-w-5xl' : 'max-w-3xl'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-base text-slate-900 flex items-center gap-2 flex-wrap">
                  <FolderOpen className="w-5 h-5 text-[#065fd4]" />
                  <span>會員專屬雲端資料夾 & 獨立 Google 試算表 ({memberMid})</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                      hasRealSheet
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                  >
                    {hasRealSheet ? '已連結真實 Google 試算表' : '點擊試算表 ID 即可預覽內容'}
                  </span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  會員專屬 Google 試算表全程鎖定為「僅供檢視」，無法直接在試算表修改或刪除資料（所有建檔異動統一透過系統介面自動寫入）；未續約模組則系統與試算表皆禁止新增。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCloudSheetPreviewTab(null);
                  setCloudModalOpen(false);
                }}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {cloudSheetPreviewTab ? (
                <MemberCloudSheetViewer
                  memberMid={memberMid}
                  cloudVault={cloudVault}
                  initialSysType={cloudSheetPreviewTab}
                  theme="light"
                  syncing={cloudSyncing}
                  onSyncGoogleSheet={async () => {
                    setCloudSyncing(true);
                    const res = await syncMemberCloudWorkspaceWithGas(memberMid);
                    triggerRefresh();
                    setCloudSyncing(false);
                    showToast(res.message);
                  }}
                  onClose={() => setCloudSheetPreviewTab(null)}
                  onOpenModule={(sysType) => {
                    setCloudSheetPreviewTab(null);
                    setCloudModalOpen(false);
                    if (sysType === 'BOOKING_T') {
                      handleSwitchSys('BOOKING');
                    } else if (sysType === 'TODO_T') {
                      handleSwitchSys('TODO_BOARD');
                    } else if (resolveSysConf(sysType)) {
                      handleSwitchSys(sysType as ActiveSysKey);
                    }
                  }}
                />
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-indigo-700 font-bold">
                        <span className="flex items-center gap-1">
                          <FolderOpen className="w-4 h-4" />
                          <span>Google Drive 雲端資料夾</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 truncate max-w-[140px]">
                          {cloudVault.folderId}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 truncate">{cloudVault.folderName}</div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        {hasRealFolder ? (
                          <a
                            href={cloudVault.folderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>開啟 Google 雲端資料夾</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-amber-700">
                            系統索引編號（按下方同步即可產生實體 Drive 資料夾）
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              hasRealFolder ? cloudVault.folderUrl : cloudVault.folderId
                            );
                            showToast(
                              hasRealFolder
                                ? '已複製會員專屬 Google Drive 資料夾連結！'
                                : '已複製雲端資料夾索引代碼！'
                            );
                          }}
                          className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>複製</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-emerald-800 font-bold">
                        <span className="flex items-center gap-1">
                          <Table className="w-4 h-4" />
                          <span>獨立 Google 試算表</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setCloudSheetPreviewTab(defaultPreviewSys)}
                          className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
                          title="點擊立即開啟試算表內容"
                        >
                          <Eye className="w-3 h-3" />
                          <span className="truncate max-w-[130px]">{cloudVault.spreadsheetId}</span>
                        </button>
                      </div>
                      <div className="font-semibold text-slate-900 truncate">
                        {cloudVault.spreadsheetName}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 pt-1 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setCloudSheetPreviewTab(defaultPreviewSys)}
                            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>查看試算表內容</span>
                          </button>
                          {hasRealSheet && (
                            <a
                              href={cloudVault.spreadsheetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded bg-white border border-emerald-400 hover:bg-emerald-50 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>開啟 Google 試算表 (僅供檢視)</span>
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              hasRealSheet ? cloudVault.spreadsheetUrl : cloudVault.spreadsheetId
                            );
                            showToast(
                              hasRealSheet
                                ? '已複製會員專屬 Google 試算表連結！'
                                : '已複製試算表 ID（可先按「查看試算表內容」直接預覽）！'
                            );
                          }}
                          className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>複製</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-x-auto overscroll-x-contain touch-pan-x [-webkit-overflow-scrolling:touch]">
                    <table className="w-full min-w-[520px] text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 whitespace-nowrap">工作表分頁 (點擊查看內容)</th>
                          <th className="py-2 px-3 whitespace-nowrap">資料筆數</th>
                          <th className="py-2 px-3 whitespace-nowrap">狀態</th>
                          <th className="py-2 px-3 text-right whitespace-nowrap">檢視 / 續約</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {cloudVault.sheetTabs.map((tab) => (
                          <tr key={tab.sysType} className="hover:bg-emerald-50/40">
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() => setCloudSheetPreviewTab(tab.sysType)}
                                className="text-left group cursor-pointer"
                              >
                                <div className="font-semibold text-slate-900 group-hover:text-emerald-700 group-hover:underline">
                                  {tab.title}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400">{tab.tabName}</div>
                              </button>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-700">{tab.recordCount} 筆</td>
                            <td className="py-2 px-3">
                              {tab.canCreate ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                  <Unlock className="w-3 h-3" />
                                  <span>{tab.statusLabel}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-bold">
                                  <Lock className="w-3 h-3" />
                                  <span>{tab.statusLabel}</span>
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setCloudSheetPreviewTab(tab.sysType)}
                                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>查看內容</span>
                                </button>
                                {!tab.canCreate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = renewMemberModuleNow(memberMid, tab.moduleKey);
                                      triggerRefresh();
                                      onNodesChanged?.();
                                      showToast(res.message);
                                    }}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CreditCard className="w-3 h-3" />
                                    <span>續約解鎖</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={cloudSyncing}
                onClick={async () => {
                  setCloudSyncing(true);
                  const res = await syncMemberCloudWorkspaceWithGas(memberMid);
                  triggerRefresh();
                  setCloudSyncing(false);
                  showToast(res.message);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#065fd4] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {cloudSyncing
                    ? '正在建立並同步真實 Google 試算表...'
                    : hasRealSheet
                    ? '同步最新資料至 Google 試算表'
                    : '一鍵建立真實 Google 試算表並同步'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloudSheetPreviewTab(null);
                  setCloudModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                關閉視窗
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Hidden File Inputs for Camera & Album Upload */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleImageFileSelected}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelected}
        className="hidden"
      />

      {/* ================= ADD CUSTOM SIDEBAR ITEM MODAL ================= */}
      {addSidebarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            onClick={() => setAddSidebarModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-[#065fd4]" />
                <h5 className="font-bold text-base">新增左側選單項目</h5>
              </div>
              <button
                type="button"
                onClick={() => setAddSidebarModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                依您的個人或行業需求自由新增專屬左側選單項目；建立後可直接拖移換位、拍照建檔，且所有下拉分類均支援自行手寫擴充。
              </p>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  選單項目名稱 *
                </label>
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="例如：客戶售後紀錄、團購接單表、宮廟點燈名冊"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#065fd4]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  預設下拉分類選項（以逗號分隔，建檔時仍可手寫）
                </label>
                <input
                  type="text"
                  value={newItemCatsText}
                  onChange={(e) => setNewItemCatsText(e.target.value)}
                  placeholder="進行中, 待追蹤, 已完成"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#065fd4]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    主名稱欄位標題
                  </label>
                  <input
                    type="text"
                    value={newItemNameLabel}
                    onChange={(e) => setNewItemNameLabel(e.target.value)}
                    placeholder="姓名 / 品名 / 標題"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#065fd4]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    圖示色系
                  </label>
                  <select
                    value={newItemColor}
                    onChange={(e) => setNewItemColor(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#065fd4]"
                  >
                    <option value="text-indigo-600">靛藍色</option>
                    <option value="text-emerald-600">翡翠綠</option>
                    <option value="text-rose-600">玫瑰紅</option>
                    <option value="text-amber-600">琥珀橘</option>
                    <option value="text-sky-600">天空藍</option>
                    <option value="text-violet-600">紫羅蘭</option>
                  </select>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setAddSidebarModalOpen(false);
                    setPackModalOpen(true);
                  }}
                  className="text-xs font-semibold text-[#065fd4] hover:underline cursor-pointer"
                >
                  或開通內建 10 大產業模組 →
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddSidebarModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustomSidebarModule}
                    className="px-4 py-2 rounded-xl bg-[#065fd4] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                  >
                    建立並加入左側選單
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= FLOATING PHOTO PREVIEW + ORIGINAL DETAILS MODAL (ZERO SCROLL JUMP) ================= */}
      {playerItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setPlayerItem(null)}
            className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col text-slate-900"
            >
              {/* Scrollable Photo + Original Details Content */}
              <div className="flex-1 overflow-y-auto overscroll-contain">
                <div
                  className="relative bg-slate-900 cursor-zoom-in"
                  style={{ aspectRatio: '16 / 9' }}
                  onClick={() => {
                    if (playerItem.photoUrl && !brokenImages[playerItem.id]) {
                      setLightboxZoomed(false);
                      setLightboxSrc(playerItem.photoUrl);
                    }
                  }}
                >
                  {renderThumbnailGraphic(playerItem, false, 'preview')}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlayerItem(null);
                    }}
                    title="關閉預覽"
                    aria-label="關閉預覽"
                    className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  {playerItem.photoUrl && !brokenImages[playerItem.id] && (
                    <div className="absolute bottom-3 right-3 z-20 px-2.5 py-1 rounded-full bg-black/65 text-white text-xs flex items-center gap-1 backdrop-blur-md">
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>點擊全螢幕縮放</span>
                    </div>
                  )}
                </div>

                {/* Title, Badges & Full Original Detail Fields Underneath Photo */}
                <div className="p-4 sm:p-5 space-y-4 bg-white">
                  <div className="min-w-0">
                    <h3 className="font-bold text-base sm:text-lg text-slate-900 break-words">
                      {playerItem.title}
                    </h3>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 mt-1">
                      <span className="font-mono font-bold text-[#065fd4]">{playerItem.id}</span>
                      <span>·</span>
                      <span>{playerItem.channel}</span>
                      <span>·</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-medium">
                        {playerItem.status}
                      </span>
                    </div>
                  </div>

                  {/* Master -> Transaction Quick Jump Button */}
                  {playerItem.isMaster && resolveSysConf(`${playerItem.baseKey}_T`) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = playerItem;
                        setPlayerItem(null);
                        handleJumpMasterToTrack(target);
                      }}
                      className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>建立新紀錄 (自動跳轉帶入姓名與照片)</span>
                    </button>
                  )}

                  {/* Full Original Detail Fields */}
                  {playerItem.fieldsDisplay.length > 0 && (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/80">
                      {playerItem.fieldsDisplay.map((f) => (
                        <div key={f.label} className="px-3.5 py-2.5 flex flex-col gap-0.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            {f.label}
                          </span>
                          <span className="text-sm text-slate-900 break-words whitespace-pre-wrap">
                            {f.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const target = playerItem;
                    setPlayerItem(null);
                    openDrawerView(target);
                  }}
                  className="px-4 py-2 bg-[#065fd4] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>編輯明細 / 操作</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlayerItem(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer"
                >
                  關閉
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ================= FULLSCREEN LIGHTBOX (完整原圖無裁切) ================= */}
      {lightboxSrc &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => {
              setLightboxSrc(null);
              setLightboxMeta(null);
              setLightboxZoomed(false);
            }}
            className="fixed inset-0 z-[140] bg-black/95 flex flex-col items-center justify-center p-3 sm:p-6 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => {
                setLightboxSrc(null);
                setLightboxMeta(null);
                setLightboxZoomed(false);
              }}
              aria-label="關閉全螢幕預覽"
              className="absolute top-4 right-4 z-50 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer border border-white/20"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex-1 w-full flex items-center justify-center overflow-hidden min-h-0">
              <img
                src={upgradeHdPhotoUrl(lightboxSrc, 2000)}
                alt={lightboxMeta?.title || '原圖全螢幕預覽'}
                decoding="async"
                referrerPolicy="no-referrer"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxZoomed((v) => !v);
                }}
                className={`salon-photo-img salon-lightbox-frame max-w-full max-h-full object-contain rounded-xl transition-transform duration-300 ${
                  lightboxZoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
                }`}
              />
            </div>
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 w-full max-w-2xl text-center px-3 py-2 rounded-xl bg-black/60 border border-white/15"
            >
              {lightboxMeta?.title && (
                <div className="text-sm font-bold text-white truncate">
                  {lightboxMeta.title}
                </div>
              )}
              {lightboxMeta?.subtitle && (
                <div className="text-xs text-slate-300 truncate mt-0.5">
                  {lightboxMeta.subtitle}
                </div>
              )}
              <div className="text-[11px] text-slate-400 mt-1">
                點擊圖片可放大／還原原圖比例 · 點擊背景或右上角關閉
              </div>
            </div>
          </div>,
          document.body
        )}
      {/* ================= STARTUP FLOATING OVERDUE TODO TOAST (AUTO-DISMISS IN 10s) ================= */}
      {showOverdueStartupToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-xl pointer-events-auto"
        >
          <div className="bg-rose-50/95 backdrop-blur-md border border-rose-300 shadow-2xl rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-950 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-rose-900">個人待辦逾期提醒</span>
                  <span className="text-[11px] font-mono font-bold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded-md">
                    {overdueToastSecondsLeft} 秒後自動關閉
                  </span>
                </div>
                <p className="leading-relaxed text-rose-900">
                  您目前有 <span className="font-bold">{overdueTodoCount} 項</span>個人待辦任務已超過截止時間，可於拖曳看板調整進度或延後時程（即時同步 GAS 後端）。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => {
                  setOverdueToastSecondsLeft(0);
                  handleSwitchSys('TODO_BOARD');
                }}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer shadow-xs transition-colors"
              >
                開啟個人待辦任務面板 →
              </button>
              <button
                type="button"
                aria-label="關閉提醒"
                onClick={() => setOverdueToastSecondsLeft(0)}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= FLOATING 24-COLOR PALETTE (CRUD MODE ONLY) ================= */}
      {crudMode && crudPaletteOpen && onChangePortalTheme && (
        <div className="fixed bottom-4 right-4 z-50 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl bg-slate-900/98 border border-amber-500/70 shadow-2xl p-3.5 space-y-2.5 text-slate-100">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Palette className="w-4 h-4" />
              <span>24 色背景主題：{activeThemeMeta.label}</span>
            </div>
            <button
              type="button"
              onClick={() => setCrudPaletteOpen(false)}
              aria-label="關閉調色盤"
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 mb-1.5">深色系（12 色）</div>
            <div className="grid grid-cols-6 gap-1.5">
              {darkThemeList.map((t) => {
                const selected = t.id === portalThemeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    onClick={() => onChangePortalTheme(t.id)}
                    className={`h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                      selected
                        ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    style={{ backgroundColor: t.canvasHex }}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 mb-1.5">淺色系（12 色）</div>
            <div className="grid grid-cols-6 gap-1.5">
              {lightThemeList.map((t) => {
                const selected = t.id === portalThemeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    onClick={() => onChangePortalTheme(t.id)}
                    className={`h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                      selected
                        ? 'border-emerald-600 ring-2 ring-emerald-500/40'
                        : 'border-slate-400/60 hover:border-slate-300'
                    }`}
                    style={{ backgroundColor: t.canvasHex }}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-slate-900" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= PASSWORD-PROTECTED CRUD UNLOCK MODAL ================= */}
      {crudPasswordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="頁面修改密碼驗證"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 space-y-4 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold">解鎖頁面修改（CRUD）模式</h3>
              </div>
              <button
                type="button"
                onClick={() => setCrudPasswordModalOpen(false)}
                aria-label="關閉視窗"
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              輸入管理密碼即可編輯標題、24 色底色、自訂個人需求、更換職業系統與拖移選單順序；修改後按「存檔並返回」即可回到乾淨畫面。（預設密碼：8888）
            </p>
            <input
              type="password"
              value={crudPasswordInput}
              onChange={(e) => {
                setCrudPasswordInput(e.target.value);
                setCrudPasswordError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleVerifyCrudPassword();
              }}
              placeholder="請輸入密碼（預設 8888）"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
            />
            {crudPasswordError && (
              <div className="text-xs text-rose-400 font-semibold">{crudPasswordError}</div>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCrudPasswordModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleVerifyCrudPassword}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                確認解鎖
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= CHANGE CRUD PASSCODE MODAL ================= */}
      {crudChangePassModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="變更頁面修改密碼"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 space-y-4 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold">變更「頁面修改」密碼</h3>
              </div>
              <button
                type="button"
                onClick={() => setCrudChangePassModalOpen(false)}
                aria-label="關閉視窗"
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="password"
              value={crudNewPassInput}
              onChange={(e) => setCrudNewPassInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveNewCrudPasscode();
              }}
              placeholder="輸入新密碼（至少 4 碼）"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCrudChangePassModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={crudNewPassInput.trim().length < 4}
                onClick={() => {
                  handleSaveNewCrudPasscode();
                  showToast('已更新頁面修改密碼！');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                儲存新密碼
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 專業運送級・聚會拍照簽收系統（免打字） ================= */}
      <SeniorPhotoReceiptModal
        isOpen={seniorReceiptOpen}
        onClose={() => {
          setSeniorReceiptOpen(false);
          setSeniorReceiptInitialTag(undefined);
        }}
        events={erpEngine.getAllEvents()}
        defaultSignerName={member?.name || memberMid}
        initialTag={seniorReceiptInitialTag}
        onSubmitReceipt={(payload: SeniorPhotoReceiptPayload) => {
          const rec = erpEngine.addEventTracking({
            status: payload.status,
            eventTheme: payload.eventTheme,
            photoTitle: payload.photoTitle,
            shootLocation: payload.shootLocation,
            contentNotes: payload.contentNotes,
            photoUrl: payload.photoUrl,
          });
          triggerRefresh();
          showToast(`已完成拍照簽收 (${rec.id})，正在同步雲端備份...`);
          void erpEngine.getLastReliableSyncPromise().then((res) => {
            if (res?.synced) {
              showToast(`拍照簽收 (${rec.id}) 照片與簽名憑證已成功備份至雲端！`);
            } else {
              showToast(`拍照簽收 (${rec.id}) 已安全存於本機，連上網路將自動補傳雲端！`);
            }
          });
          return { id: rec.id };
        }}
      />
      {/* ================= 光匣｜專業拍照與錄影模組（寫入並自動返回目前系統主頁） ================= */}
      {lightBoxModalConfig && (
        <LightBoxCameraStudioView
          asModal
          photoOnly={lightBoxModalConfig.mode === 'form'}
          initialCaptureKind={lightBoxModalConfig.initialCaptureKind || 'photo'}
          initialTab={lightBoxModalConfig.initialTab || 'studio'}
          returnTargetLabel={lightBoxModalConfig.systemLabel}
          exitLabel={`返回${lightBoxModalConfig.systemLabel}`}
          autoReturnOnAttach
          initialContext={{
            tenantId: 'TENANT-HQ-01',
            scenario:
              lightBoxModalConfig.systemId.includes('EVENT')
                ? 'distributor_promo'
                : 'product_catalog',
            operatorName: member?.name || memberMid,
            distributorId: memberMid,
            role: 'MEMBER',
            autoWatermark: Boolean(lightBoxModalConfig.autoWatermark),
            recommendedAspect: lightBoxModalConfig.recommendedAspect,
          }}
          onAttachToErp={async (mediaItem: LightBoxMediaItem, ctx: LightBoxErpContext) => {
            saveSystemLightBoxAttachment(
              lightBoxModalConfig.systemId,
              lightBoxModalConfig.systemLabel,
              mediaItem,
              {
                operatorName: ctx.operatorName || member?.name || memberMid,
                erpRecordRef: ctx.orderCode || lightBoxModalConfig.targetSysKey,
              }
            );

            if (lightBoxModalConfig.mode === 'form') {
              if (mediaItem.kind === 'photo') {
                const compressed = await compressLightBoxPhotoToDataUrl(mediaItem.blob);
                setFormPhotoUrl(compressed);
                showToast(`已由光匣拍攝並載入表單照片預覽，請按「儲存」寫入雲端！`);
              } else {
                showToast(`影片已收錄至「${lightBoxModalConfig.systemLabel}」光匣實拍牆！`);
              }
              return;
            }

            // Panel mode: if photo & writable module, also create a native record directly on this module's main page!
            if (mediaItem.kind === 'photo' && lightBoxModalConfig.targetSysKey) {
              const targetKey = lightBoxModalConfig.targetSysKey;
              try {
                const compressed = await compressLightBoxPhotoToDataUrl(mediaItem.blob);
                if (targetKey === 'EVENT_T' || targetKey === 'EVENT_M') {
                  const firstEvent = erpEngine.getAllEvents()[0];
                  erpEngine.addEventTracking({
                    status: '光匣實拍',
                    eventTheme: firstEvent?.eventTheme || '會員活動花絮',
                    photoTitle: `${member?.name || memberMid} · ${mediaItem.aspectLabel}實拍`,
                    shootLocation: ctx.orderCode || '現場光匣拍攝',
                    contentNotes: `透過光匣專業拍攝（${mediaItem.width}×${mediaItem.height} · ${mediaItem.colorPresetLabel}）`,
                    photoUrl: compressed,
                  });
                } else if (
                  targetKey !== 'ALL' &&
                  targetKey !== 'BOOKING' &&
                  (!activeModulePerm || activeModulePerm.canCreate)
                ) {
                  const defaultVals = buildDefaultFormValues(targetKey);
                  const titleField = Object.keys(defaultVals).find((k) =>
                    ['姓名', '名稱', '標題', '活動主題', '照片標題', '品名', '服務項目', '客戶姓名', '寵物名'].includes(k)
                  );
                  if (titleField && !defaultVals[titleField]) {
                    defaultVals[titleField] = `${mediaItem.aspectLabel} 光匣實拍`;
                  }
                  persistModuleRecord(targetKey, 'create', undefined, defaultVals, compressed);
                }
                triggerRefresh();
              } catch {
                // Showcase strip already saved above
              }
            }
            showToast(
              `已回傳「${lightBoxModalConfig.systemLabel}」：${mediaItem.name}`
            );
          }}
          onExit={() => setLightBoxModalConfig(null)}
        />
      )}
    </div>
  );

  if (!unifiedTopBar) {
    return workspaceCardContent;
  }

  const floatingModuleCards = orderedSidebarPacks.map((pack) => {
    const mKey = `${pack.baseKey}_M`;
    const tKey = `${pack.baseKey}_T`;
    const mConf = resolveSysConf(mKey);
    const tConf = resolveSysConf(tKey);
    return {
      baseKey: pack.baseKey,
      title: pack.title,
      masterKey: mKey,
      masterLabel: mConf?.name || `${pack.title}主檔`,
      masterCount: sysCounts[mKey] || 0,
      detailKey: tKey,
      detailLabel: tConf?.name || `${pack.title}副檔`,
      detailCount: sysCounts[tKey] || 0,
      imageUrl: resolveAiModuleCoverImage(pack.baseKey),
    };
  });

  const memberSubs = getMemberModuleSubscriptions(memberMid, member?.trialExpiresAt);
  const calcRemainDays = (expiresAt?: string): number => {
    if (!expiresAt) return 30;
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)));
  };

  const subscribedCatalogCards = ORDERABLE_SOFTWARE_CATALOG.flatMap((cat) => {
    if (cat.isBooking) {
      const bookingStatus = bookingProfile?.status || 'TRIAL_ACTIVE';
      const isPurchased = bookingStatus === 'ACTIVE_RENEWED';
      const isExpired = bookingStatus === 'EXPIRED_FROZEN';
      const expIso = bookingProfile?.expiresAt || member?.trialExpiresAt;
      const remainDays = calcRemainDays(expIso);
      const count = sysCounts.BOOKING || 0;
      return [
        {
          id: `sw-${cat.key}`,
          title: cat.title,
          desc: cat.masterDesc,
          badgeLabel: isExpired
            ? '已過期・永存可查詢'
            : isPurchased
              ? '已購買・直達首頁'
              : '免費體驗中・直達首頁',
          priceTag: isExpired
            ? `已過期・${count} 筆可查`
            : isPurchased
              ? `正式版・${count} 筆`
              : `剩 ${remainDays} 天・${count} 筆`,
          statusType: (isExpired ? 'expired' : isPurchased ? 'purchased' : 'trial') as
            | 'purchased'
            | 'trial'
            | 'expired',
          imageUrl: resolveAiModuleCoverImage(cat.key),
          isActive: activeSys === 'BOOKING',
          expiresAt: expIso,
          moduleKey: cat.key,
          recordCount: count,
          onClick: () => {
            setAiQuickMenuOpen(false);
            if (onNavigateToBooking) {
              onNavigateToBooking();
            } else {
              handleSwitchSys('BOOKING');
            }
          },
        },
      ];
    }

    const sub = memberSubs[cat.key];
    if (
      !sub ||
      (sub.status !== 'ACTIVE_RENEWED' &&
        sub.status !== 'TRIAL_ACTIVE' &&
        sub.status !== 'EXPIRED_FROZEN')
    ) {
      return [];
    }
    const isPurchased = sub.status === 'ACTIVE_RENEWED';
    const isExpired = sub.status === 'EXPIRED_FROZEN';
    const remainDays = calcRemainDays(sub.expiresAt);
    const mKey = `${cat.key}_M`;
    const tKey = `${cat.key}_T`;
    const totalRecords = (sysCounts[mKey] || 0) + (sysCounts[tKey] || 0);
    const targetSysKey = cat.key === 'TODO' ? 'TODO_BOARD' : mKey;
    return [
      {
        id: `sw-${cat.key}`,
        title: cat.title,
        desc: cat.masterDesc,
        badgeLabel: isExpired
          ? '已過期・永存可查詢'
          : isPurchased
            ? '已購買・直達首頁'
            : '免費體驗中・直達首頁',
        priceTag: isExpired
          ? `已過期・${totalRecords} 筆可查`
          : isPurchased
            ? `正式版・${totalRecords} 筆`
            : `剩 ${remainDays} 天・${totalRecords} 筆`,
        statusType: (isExpired ? 'expired' : isPurchased ? 'purchased' : 'trial') as
          | 'purchased'
          | 'trial'
          | 'expired',
        imageUrl: resolveAiModuleCoverImage(cat.key),
        isActive:
          activeSys === targetSysKey || activeSys === mKey || activeSys === tKey,
        purchasedAt: sub.activatedAt,
        expiresAt: sub.expiresAt,
        moduleKey: cat.key,
        recordCount: totalRecords,
        onClick: () => {
          setAiQuickMenuOpen(false);
          handleSwitchSys(targetSysKey);
        },
      },
    ];
  });

  const breakfastPurchased =
    member?.breakfastSystemStatus === 'APPROVED' && !member?.breakfastIsTrial;

  const standalonePortalCards = [
    ...(onOpenFamilyErp
      ? [
          {
            id: 'standalone-family-erp',
            title: '家庭收支明細＆進銷存系統',
            desc: '13 大生活分類帳本、日用品進銷存與多維查詢',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '30天體驗・$300/月',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('GROCERY'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenFamilyErp('ledger');
            },
          },
        ]
      : []),
    ...(onOpenBreakfastSystem
      ? [
          {
            id: 'standalone-breakfast-pos',
            title: '早餐店 POS 智慧點餐系統',
            desc: '掃碼點餐、KDS 廚房出餐、結帳日結與原料進銷存',
            badgeLabel: breakfastPurchased ? '已購買・直達首頁' : '免費體驗中・直達首頁',
            priceTag: breakfastPurchased ? '正式版・已開通' : '30天體驗・$500/月',
            statusType: (breakfastPurchased ? 'purchased' : 'trial') as 'purchased' | 'trial',
            imageUrl: resolveAiModuleCoverImage('BREAKFAST'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenBreakfastSystem();
            },
          },
        ]
      : []),
    ...(onOpenHairSalonSystem
      ? [
          {
            id: 'standalone-hair-salon',
            title: '美髮沙龍 POS 智慧系統',
            desc: '髮長加價、現場工位、設計師業績與染膏 BOM',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '獨立系統首頁',
            statusType: 'trial' as const,
            imageUrl: SALON_HERO_COVER_PHOTO,
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenHairSalonSystem();
            },
          },
        ]
      : []),
    ...(onOpenBoardroom
      ? [
          {
            id: 'standalone-boardroom',
            title: '企業高管 AI 會議室',
            desc: '多人簡報、分組討論、即時逐字稿與 AI 紀要直寫 ERP',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '獨立系統首頁',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('ALL'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenBoardroom();
            },
          },
        ]
      : []),
    ...(onOpenGreetingCards
      ? [
          {
            id: 'standalone-greeting-cards',
            title: '親朋好友節慶關懷照片圖卡',
            desc: '早安晚安、生日與傳統節慶無浮水印高畫質圖卡',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '30天體驗・$100/月',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('EVENT'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenGreetingCards();
            },
          },
        ]
      : []),
    ...(onOpenLightBoxStudio
      ? [
          {
            id: 'standalone-lightbox',
            title: '光匣｜專業拍照與錄影',
            desc: '正中裁切比例、樂齡大字語音與時間戳離線媒體庫',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '獨立系統首頁',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('CONTACT'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenLightBoxStudio();
            },
          },
        ]
      : []),
    ...(onOpenThemedPavilions
      ? [
          {
            id: 'standalone-themed-pavilions',
            title: '五大特色主題直播館',
            desc: '球賽冠名加油、街頭藝人打賞與植寵水族認養直播',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '5 大主題館',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('ELDER'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenThemedPavilions('sports');
            },
          },
        ]
      : []),
    ...(onOpenCivicOffice
      ? [
          {
            id: 'standalone-civic-office',
            title: '立委・議員・里鄰長選服系統',
            desc: '選民陳情會勘、紅白帖跑攤、里鄰廣播與長輩關懷',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '6 大選服模組',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('TCM'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenCivicOffice();
            },
          },
        ]
      : []),
    ...(onOpenAiResearch
      ? [
          {
            id: 'standalone-ai-research',
            title: 'AI 專業專題資料文件搜尋',
            desc: '即時網路檢索查證、引證來源與白皮書 Word 匯出',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: 'AI 專題庫',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('ALL'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenAiResearch();
            },
          },
        ]
      : []),
    ...(onOpenStageHost
      ? [
          {
            id: 'standalone-stage-host',
            title: '婚喪喜慶・晚會主持・卡拉OK',
            desc: '大字提詞機、互動摸彩抽獎機與手機掃碼點歌',
            badgeLabel: '免費體驗中・直達首頁',
            priceTag: '舞台娛樂',
            statusType: 'trial' as const,
            imageUrl: resolveAiModuleCoverImage('EVENT'),
            onClick: () => {
              setAiQuickMenuOpen(false);
              onOpenStageHost('ceremony');
            },
          },
        ]
      : []),
  ];

  const floatingAiProductCards = [...standalonePortalCards, ...subscribedCatalogCards];

  return (
    <>
      <MemberMinimalTopBar
        {...unifiedTopBar}
        workspaceBar={{
          memberMid,
          activeSys,
          totalCount: sysCounts.ALL || 0,
          todoCount: sysCounts.TODO_T || 0,
          overdueTodoCount,
          bookingCount: sysCounts.BOOKING || 0,
          cloudTabCount: cloudVault.sheetTabs.length,
          searchOpen: mobileSearchOpen,
          hasSearchTerm: searchTerm.length > 0,
          shareMode,
          canCreate: !(activeModulePerm && !activeModulePerm.canCreate),
          rightDrawerOpen: mobileSidebarOpen,
          aiMenuOpen: aiQuickMenuOpen,
          moduleCards: floatingModuleCards,
          aiProductCards: floatingAiProductCards,
          onSelectSys: handleUnifiedSelectSys,
          onSelectModuleKey: (sysKey) => {
            setAiQuickMenuOpen(false);
            handleSwitchSys(sysKey);
          },
          onToggleAiMenu: () => setAiQuickMenuOpen((v) => !v),
          onOpenCloud: () => setCloudModalOpen(true),
          onToggleSearch: () => setMobileSearchOpen((v) => !v),
          onToggleShareMode: handleToggleShareMode,
          onCreateRecord: () => openDrawerCreate(),
          onToggleRightDrawer: () => setMobileSidebarOpen((v) => !v),
          onNotify: showToast,
          onAfterPurchaseOrSync: () => {
            setUnlockedPacks(getMemberUnlockedPacks(memberMid));
            triggerRefresh();
            onNodesChanged?.();
          },
          renderOrderStore: () => (
            <SoftwareOrderSystemView
              memberMid={memberMid}
              theme="dark"
              onOpenModule={(key) => {
                if (key === 'BOOKING') {
                  handleSwitchSys('BOOKING');
                } else if (SYS_CONFIG[`${key}_M`]) {
                  handleSwitchSys(`${key}_M`);
                }
              }}
              onOrderCompleted={() => {
                setUnlockedPacks(getMemberUnlockedPacks(memberMid));
                syncMemberPurchasedProductsToNodes(memberMid);
                notifyNodesUpdated(memberMid);
                triggerRefresh();
                onNodesChanged?.();
              }}
              onInspectBinaryNode={(nodeId) => {
                setOrgInspectNodeId(nodeId);
                setActiveSys('ORG_TREE');
              }}
              onOpenBreakfastSystem={onOpenBreakfastSystem}
            />
          ),
        }}
      />
      <main
        className={`ais-app-main flex-1 ${
          fullWidth ? 'max-w-none' : 'max-w-7xl'
        } w-full mx-auto px-2.5 sm:px-5 lg:px-6 pt-3 pb-10`}
      >
        {workspaceCardContent}
      </main>
      <InlineLightBoxVideoModal
        videoMediaId={playingCardVideo?.mediaId || null}
        title={playingCardVideo?.title}
        onClose={() => setPlayingCardVideo(null)}
      />
    </>
  );
};
