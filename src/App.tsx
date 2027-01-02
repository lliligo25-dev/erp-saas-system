/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { erpEngine } from './services/erpEngine';
import {
  apiDownloadStandaloneBreakfastPosZip,
  apiGetSession,
  apiLogout,
  apiMemberRefreshBreakfastStatus,
  apiPublishBreakfastPosMasterDefault,
  apiQrLogin,
  ScopedBootstrapPayload,
} from './services/confidentialApiClient';
import { AuthSession, SystemStats, UserRole } from './types/erp';
import { Header, NavItem } from './components/Header';
import { MemberMinimalTopBar } from './components/MemberMinimalTopBar';
import {
  BREAKFAST_POS_THEMES,
  type BreakfastPosThemeId,
} from './services/breakfastPosEngine';
import { RoleLoginPortal } from './components/RoleLoginPortal';
import { PublicJoinFormView } from './components/PublicJoinFormView';
import { RegistrationSimulator } from './components/RegistrationSimulator';
import { MemberNodesView } from './components/MemberNodesView';
import { StorePortalView } from './components/StorePortalView';
import { CenterPortalView } from './components/CenterPortalView';
import { CrmEventsView } from './components/CrmEventsView';
import { MemberPortalView } from './components/MemberPortalView';
import { BookingSystemView } from './components/BookingSystemView';
import { MemberFiveStarWorkspace } from './components/MemberFiveStarWorkspace';
import { SoftwareOrderSystemView } from './components/SoftwareOrderSystemView';
import { BreakfastShopSystemView } from './components/BreakfastShopSystemView';
import { BreakfastMemberApprovalGate } from './components/BreakfastMemberApprovalGate';
import { getBreakfastMemberLifecycle } from './components/BreakfastPlanOrderCard';
import { ViewportToolbar, ViewportMode } from './components/ViewportToolbar';
import {
  PublicShareDeployModal,
  ShareDeployModalTab,
} from './components/PublicShareDeployModal';
import {
  FontPreferences,
  FONT_UPDATED_EVENT,
  loadFontPreferences,
  saveFontPreferences,
  applyFontPreferencesToDocument,
} from './services/fontPreferences';
import {
  loadScrollbarPreferences,
  applyScrollbarPreferencesToDocument,
  loadMobileHideDescriptions,
  applyMobileHideDescriptionsToDocument,
} from './services/scrollbarPreferences';
import {
  loadRestorableBootLayout,
  patchLastLayoutSnapshot,
  type StandalonePortalSnapshot,
} from './services/lastLayoutPersistence';
import {
  parsePortalFromUrl,
  detectLineInAppBrowser,
  detectMobileUserAgent,
} from './services/rolePortalUrlService';
import { LineInAppBanner } from './components/LineInAppBanner';
import { MobileSettingsDrawer } from './components/MobileSettingsDrawer';
import { MobileDeviceShell, MobilePhonePreset } from './components/MobileDeviceShell';
import { GlobalAiFloatingCardLauncher } from './components/GlobalAiFloatingCardLauncher';
import welcomeSplashImg from './assets/images/welcome_splash_1795778610216.jpg';
import { Search, RotateCcw, ShieldCheck, Menu, Camera, Store, Video, UtensilsCrossed, Mic, BookOpen, Landmark, Trophy, HeartHandshake, Wallet } from 'lucide-react';
import type { LightBoxErpContext, LightBoxMediaItem } from './services/lightBoxMediaStore';
import {
  NATIVE_PUBLISHED_EVENT,
  LightBoxNativePublishPayload,
  consumePendingErpBridgeRecords,
} from './services/lightBoxErpRouter';
import {
  ensurePendingSyncAutoFlushListeners,
  syncTaskWithReliableOutbox,
} from './services/pendingSyncQueue';

// 方案 B 保密原則：總部機密儀表板、閉環清算器、全網樹圖與 GAS/MySQL 程式碼僅動態延遲載入，
// 一般會員、營業店、教育中心與未登入訪客的瀏覽器永遠不會下載到總部模組程式碼。
const OverviewView = lazy(() =>
  import('./components/OverviewView').then((m) => ({ default: m.OverviewView }))
);
const DualTreeVisualizer = lazy(() =>
  import('./components/DualTreeVisualizer').then((m) => ({ default: m.DualTreeVisualizer }))
);
const MonolineQueueView = lazy(() =>
  import('./components/MonolineQueueView').then((m) => ({ default: m.MonolineQueueView }))
);
const SettlementCalculator = lazy(() =>
  import('./components/SettlementCalculator').then((m) => ({ default: m.SettlementCalculator }))
);
const GasCodeAndApiView = lazy(() =>
  import('./components/GasCodeAndApiView').then((m) => ({ default: m.GasCodeAndApiView }))
);
const MemberLookupModal = lazy(() =>
  import('./components/MemberLookupModal').then((m) => ({ default: m.MemberLookupModal }))
);
const HqDatabaseAdminView = lazy(() =>
  import('./components/HqDatabaseAdminView').then((m) => ({ default: m.HqDatabaseAdminView }))
);
const HairSalonShopSystemView = lazy(() =>
  import('./components/HairSalonShopSystemView').then((m) => ({
    default: m.HairSalonShopSystemView,
  }))
);
const LightBoxCameraStudioView = lazy(() =>
  import('./components/LightBoxCameraStudioView').then((m) => ({
    default: m.LightBoxCameraStudioView,
  }))
);
const LightBoxLiveRoomView = lazy(() =>
  import('./components/lightbox/LightBoxLiveRoomView').then((m) => ({
    default: m.LightBoxLiveRoomView,
  }))
);
const LiveDepartmentMallView = lazy(() =>
  import('./components/LiveDepartmentMallView').then((m) => ({
    default: m.LiveDepartmentMallView,
  }))
);
const ExecutiveBoardroomView = lazy(() =>
  import('./components/boardroom/ExecutiveBoardroomView').then((m) => ({
    default: m.ExecutiveBoardroomView,
  }))
);
const StageHostKaraokeSystemView = lazy(() =>
  import('./components/stagehost/StageHostKaraokeSystemView').then((m) => ({
    default: m.StageHostKaraokeSystemView,
  }))
);
const AiResearchDocsView = lazy(() =>
  import('./components/research/AiResearchDocsView').then((m) => ({
    default: m.AiResearchDocsView,
  }))
);
const CivicOfficeHubView = lazy(() =>
  import('./components/civic/CivicOfficeHubView').then((m) => ({
    default: m.CivicOfficeHubView,
  }))
);
const ThemedLivePavilionsHubView = lazy(() =>
  import('./components/pavilions/ThemedLivePavilionsHubView').then((m) => ({
    default: m.ThemedLivePavilionsHubView,
  }))
);
const GreetingCardStudioView = lazy(() =>
  import('./components/greeting/GreetingCardStudioView').then((m) => ({
    default: m.GreetingCardStudioView,
  }))
);
const FamilyLedgerErpView = lazy(() =>
  import('./components/familyerp/FamilyLedgerErpView').then((m) => ({
    default: m.FamilyLedgerErpView,
  }))
);

const VIEWPORT_MODE_STORAGE_KEY = 'ais_viewport_mode';
const MOBILE_PRESET_STORAGE_KEY = 'ais_mobile_phone_preset';

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  HQ_STAFF: [
    { id: 'overview', label: '總部總覽' },
    {
      id: 'registration',
      label: '開通與預約',
      matchTabs: ['booking_system', 'software_order', 'member_nodes', 'member_portal'],
    },
    {
      id: 'tree_explorer',
      label: '雙軌與單軌',
      matchTabs: ['binary_tree', 'monoline'],
    },
    {
      id: 'settlement',
      label: '閉環與門店',
      matchTabs: ['store_portal', 'center_portal'],
    },
    {
      id: 'hq_db_admin',
      label: '資料庫與 GAS',
      matchTabs: ['crm_events', 'gas_api'],
    },
  ],
  MEMBER: [
    { id: 'member_fivestar', label: '全能五星會員系統' },
    { id: 'software_order', label: 'AI 軟體訂購系統' },
    { id: 'member_portal', label: '個人戰情室' },
    { id: 'booking_system', label: 'AI 個人預約系統' },
    { id: 'member_nodes', label: '我的組織與節點' },
    { id: 'registration', label: '推薦夥伴開通' },
  ],
  STORE: [
    { id: 'store_portal', label: '營業店輔導與會員管理' },
  ],
  CENTER: [
    { id: 'center_portal', label: '教育中心與學員' },
    { id: 'center_events', label: '中心活動與花絮' },
  ],
};

function getDefaultTabForRole(role: UserRole): string {
  switch (role) {
    case 'HQ_STAFF':
      return 'overview';
    case 'MEMBER':
      return 'member_fivestar';
    case 'STORE':
      return 'store_portal';
    case 'CENTER':
      return 'center_portal';
  }
}

export default function App() {
  const [initialPortalInfo] = useState(() => parsePortalFromUrl());
  const [bootRestoredLayout] = useState(() => loadRestorableBootLayout());
  const hasRestoredScrollRef = useRef(false);
  const [lockedPortalRole] = useState<UserRole | null>(initialPortalInfo.lockedRole);
  const [lockedIdentifier, setLockedIdentifier] = useState<string | null>(initialPortalInfo.targetId);
  const [showPublicJoin, setShowPublicJoin] = useState<boolean>(initialPortalInfo.isPublicJoin);
  const [publicJoinSponsorMid] = useState<string | null>(initialPortalInfo.sponsorMid);
  const [showBreakfastPortal, setShowBreakfastPortal] = useState<boolean>(
    initialPortalInfo.isBreakfastPortal || bootRestoredLayout?.standalone.kind === 'breakfast'
  );
  const [showHairSalonPortal, setShowHairSalonPortal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search).get('portal');
    if (p === 'hair-salon' || p === 'salon') return true;
    return bootRestoredLayout?.standalone.kind === 'hair_salon';
  });
  const [showLightBoxStudio, setShowLightBoxStudio] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search).get('portal');
    if (p === 'lightbox' || p === 'camera') return true;
    return bootRestoredLayout?.standalone.kind === 'lightbox';
  });
  const [liveRoomPortalParam, setLiveRoomPortalParam] = useState<{
    active: boolean;
    roomId: string;
  }>(() => {
    if (typeof window === 'undefined') return { active: false, roomId: '' };
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get('portal');
    const r = (sp.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
    if (p === 'live' || Boolean(r && p === 'live')) {
      return { active: true, roomId: r };
    }
    if (bootRestoredLayout?.standalone.kind === 'live_room') {
      return { active: true, roomId: bootRestoredLayout.standalone.roomId };
    }
    return { active: false, roomId: '' };
  });
  const [liveMallPortalParam, setLiveMallPortalParam] = useState<{
    active: boolean;
    boothId: string;
  }>(() => {
    if (typeof window === 'undefined') return { active: false, boothId: '' };
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const b = (sp.get('booth') || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 16);
    if (p === 'mall' || p === 'department' || Boolean(b && !p)) {
      return { active: true, boothId: b };
    }
    if (bootRestoredLayout?.standalone.kind === 'live_mall') {
      return { active: true, boothId: bootRestoredLayout.standalone.boothId };
    }
    return { active: false, boothId: '' };
  });
  const [boardroomPortalParam, setBoardroomPortalParam] = useState<{
    active: boolean;
    roomId: string;
  }>(() => {
    if (typeof window === 'undefined') return { active: false, roomId: '' };
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const r = (sp.get('room') || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24);
    if (
      p === 'boardroom' ||
      p === 'meeting' ||
      p === 'exec' ||
      (!p && r.startsWith('EXEC-'))
    ) {
      return { active: true, roomId: r };
    }
    if (bootRestoredLayout?.standalone.kind === 'boardroom') {
      return { active: true, roomId: bootRestoredLayout.standalone.roomId };
    }
    return { active: false, roomId: '' };
  });
  const [stageHostPortalParam, setStageHostPortalParam] = useState<{
    active: boolean;
    tab: 'ceremony' | 'gala' | 'karaoke';
    ktvRoomId: string;
    isMobileRemote: boolean;
  }>(() => {
    if (typeof window === 'undefined') {
      return { active: false, tab: 'ceremony', ktvRoomId: '', isMobileRemote: false };
    }
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const rawTab = (sp.get('tab') || '').trim().toLowerCase();
    const ktvRoomId = (sp.get('ktv_room') || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24);
    const isMobileRemote = sp.get('remote') === '1' || sp.get('remote') === 'true';

    let tab: 'ceremony' | 'gala' | 'karaoke' = 'ceremony';
    if (rawTab === 'gala' || p === 'gala') tab = 'gala';
    else if (rawTab === 'karaoke' || rawTab === 'ktv' || p === 'karaoke' || p === 'ktv' || Boolean(ktvRoomId)) {
      tab = 'karaoke';
    } else if (rawTab === 'ceremony' || p === 'ceremony') {
      tab = 'ceremony';
    }

    const active =
      p === 'stage-host' ||
      p === 'ceremony' ||
      p === 'gala' ||
      p === 'karaoke' ||
      p === 'ktv' ||
      Boolean(ktvRoomId);
    if (active) {
      return { active: true, tab, ktvRoomId, isMobileRemote };
    }
    if (bootRestoredLayout?.standalone.kind === 'stage_host') {
      return {
        active: true,
        tab: bootRestoredLayout.standalone.tab,
        ktvRoomId: bootRestoredLayout.standalone.ktvRoomId,
        isMobileRemote: bootRestoredLayout.standalone.isMobileRemote,
      };
    }
    return { active: false, tab: 'ceremony', ktvRoomId: '', isMobileRemote: false };
  });
  const [showAiResearchPortal, setShowAiResearchPortal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = (new URLSearchParams(window.location.search).get('portal') || '').trim().toLowerCase();
    if (p === 'ai-research' || p === 'research' || p === 'docs') return true;
    return bootRestoredLayout?.standalone.kind === 'ai_research';
  });
  const [showCivicOfficePortal, setShowCivicOfficePortal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = (new URLSearchParams(window.location.search).get('portal') || '').trim().toLowerCase();
    if (p === 'civic' || p === 'service' || p === 'office') return true;
    return bootRestoredLayout?.standalone.kind === 'civic_office';
  });
  const [themedPavilionsPortalParam, setThemedPavilionsPortalParam] = useState<{
    active: boolean;
    pavilion: 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium';
  }>(() => {
    if (typeof window === 'undefined') return { active: false, pavilion: 'sports' };
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const rawPav = (sp.get('pavilion') || '').trim().toLowerCase();
    const validPavilions = ['sports', 'busker', 'botanical', 'pet', 'aquarium'] as const;
    type Pav = (typeof validPavilions)[number];
    const isValidPav = (v: string): v is Pav => (validPavilions as readonly string[]).includes(v);
    if (isValidPav(p)) {
      return { active: true, pavilion: p };
    }
    if (p === 'pavilions' || p === 'live-pavilions' || p === 'themed-live') {
      return { active: true, pavilion: isValidPav(rawPav) ? rawPav : 'sports' };
    }
    if (bootRestoredLayout?.standalone.kind === 'themed_pavilions') {
      return { active: true, pavilion: bootRestoredLayout.standalone.pavilion };
    }
    return { active: false, pavilion: 'sports' };
  });
  const [greetingCardPortalParam, setGreetingCardPortalParam] = useState<{
    active: boolean;
    tab: 'studio' | 'search' | 'contacts' | 'gallery' | 'plan';
  }>(() => {
    if (typeof window === 'undefined') return { active: false, tab: 'studio' };
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const rawTab = (sp.get('tab') || '').trim().toLowerCase();
    const tab =
      rawTab === 'search' || rawTab === 'contacts' || rawTab === 'gallery' || rawTab === 'plan'
        ? rawTab
        : 'studio';
    const active = p === 'greeting-cards' || p === 'greeting' || p === 'cards' || p === 'care-cards';
    if (active) return { active: true, tab };
    if (bootRestoredLayout?.standalone.kind === 'greeting_cards') {
      return { active: true, tab: bootRestoredLayout.standalone.tab };
    }
    return { active: false, tab: 'studio' };
  });
  const [familyErpPortalParam, setFamilyErpPortalParam] = useState<{
    active: boolean;
    tab: 'ledger' | 'inventory' | 'masters' | 'query' | 'plan';
  }>(() => {
    if (typeof window === 'undefined') return { active: false, tab: 'ledger' };
    const sp = new URLSearchParams(window.location.search);
    const p = (sp.get('portal') || '').trim().toLowerCase();
    const rawTab = (sp.get('tab') || '').trim().toLowerCase();
    const tab =
      rawTab === 'inventory' || rawTab === 'masters' || rawTab === 'query' || rawTab === 'plan'
        ? rawTab
        : 'ledger';
    const active =
      p === 'family-erp' ||
      p === 'family-ledger' ||
      p === 'family-accounting' ||
      p === 'household-erp';
    if (active) return { active: true, tab };
    if (bootRestoredLayout?.standalone.kind === 'family_erp') {
      return { active: true, tab: bootRestoredLayout.standalone.tab };
    }
    return { active: false, tab: 'ledger' };
  });

  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [splashReady, setSplashReady] = useState<boolean>(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [currentTab, setCurrentTab] = useState<string>('overview');
  const [stats, setStats] = useState<SystemStats>(() => erpEngine.getStats());
  const [isLookupModalOpen, setIsLookupModalOpen] = useState(false);
  const [focusTreeId, setFocusTreeId] = useState<string | undefined>(undefined);
  const [focusMemberOrgNodeId, setFocusMemberOrgNodeId] = useState<string | undefined>(undefined);
  const [settlementTargetNodeId, setSettlementTargetNodeId] = useState<string | undefined>(undefined);
  const [memberNodesSearchMid, setMemberNodesSearchMid] = useState<string>('A-00001');
  const [memberPortalMid, setMemberPortalMid] = useState<string>('A-00001');
  const [storePortalId, setStorePortalId] = useState<string>('S-TAIPEI-01');
  const [centerPortalId, setCenterPortalId] = useState<string>('EDU-TAIPEI-01');
  const [prefillRegClient, setPrefillRegClient] = useState<{
    name: string;
    phone: string;
    line?: string;
    sponsorMid?: string;
  } | null>(null);

  const [isDedicatedMobileUrl] = useState<boolean>(
    initialPortalInfo.deviceMode === 'mobile' || detectLineInAppBrowser()
  );

  const [viewportMode, setViewportMode] = useState<ViewportMode>(() => {
    if (initialPortalInfo.deviceMode === 'mobile') {
      return 'mobile';
    }
    if (initialPortalInfo.deviceMode === 'desktop') {
      return 'desktop';
    }
    if (detectLineInAppBrowser() || detectMobileUserAgent()) {
      return 'mobile';
    }
    try {
      const saved = localStorage.getItem(VIEWPORT_MODE_STORAGE_KEY) as ViewportMode | null;
      if (saved && ['desktop', 'tablet', 'laptop', 'mobile', 'fullscreen'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore storage error
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'mobile';
    }
    return 'desktop';
  });
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [mobilePreset, setMobilePreset] = useState<MobilePhonePreset>(() => {
    try {
      const saved = localStorage.getItem(MOBILE_PRESET_STORAGE_KEY) as MobilePhonePreset | null;
      if (saved === 'compact' || saved === 'standard' || saved === 'large') {
        return saved;
      }
    } catch {
      // ignore storage error
    }
    return isDedicatedMobileUrl ? 'large' : 'standard';
  });
  const [shareDeployModal, setShareDeployModal] = useState<{
    open: boolean;
    tab: ShareDeployModalTab;
  }>({ open: false, tab: 'share' });
  const [breakfastTemplateExporting, setBreakfastTemplateExporting] = useState(false);
  const [publishingBreakfastDefault, setPublishingBreakfastDefault] = useState(false);
  const [showBreakfastUpgradeGate, setShowBreakfastUpgradeGate] = useState(false);
  const [memberBgTheme, setMemberBgTheme] = useState<BreakfastPosThemeId>(() => {
    try {
      const saved = localStorage.getItem('member_portal_bg_theme_v1');
      if (saved && BREAKFAST_POS_THEMES.some((t) => t.id === saved)) {
        return saved as BreakfastPosThemeId;
      }
    } catch {
      // ignore storage errors
    }
    return 'midnight';
  });
  const [memberCrudModeActive, setMemberCrudModeActive] = useState(false);
  const [memberCrudToggleTick, setMemberCrudToggleTick] = useState(0);
  const [memberWorkspaceDrawerTick, setMemberWorkspaceDrawerTick] = useState(0);
  const handleSelectMemberBgTheme = (themeId: BreakfastPosThemeId) => {
    setMemberBgTheme(themeId);
    try {
      localStorage.setItem('member_portal_bg_theme_v1', themeId);
    } catch {
      // ignore storage errors
    }
  };
  const [fontPrefs, setFontPrefs] = useState<FontPreferences>(() => {
    const initial = loadFontPreferences();
    applyFontPreferencesToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyFontPreferencesToDocument(fontPrefs);
    applyScrollbarPreferencesToDocument(loadScrollbarPreferences());
    applyMobileHideDescriptionsToDocument(loadMobileHideDescriptions());
    const onFontUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<FontPreferences>).detail;
      if (detail) {
        setFontPrefs(detail);
      }
    };
    window.addEventListener(FONT_UPDATED_EVENT, onFontUpdated);
    return () => window.removeEventListener(FONT_UPDATED_EVENT, onFontUpdated);
  }, []);

  // 會員開啟早餐店系統時，即時向伺服器核對 30 天體驗／正式授權效期，到期自動鎖回訂購頁
  useEffect(() => {
    if (!showBreakfastPortal || session?.role !== 'MEMBER') return;
    let cancelled = false;
    (async () => {
      const res = await apiMemberRefreshBreakfastStatus();
      if (!cancelled && res.ok && res.bootstrap) {
        erpEngine.hydrateFromServer(res.bootstrap);
        setStats(erpEngine.getStats());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showBreakfastPortal, session?.role, session?.userId]);

  // 接收「光匣拍攝設定 → 傳送到會員購買／體驗月租 AI 系統主頁」快捷指令並即時切換至目標主頁
  useEffect(() => {
    const onLightBoxJump = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          route?: 'breakfast_pos' | 'hair_salon_pos' | 'booking_system' | 'member_fivestar' | 'software_order';
          workspaceSysKey?: string;
        }>
      ).detail;
      if (!detail?.route) return;
      setShowLightBoxStudio(false);
      if (detail.route === 'breakfast_pos') {
        setShowHairSalonPortal(false);
        setShowBreakfastPortal(true);
        return;
      }
      if (detail.route === 'hair_salon_pos') {
        setShowBreakfastPortal(false);
        setShowHairSalonPortal(true);
        return;
      }
      setShowBreakfastPortal(false);
      setShowHairSalonPortal(false);
      if (detail.route === 'software_order') {
        setCurrentTab('software_order');
        return;
      }
      if (detail.route === 'booking_system') {
        setCurrentTab(session?.role === 'MEMBER' ? 'member_fivestar' : 'booking_system');
      } else {
        setCurrentTab('member_fivestar');
      }
      if (detail.workspaceSysKey) {
        window.dispatchEvent(
          new CustomEvent('erp-fivestar-focus-sys', {
            detail: { sysKey: detail.workspaceSysKey },
          })
        );
      }
    };
    window.addEventListener('erp-lightbox-jump-system', onLightBoxJump);
    return () => window.removeEventListener('erp-lightbox-jump-system', onLightBoxJump);
  }, [session?.role]);

  // 橋接「光匣表單大綱每拍自動原生上架」至 erpEngine（活動花絮、通訊錄）與可靠雲端補傳佇列
  useEffect(() => {
    const applyNativeBridgeRecord = (payload: LightBoxNativePublishPayload) => {
      if (!payload) return;
      if (payload.workspaceSysKey === 'EVENT_M') {
        erpEngine.addEvent({
          status: payload.category || '會議',
          eventTheme: payload.createdTitle,
          date: payload.date,
          location: payload.locationOrStaff || '活動現場',
          budget: Math.max(0, Number(payload.price) || 0),
          leader: payload.unitOrDuration || payload.operatorName || '光匣快拍',
          notes: payload.notes || '光匣自動上架（可稍後微調）',
          photoUrl: payload.photoDataUrl,
        });
        setStats(erpEngine.getStats());
      } else if (payload.workspaceSysKey === 'CONTACT_M') {
        erpEngine.addContact({
          status: payload.category || '親朋好友',
          name: payload.createdTitle,
          phone: payload.unitOrDuration || '0900-000-000',
          address: [payload.locationOrStaff, payload.notes].filter(Boolean).join(' · '),
          photoUrl: payload.photoDataUrl,
          ownerMid: payload.memberMid || session?.userId || 'A-00064',
        });
        setStats(erpEngine.getStats());
      } else if (payload.workspaceSysKey && payload.dynamicRecord && payload.recordId) {
        ensurePendingSyncAutoFlushListeners();
        void syncTaskWithReliableOutbox({
          taskId: `WS:${payload.memberMid}:${payload.workspaceSysKey}:${payload.recordId}`,
          kind: 'WORKSPACE_RECORD',
          memberMid: payload.memberMid,
          sysType: payload.workspaceSysKey,
          recordId: payload.recordId,
          record: payload.dynamicRecord,
          createdAt: Date.now(),
          attempts: 0,
        });
      }
    };

    const pending = consumePendingErpBridgeRecords();
    pending.forEach(applyNativeBridgeRecord);

    const onNativePublished = (ev: Event) => {
      const detail = (ev as CustomEvent<LightBoxNativePublishPayload>).detail;
      // Consume queue to avoid double-processing if already queued by router
      consumePendingErpBridgeRecords();
      if (detail) applyNativeBridgeRecord(detail);
    };
    window.addEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
    return () => window.removeEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
  }, [session?.userId]);

  const handleChangeFontPrefs = (next: FontPreferences) => {
    setFontPrefs(next);
    saveFontPreferences(next);
  };

  const refreshStats = () => {
    setStats(erpEngine.getStats());
  };

  const resolveRestoredTabForRole = (role: UserRole): string => {
    const savedTab = bootRestoredLayout?.currentTab;
    if (savedTab && NAV_BY_ROLE[role]?.some((item) => item.id === savedTab)) {
      return savedTab;
    }
    return getDefaultTabForRole(role);
  };

  useEffect(() => {
    // 清理舊版明文瀏覽器快取並改用伺服器 HttpOnly Cookie 驗證
    try {
      localStorage.removeItem('ais_erp_role_session');
    } catch {
      // ignore
    }

    let cancelled = false;
    apiGetSession(lockedPortalRole)
      .then(async (res) => {
        if (cancelled) return;
        if (res.authenticated && res.session) {
          if (res.bootstrap) {
            erpEngine.hydrateFromServer(res.bootstrap);
          }
          setSession(res.session);
          if (res.session.role === 'MEMBER') {
            setMemberPortalMid(res.session.userId);
            setMemberNodesSearchMid(res.session.userId);
          } else if (res.session.role === 'STORE') {
            setStorePortalId(res.session.userId);
          } else if (res.session.role === 'CENTER') {
            setCenterPortalId(res.session.userId);
          }
          setCurrentTab(resolveRestoredTabForRole(res.session.role));
          setStats(erpEngine.getStats());
          return;
        }

        if (initialPortalInfo.qrToken) {
          const qrRes = await apiQrLogin(initialPortalInfo.qrToken, lockedPortalRole);
          if (cancelled) return;
          try {
            const cleanedUrl = new URL(window.location.href);
            cleanedUrl.searchParams.delete('qrToken');
            window.history.replaceState({}, '', `${cleanedUrl.pathname}${cleanedUrl.search}${cleanedUrl.hash}`);
          } catch {
            // ignore history error
          }
          if (qrRes.success && qrRes.session) {
            if (qrRes.bootstrap) {
              erpEngine.hydrateFromServer(qrRes.bootstrap);
            }
            setSession(qrRes.session);
            if (qrRes.session.role === 'MEMBER') {
              setMemberPortalMid(qrRes.session.userId);
              setMemberNodesSearchMid(qrRes.session.userId);
            } else if (qrRes.session.role === 'STORE') {
              setStorePortalId(qrRes.session.userId);
            } else if (qrRes.session.role === 'CENTER') {
              setCenterPortalId(qrRes.session.userId);
            }
            setCurrentTab(resolveRestoredTabForRole(qrRes.session.role));
            setStats(erpEngine.getStats());
            return;
          }
        }

        erpEngine.clearProjection();
        setSession(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [lockedPortalRole]);

  useEffect(() => {
    if (session) {
      refreshStats();
    }
  }, [currentTab, session]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEWPORT_MODE_STORAGE_KEY, viewportMode);
    } catch {
      // ignore storage error
    }
  }, [viewportMode]);

  useEffect(() => {
    try {
      localStorage.setItem(MOBILE_PRESET_STORAGE_KEY, mobilePreset);
    } catch {
      // ignore storage error
    }
  }, [mobilePreset]);

  useEffect(() => {
    const onFsChange = () => {
      const fsActive = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(fsActive);
      if (!fsActive) {
        setViewportMode((prev) => (prev === 'fullscreen' ? 'desktop' : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleSelectViewportMode = async (nextMode: ViewportMode) => {
    if (nextMode === 'fullscreen') {
      if (viewportMode === 'fullscreen') {
        setViewportMode('desktop');
        if (document.fullscreenElement && document.exitFullscreen) {
          try {
            await document.exitFullscreen();
          } catch {
            // ignore iframe fullscreen restriction
          }
        }
        return;
      }
      setViewportMode('fullscreen');
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // graceful full-bleed fallback inside restricted iframes
        }
      }
      return;
    }

    setViewportMode(nextMode);
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
  };

  const getViewportWrapperClass = (): string => {
    switch (viewportMode) {
      case 'mobile':
        return isDedicatedMobileUrl
          ? 'ais-viewport-frame w-full max-w-[430px] mx-auto sm:my-3 sm:rounded-[28px] sm:border-[3px] sm:border-slate-700 sm:shadow-2xl overflow-hidden min-h-screen sm:min-h-[calc(100vh-3.5rem)] flex flex-col bg-slate-950'
          : 'ais-viewport-frame w-full max-w-[390px] mx-auto sm:my-3 sm:rounded-[28px] sm:border-[3px] sm:border-slate-700 sm:shadow-2xl overflow-hidden min-h-screen sm:min-h-[calc(100vh-3.5rem)] flex flex-col bg-slate-950';
      case 'tablet':
        return 'ais-viewport-frame w-full max-w-[768px] mx-auto my-3 rounded-2xl border-2 border-slate-700 shadow-2xl overflow-hidden min-h-[calc(100vh-3.5rem)] flex flex-col bg-slate-950';
      case 'laptop':
        return 'ais-viewport-frame w-full max-w-[1024px] mx-auto my-2 rounded-xl border border-slate-800 shadow-2xl overflow-hidden min-h-[calc(100vh-3.25rem)] flex flex-col bg-slate-950';
      case 'fullscreen':
        return 'ais-viewport-frame w-full flex-1 flex flex-col bg-slate-950';
      case 'desktop':
      default:
        return 'ais-viewport-frame w-full flex-1 flex flex-col bg-slate-950';
    }
  };

  const handleLoginSuccess = (
    newSession: AuthSession,
    bootstrap?: ScopedBootstrapPayload | null
  ) => {
    if (bootstrap) {
      erpEngine.hydrateFromServer(bootstrap);
    }
    setSession(newSession);
    setPrefillRegClient(null);

    if (newSession.role === 'MEMBER') {
      setMemberPortalMid(newSession.userId);
      setMemberNodesSearchMid(newSession.userId);
    } else if (newSession.role === 'STORE') {
      setStorePortalId(newSession.userId);
    } else if (newSession.role === 'CENTER') {
      setCenterPortalId(newSession.userId);
    }

    setCurrentTab(resolveRestoredTabForRole(newSession.role));
    refreshStats();
  };

  const handleLogout = async () => {
    await apiLogout();
    erpEngine.clearProjection();
    setSession(null);
    setIsLookupModalOpen(false);
    setMobileDrawerOpen(false);
  };

  const handleResetSystem = () => {
    erpEngine.initializeSystem(true);
    refreshStats();
  };

  const navigateToTreeWithNode = (nodeId?: string) => {
    if (nodeId) setFocusTreeId(nodeId);
    setCurrentTab('tree_explorer');
  };

  const navigateToSettlementWithNode = (nodeId: string) => {
    setSettlementTargetNodeId(nodeId);
    setCurrentTab('settlement');
  };

  const navigateToMemberNodes = (mid: string) => {
    setMemberNodesSearchMid(mid);
    setCurrentTab('member_nodes');
  };

  const navigateToMemberPortal = (mid?: string) => {
    if (mid) setMemberPortalMid(mid);
    setCurrentTab('member_portal');
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashReady(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const closeAllStandalonePortals = () => {
    setShowLightBoxStudio(false);
    setLiveRoomPortalParam({ active: false, roomId: '' });
    setLiveMallPortalParam({ active: false, boothId: '' });
    setBoardroomPortalParam({ active: false, roomId: '' });
    setStageHostPortalParam({ active: false, tab: 'ceremony', ktvRoomId: '', isMobileRemote: false });
    setShowAiResearchPortal(false);
    setShowCivicOfficePortal(false);
    setThemedPavilionsPortalParam({ active: false, pavilion: 'sports' });
    setGreetingCardPortalParam({ active: false, tab: 'studio' });
    setFamilyErpPortalParam({ active: false, tab: 'ledger' });
    setShowHairSalonPortal(false);
    setShowBreakfastPortal(false);
  };

  const hasAnyStandalonePortal =
    showLightBoxStudio ||
    liveRoomPortalParam.active ||
    liveMallPortalParam.active ||
    boardroomPortalParam.active ||
    stageHostPortalParam.active ||
    showAiResearchPortal ||
    showCivicOfficePortal ||
    themedPavilionsPortalParam.active ||
    greetingCardPortalParam.active ||
    familyErpPortalParam.active ||
    showHairSalonPortal ||
    showBreakfastPortal;

  const isSplashActive = !authChecked || !splashReady;

  const currentStandaloneSnapshot: StandalonePortalSnapshot = showLightBoxStudio
    ? { kind: 'lightbox' }
    : liveRoomPortalParam.active
      ? { kind: 'live_room', roomId: liveRoomPortalParam.roomId }
      : liveMallPortalParam.active
        ? { kind: 'live_mall', boothId: liveMallPortalParam.boothId }
        : boardroomPortalParam.active
          ? { kind: 'boardroom', roomId: boardroomPortalParam.roomId }
          : stageHostPortalParam.active
            ? {
                kind: 'stage_host',
                tab: stageHostPortalParam.tab,
                ktvRoomId: stageHostPortalParam.ktvRoomId,
                isMobileRemote: stageHostPortalParam.isMobileRemote,
              }
            : showAiResearchPortal
              ? { kind: 'ai_research' }
              : showCivicOfficePortal
                ? { kind: 'civic_office' }
                : themedPavilionsPortalParam.active
                  ? {
                      kind: 'themed_pavilions',
                      pavilion: themedPavilionsPortalParam.pavilion,
                    }
                  : greetingCardPortalParam.active
                    ? { kind: 'greeting_cards', tab: greetingCardPortalParam.tab }
                    : familyErpPortalParam.active
                      ? { kind: 'family_erp', tab: familyErpPortalParam.tab }
                      : showHairSalonPortal
                        ? { kind: 'hair_salon' }
                        : showBreakfastPortal
                          ? { kind: 'breakfast' }
                          : { kind: 'none' };

  const latestLayoutRef = useRef({
    standalone: currentStandaloneSnapshot,
    role: session?.role as string | undefined,
    userId: session?.userId as string | undefined,
    currentTab,
    viewportMode,
    mobilePreset,
    memberBgTheme,
  });
  latestLayoutRef.current = {
    standalone: currentStandaloneSnapshot,
    role: session?.role,
    userId: session?.userId,
    currentTab,
    viewportMode,
    mobilePreset,
    memberBgTheme,
  };

  // Continuous auto-save whenever active portal, tab, viewport, or theme changes (after boot splash finishes)
  useEffect(() => {
    if (isSplashActive) return;
    patchLastLayoutSnapshot({
      standalone: currentStandaloneSnapshot,
      role: session?.role,
      userId: session?.userId,
      currentTab,
      viewportMode,
      mobilePreset,
      memberBgTheme,
    });
  }, [
    isSplashActive,
    showLightBoxStudio,
    liveRoomPortalParam.active,
    liveRoomPortalParam.roomId,
    liveMallPortalParam.active,
    liveMallPortalParam.boothId,
    boardroomPortalParam.active,
    boardroomPortalParam.roomId,
    stageHostPortalParam.active,
    stageHostPortalParam.tab,
    stageHostPortalParam.ktvRoomId,
    stageHostPortalParam.isMobileRemote,
    showAiResearchPortal,
    showCivicOfficePortal,
    themedPavilionsPortalParam.active,
    themedPavilionsPortalParam.pavilion,
    greetingCardPortalParam.active,
    greetingCardPortalParam.tab,
    familyErpPortalParam.active,
    familyErpPortalParam.tab,
    showHairSalonPortal,
    showBreakfastPortal,
    session?.role,
    session?.userId,
    currentTab,
    viewportMode,
    mobilePreset,
    memberBgTheme,
  ]);

  // Shutdown / Browser Close / App Hide synchronous auto-save (關機自動儲存最後版面)
  useEffect(() => {
    if (isSplashActive) return;
    const flushLastLayoutOnShutdown = () => {
      const cur = latestLayoutRef.current;
      const scrollY = typeof window !== 'undefined' ? Math.max(0, Math.round(window.scrollY || 0)) : 0;
      patchLastLayoutSnapshot({
        standalone: cur.standalone,
        role: cur.role,
        userId: cur.userId,
        currentTab: cur.currentTab,
        viewportMode: cur.viewportMode,
        mobilePreset: cur.mobilePreset,
        memberBgTheme: cur.memberBgTheme,
        scrollY,
      });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushLastLayoutOnShutdown();
      }
    };
    window.addEventListener('beforeunload', flushLastLayoutOnShutdown);
    window.addEventListener('pagehide', flushLastLayoutOnShutdown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushLastLayoutOnShutdown);
      window.removeEventListener('pagehide', flushLastLayoutOnShutdown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isSplashActive]);

  // Restore last scroll position once on startup (開機恢復上次捲動位置)
  useEffect(() => {
    if (isSplashActive || hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;
    const savedY = bootRestoredLayout?.scrollY;
    if (savedY && savedY > 0) {
      const timer = window.setTimeout(() => {
        window.scrollTo({ top: savedY, behavior: 'auto' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isSplashActive, bootRestoredLayout]);

  const isMemberFiveStarMounted =
    !isSplashActive &&
    !hasAnyStandalonePortal &&
    session?.role === 'MEMBER' &&
    currentTab === 'member_fivestar';
  const hasOwnSettingsDrawer =
    !isSplashActive &&
    (!hasAnyStandalonePortal || familyErpPortalParam.active || showBreakfastPortal);

  const renderActivePage = () => {
  // Startup Welcome Splash Screen while Render server wakes up & session verifies
  if (!authChecked || !splashReady) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-[radial-gradient(circle_at_top,#1e293b_0%,#020617_70%)] text-slate-100 flex items-center justify-center p-5">
        <div className="w-full max-w-[520px] rounded-3xl overflow-hidden border border-amber-400/35 bg-slate-900 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="relative aspect-video overflow-hidden bg-slate-950">
            <img
              src={welcomeSplashImg}
              alt="歡迎再次光臨"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-slate-950/45 to-slate-950/90 flex flex-col items-center justify-end px-5 py-6 text-center">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.14em] text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
                歡迎再次光臨
              </h1>
              <p className="mt-2 text-base sm:text-lg font-bold tracking-[0.16em] text-amber-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
                再等一下！
              </p>
            </div>
          </div>
          <div className="px-5 py-4 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-slate-300 tracking-wide">
            <ShieldCheck className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
            <span>
              {authChecked ? '安全驗證完成，即將進入系統...' : '系統正在啟動連線中，請稍候片刻...'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Standalone Reusable「光匣｜專業拍照與錄影模組」(?portal=lightbox or opened from Drawer / Toolbar / AI Menu)
  if (showLightBoxStudio) {
    const handleAttachToErp = (mediaItem: LightBoxMediaItem, context: LightBoxErpContext) => {
      try {
        const key = 'erp_lightbox_attachments_v1';
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const record = {
          attachmentId: `ATT-${Date.now()}`,
          mediaId: mediaItem.id,
          fileName: mediaItem.name,
          kind: mediaItem.kind,
          mimeType: mediaItem.mimeType,
          sizeBytes: mediaItem.sizeBytes,
          width: mediaItem.width,
          height: mediaItem.height,
          aspectId: mediaItem.aspectId,
          watermarked: mediaItem.watermarked,
          tenantId: context.tenantId || 'TENANT-HQ-01',
          targetTable: context.targetTable || 'products',
          scenario: context.scenario,
          orderCode: context.orderCode || '',
          operatorName: context.operatorName || session?.displayName || '系統操作員',
          operatorRole: session?.role || 'GUEST',
          operatorId: session?.userId || '',
          attachedAt: new Date().toISOString(),
        };
        const nextList = [record, ...(Array.isArray(existing) ? existing : [])].slice(0, 200);
        localStorage.setItem(key, JSON.stringify(nextList));
      } catch {
        // ignore storage quota errors
      }
    };

    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B0C0E] text-[#F3F4F6] flex items-center justify-center text-sm font-semibold">
            正在載入「光匣｜專業拍照與錄影模組」...
          </div>
        }
      >
        <LightBoxCameraStudioView
          returnTargetLabel={session ? 'ERP 系統' : '系統首頁'}
          autoReturnOnAttach
          initialContext={{
            tenantId: 'TENANT-HQ-01',
            scenario:
              session?.role === 'MEMBER'
                ? 'distributor_promo'
                : session?.role === 'STORE'
                  ? 'logistics_proof'
                  : 'product_catalog',
            operatorName: session?.displayName || '產銷操作員',
            distributorId: session?.userId || 'A-00064',
            role: session?.role || 'HQ_STAFF',
            autoWatermark: session?.role === 'STORE',
            recommendedAspect:
              session?.role === 'MEMBER'
                ? '3:4'
                : session?.role === 'STORE'
                  ? '4:3'
                  : '1:1',
          }}
          onAttachToErp={handleAttachToErp}
          onExit={() => setShowLightBoxStudio(false)}
          exitLabel={session ? '返回 ERP' : '返回首頁'}
        />
      </Suspense>
    );
  }

  // Standalone Public Live Broadcast & 2-Way Video Call Room (?portal=live&room=LIVE-XXXXXX)
  if (liveRoomPortalParam.active) {
    return (
      <div className="min-h-[100dvh] h-[100dvh] bg-[#0B0C0E] text-[#F3F4F6] flex flex-col overflow-hidden">
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-sm font-semibold text-white">
              正在載入光匣即時直播與雙向視訊對話間...
            </div>
          }
        >
          <LightBoxLiveRoomView
            initialRoomId={liveRoomPortalParam.roomId}
            defaultDisplayName={session?.displayName || ''}
            accountKey={session?.userId || ''}
            onExit={() => {
              setLiveRoomPortalParam({ active: false, roomId: '' });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('room');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Public Online Live Boutique Department Store Hall (?portal=mall&booth=B-101)
  if (liveMallPortalParam.active) {
    return (
      <div className="min-h-screen bg-[#0E0F12] text-[#F4F1EA]">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-[#F4F1EA]">
              正在開啟「雲端星光百貨｜線上直播專櫃大廳」...
            </div>
          }
        >
          <LiveDepartmentMallView
            initialBoothId={liveMallPortalParam.boothId}
            defaultDisplayName={session?.displayName || ''}
            defaultOwnerCode={session?.userId || ''}
            onExit={() => {
              setLiveMallPortalParam({ active: false, boothId: '' });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('booth');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Independent Pro Module: Enterprise Executive AI Boardroom (?portal=boardroom&room=EXEC-XXXXXX)
  if (boardroomPortalParam.active) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-200">
              正在啟動「企業高管 AI 會議室｜月租專業版」...
            </div>
          }
        >
          <ExecutiveBoardroomView
            initialRoomId={boardroomPortalParam.roomId}
            companyKey={session?.userId || null}
            companyName={session?.displayName || null}
            defaultDisplayName={session?.displayName || null}
            defaultTitle={session?.role === 'HQ_STAFF' ? '總部高階主管' : '企業主管'}
            isHqAdmin={session?.role === 'HQ_STAFF'}
            onOpenBreakfastSystem={() => {
              setBoardroomPortalParam({ active: false, roomId: '' });
              setShowBreakfastPortal(true);
            }}
            onExit={() => {
              setBoardroomPortalParam({ active: false, roomId: '' });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('room');
                window.history.replaceState({}, '', url.toString());
              }
            }}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Independent Pro Module: Ceremony Host · Gala Host · Karaoke Ordering System
  if (stageHostPortalParam.active) {
    return (
      <div className="min-h-screen bg-[#090D16] text-slate-100">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-200">
              正在啟動「專業主持・晚會・卡拉OK點歌系統」...
            </div>
          }
        >
          <StageHostKaraokeSystemView
            initialTab={stageHostPortalParam.tab}
            initialKtvRoomId={stageHostPortalParam.ktvRoomId}
            isMobileKtvRemote={stageHostPortalParam.isMobileRemote}
            defaultDisplayName={session?.displayName || ''}
            onExit={() => {
              setStageHostPortalParam({
                active: false,
                tab: 'ceremony',
                ktvRoomId: '',
                isMobileRemote: false,
              });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('tab');
                url.searchParams.delete('ktv_room');
                url.searchParams.delete('remote');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Independent Pro Module: AI Professional Topic Research & Document Search (?portal=ai-research)
  if (showAiResearchPortal) {
    return (
      <div className="min-h-screen bg-[#090E1A] text-slate-100">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-200">
              正在啟動「AI 專業專題資料文件搜尋系統」...
            </div>
          }
        >
          <AiResearchDocsView
            defaultDisplayName={session?.displayName || ''}
            onExit={() => {
              setShowAiResearchPortal(false);
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Independent Pro Module: Taiwan Civic Office & Constituent Service Suite (?portal=civic)
  if (showCivicOfficePortal) {
    return (
      <div className="min-h-screen bg-[#090E1A] text-slate-100">
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-200">
              正在啟動「立委・議員・里長・鄰長｜政務選服輔助系統」...
            </div>
          }
        >
          <CivicOfficeHubView
            defaultDisplayName={session?.displayName || ''}
            onExit={() => {
              setShowCivicOfficePortal(false);
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
            onOpenStageHost={(tab = 'ceremony') => {
              setShowCivicOfficePortal(false);
              setStageHostPortalParam({
                active: true,
                tab,
                ktvRoomId: '',
                isMobileRemote: false,
              });
            }}
            onOpenAiResearch={() => {
              setShowCivicOfficePortal(false);
              setShowAiResearchPortal(true);
            }}
            onOpenLiveRoom={(roomId) => {
              setShowCivicOfficePortal(false);
              setLiveRoomPortalParam({ active: true, roomId });
            }}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Unified 5-Pavilion Themed Live Broadcast & Adoption Hub
  // (?portal=pavilions&pavilion=sports|busker|botanical|pet|aquarium or ?portal=sports|busker|botanical|pet|aquarium)
  if (themedPavilionsPortalParam.active) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <Suspense
          fallback={
            <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center text-sm font-semibold">
              正在載入五大特色主題直播館（球賽・街頭藝人・植物・寵物・水族認養）...
            </div>
          }
        >
          <ThemedLivePavilionsHubView
            initialPavilion={themedPavilionsPortalParam.pavilion}
            defaultDisplayName={session?.displayName || session?.userId || '現場貴賓'}
            onExit={() => {
              setThemedPavilionsPortalParam({ active: false, pavilion: 'sports' });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('pavilion');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
            onOpenLiveRoom={(roomId) => {
              setThemedPavilionsPortalParam({ active: false, pavilion: 'sports' });
              setLiveRoomPortalParam({ active: true, roomId });
            }}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Greeting Photo-Card Care System (30-Day Free Trial · NT$100/Month)
  // (?portal=greeting-cards&tab=studio|search|contacts|gallery|plan)
  if (greetingCardPortalParam.active) {
    return (
      <div className="min-h-screen bg-[#0D0E11] text-[#F5F2EB]">
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#0D0E11] text-zinc-200 flex items-center justify-center text-sm font-semibold">
              正在載入暖心光影｜親朋好友節慶關懷專業照片圖卡系統...
            </div>
          }
        >
          <GreetingCardStudioView
            defaultDisplayName={session?.displayName || session?.userId || ''}
            initialTab={greetingCardPortalParam.tab}
            onExit={() => {
              setGreetingCardPortalParam({ active: false, tab: 'studio' });
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('portal');
                url.searchParams.delete('tab');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            exitLabel={session ? '返回主系統' : '前往登入入口'}
          />
        </Suspense>
      </div>
    );
  }

  // Standalone Family Daily Living Accounting & Inventory ERP System (30-Day Free Trial · NT$300/Month)
  // (?portal=family-erp&tab=ledger|inventory|masters|query|plan)
  if (familyErpPortalParam.active) {
    const isMobilePreview = viewportMode === 'mobile';
    const closeFamilyErpAndClearUrl = () => {
      setFamilyErpPortalParam({ active: false, tab: 'ledger' });
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('portal');
        url.searchParams.delete('tab');
        window.history.replaceState({}, '', url.toString());
      }
    };

    const familyErpContent = (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B101B] text-slate-300 flex items-center justify-center text-sm font-semibold">
            正在載入家庭日常生活收支明細＆進銷存系統（主檔・副檔・查詢）...
          </div>
        }
      >
        <FamilyLedgerErpView
          defaultDisplayName={session?.displayName || session?.userId || ''}
          initialTab={familyErpPortalParam.tab}
          onExit={closeFamilyErpAndClearUrl}
          exitLabel={session ? '返回主系統' : '前往登入入口'}
          onOpenSettingsDrawer={() => setMobileDrawerOpen(true)}
        />
      </Suspense>
    );

    const familyErpDrawerOverlay = (
      <MobileSettingsDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        session={session}
        lockedPortalRole={lockedPortalRole}
        viewportMode={viewportMode}
        isNativeFullscreen={isNativeFullscreen}
        onSelectViewportMode={handleSelectViewportMode}
        fontPrefs={fontPrefs}
        onChangeFontPrefs={handleChangeFontPrefs}
        onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
        onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
        onOpenBreakfastSystem={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setShowBreakfastPortal(true);
              }
        }
        onOpenHairSalonSystem={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setShowHairSalonPortal(true);
              }
        }
        onOpenLightBoxStudio={() => {
          closeFamilyErpAndClearUrl();
          setShowLightBoxStudio(true);
        }}
        onOpenLiveMall={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setLiveMallPortalParam({ active: true, boothId: '' });
              }
        }
        onOpenBoardroom={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setBoardroomPortalParam({ active: true, roomId: '' });
              }
        }
        onOpenStageHost={
          lockedPortalRole
            ? undefined
            : (tab = 'ceremony') => {
                closeFamilyErpAndClearUrl();
                setStageHostPortalParam({
                  active: true,
                  tab,
                  ktvRoomId: '',
                  isMobileRemote: false,
                });
              }
        }
        onOpenAiResearch={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setShowAiResearchPortal(true);
              }
        }
        onOpenCivicOffice={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setShowCivicOfficePortal(true);
              }
        }
        onOpenThemedPavilions={
          lockedPortalRole
            ? undefined
            : (pavilion = 'sports') => {
                closeFamilyErpAndClearUrl();
                setThemedPavilionsPortalParam({ active: true, pavilion });
              }
        }
        onOpenGreetingCards={
          lockedPortalRole
            ? undefined
            : () => {
                closeFamilyErpAndClearUrl();
                setGreetingCardPortalParam({ active: true, tab: 'studio' });
              }
        }
        onOpenFamilyErp={
          lockedPortalRole ? undefined : () => setMobileDrawerOpen(false)
        }
      />
    );

    return (
      <div className="min-h-screen bg-[#0B101B] text-slate-100 flex flex-col">
        {isMobilePreview ? (
          <MobileDeviceShell
            preset={mobilePreset}
            onChangePreset={setMobilePreset}
            onExitMobileMode={() => handleSelectViewportMode('desktop')}
            scrollContent={familyErpContent}
            overlayContent={familyErpDrawerOverlay}
          />
        ) : (
          <div className="flex-1 bg-[#0B101B] w-full max-w-full overflow-x-clip">
            <div
              data-viewport={viewportMode}
              className={
                viewportMode === 'tablet'
                  ? 'ais-viewport-frame relative w-full max-w-[768px] mx-auto my-3 rounded-2xl border-2 border-slate-700 shadow-2xl overflow-hidden h-[calc(100vh-1.5rem)] flex flex-col bg-[#0B101B]'
                  : viewportMode === 'laptop'
                    ? 'ais-viewport-frame relative w-full max-w-[1024px] mx-auto my-2 rounded-xl border border-slate-800 shadow-2xl overflow-hidden h-[calc(100vh-1rem)] flex flex-col bg-[#0B101B]'
                    : getViewportWrapperClass()
              }
            >
              {viewportMode === 'tablet' || viewportMode === 'laptop' ? (
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col">
                  {familyErpContent}
                </div>
              ) : (
                familyErpContent
              )}
              {familyErpDrawerOverlay}
            </div>
          </div>
        )}
        <PublicShareDeployModal
          isOpen={shareDeployModal.open}
          initialTab={shareDeployModal.tab}
          onClose={() => setShareDeployModal((prev) => ({ ...prev, open: false }))}
          sessionRole={session?.role || null}
          sessionUserId={session?.userId || null}
          lockedPortalRole={lockedPortalRole}
        />
      </div>
    );
  }

  // Standalone Independent Hair Salon POS System (?portal=hair-salon or opened from AI Menu / Drawer)
  if (showHairSalonPortal) {
    const salonShopParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('shop')
        : null;
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center text-sm font-semibold">
            正在載入美髮沙龍 POS 智慧系統...
          </div>
        }
      >
        <LineInAppBanner />
        <HairSalonShopSystemView
          initialShopName={salonShopParam}
          onExitToMain={() => setShowHairSalonPortal(false)}
          exitLabel={session ? '返回工作台' : '返回登入首頁'}
          onOpenSettingsDrawer={() => setMobileDrawerOpen((v) => !v)}
        />
      </Suspense>
    );
  }

  // Standalone Independent Breakfast Shop System (?portal=breakfast) — completely separated from StorePortalView
  if (showBreakfastPortal) {
    const isMobilePreview = viewportMode === 'mobile';
    const currentMemberRecord =
      session?.role === 'MEMBER' ? erpEngine.getMemberById(session.userId) : undefined;
    const breakfastLifecycle =
      session?.role === 'MEMBER'
        ? getBreakfastMemberLifecycle(currentMemberRecord)
        : null;
    const isMemberNeedingApproval =
      session?.role === 'MEMBER' && !breakfastLifecycle?.hasActiveAccess;
    const shouldShowGate = isMemberNeedingApproval || showBreakfastUpgradeGate;

    const trialExpiresLabel = currentMemberRecord?.breakfastExpiresAt
      ? new Intl.DateTimeFormat('zh-TW', {
          timeZone: 'Asia/Taipei',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(currentMemberRecord.breakfastExpiresAt))
      : '';

    const breakfastTrialBanner =
      session?.role === 'MEMBER' &&
      breakfastLifecycle?.lifecycle === 'TRIAL_ACTIVE'
        ? {
            remainingDays: breakfastLifecycle.remainingDays,
            expiresAtLabel: trialExpiresLabel || '30 天後',
            renewalPending: Boolean(currentMemberRecord?.breakfastRenewalPending),
            onUpgradeClick: () => setShowBreakfastUpgradeGate(true),
          }
        : null;

    const breakfastContent = shouldShowGate && session?.role === 'MEMBER' ? (
      <>
        <LineInAppBanner />
        <BreakfastMemberApprovalGate
          memberMid={session.userId}
          memberName={currentMemberRecord?.name || session.displayName}
          canReturnToPos={!isMemberNeedingApproval}
          onReturnToPos={() => setShowBreakfastUpgradeGate(false)}
          onApprovedUnlocked={() => {
            setShowBreakfastUpgradeGate(false);
            refreshStats();
          }}
          onExitToMain={() => {
            setShowBreakfastUpgradeGate(false);
            setShowBreakfastPortal(false);
          }}
        />
      </>
    ) : (
      <>
        <LineInAppBanner />
        <BreakfastShopSystemView
          initialShopName={
            initialPortalInfo.breakfastShop || currentMemberRecord?.breakfastShopName || null
          }
          initialTableLabel={initialPortalInfo.breakfastTable}
          initialTab={initialPortalInfo.breakfastTab}
          onExitToMain={() => {
            setShowBreakfastUpgradeGate(false);
            setShowBreakfastPortal(false);
          }}
          exitLabel={session ? '返回管理工作台' : '返回統一登入中心'}
          onOpenSettingsDrawer={() => setMobileDrawerOpen((v) => !v)}
          settingsDrawerOpen={mobileDrawerOpen}
          trialBanner={breakfastTrialBanner}
          standaloneExporting={breakfastTemplateExporting}
          onExportStandaloneTemplate={
            session?.role === 'HQ_STAFF'
              ? async () => {
                  if (breakfastTemplateExporting) {
                    return { ok: true };
                  }
                  setBreakfastTemplateExporting(true);
                  const res = await apiDownloadStandaloneBreakfastPosZip();
                  setBreakfastTemplateExporting(false);
                  if (!res.ok) {
                    return {
                      ok: false,
                      message: res.error || '下載獨立早餐店 POS 客製樣本失敗，請確認已登入總部帳號。',
                    };
                  }
                  return {
                    ok: true,
                    message: `已下載獨立早餐店 POS 客製樣本 (breakfast-pos-standalone-template.zip${res.fileCount ? `，共 ${res.fileCount} 個檔案` : ''})！上傳至 GitHub 後即可在 Google AI Studio「My Apps」匯入成為全新獨立專案。`,
                  };
                }
              : undefined
          }
          publishingMasterDefault={publishingBreakfastDefault}
          onPublishMasterDefault={
            session?.role === 'HQ_STAFF'
              ? async (snapshot) => {
                  if (publishingBreakfastDefault) {
                    return { ok: true };
                  }
                  setPublishingBreakfastDefault(true);
                  const res = await apiPublishBreakfastPosMasterDefault(snapshot);
                  setPublishingBreakfastDefault(false);
                  if (!res.ok) {
                    return {
                      ok: false,
                      message: res.error || '取代開機初始值失敗，請確認已登入總部帳號。',
                    };
                  }
                  return {
                    ok: true,
                    message: `已成功將目前早餐店完整設定（共 ${snapshot.menu.length} 道餐點、${snapshot.menuCategories.length} 個分類、${snapshot.ingredients.length} 項原物料）取代為開機初始值！所有新購買會員開機與匯出獨立樣本都將直接呈現此畫面。`,
                  };
                }
              : undefined
          }
        />
      </>
    );

    const breakfastDrawerOverlay = (
      <MobileSettingsDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        session={session}
        lockedPortalRole={lockedPortalRole}
        viewportMode={viewportMode}
        isNativeFullscreen={isNativeFullscreen}
        onSelectViewportMode={handleSelectViewportMode}
        fontPrefs={fontPrefs}
        onChangeFontPrefs={handleChangeFontPrefs}
        onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
        onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
      />
    );

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {isMobilePreview ? (
          <MobileDeviceShell
            preset={mobilePreset}
            onChangePreset={setMobilePreset}
            onExitMobileMode={() => handleSelectViewportMode('desktop')}
            scrollContent={breakfastContent}
            overlayContent={breakfastDrawerOverlay}
          />
        ) : (
          <div className="flex-1 bg-slate-950 w-full max-w-full overflow-x-clip">
            <div
              data-viewport={viewportMode}
              className={
                viewportMode === 'tablet'
                  ? 'ais-viewport-frame relative w-full max-w-[768px] mx-auto my-3 rounded-2xl border-2 border-slate-700 shadow-2xl overflow-hidden h-[calc(100vh-1.5rem)] flex flex-col bg-slate-950'
                  : viewportMode === 'laptop'
                    ? 'ais-viewport-frame relative w-full max-w-[1024px] mx-auto my-2 rounded-xl border border-slate-800 shadow-2xl overflow-hidden h-[calc(100vh-1rem)] flex flex-col bg-slate-950'
                    : getViewportWrapperClass()
              }
            >
              {viewportMode === 'tablet' || viewportMode === 'laptop' ? (
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col">
                  {breakfastContent}
                </div>
              ) : (
                breakfastContent
              )}
              {breakfastDrawerOverlay}
            </div>
          </div>
        )}
        <PublicShareDeployModal
          isOpen={shareDeployModal.open}
          initialTab={shareDeployModal.tab}
          onClose={() => setShareDeployModal((prev) => ({ ...prev, open: false }))}
          sessionRole={session?.role || null}
          sessionUserId={session?.userId || null}
          lockedPortalRole={lockedPortalRole}
        />
      </div>
    );
  }

  // Show Public Unauthenticated Join Form or Role Login Gateway if unauthenticated
  if (!session) {
    const isMobilePreview = viewportMode === 'mobile';
    const guestScrollContent = (
      <>
        {/* Compact Top Bar with Left Three-Line Settings Drawer Trigger (visible on mobile; desktop uses clean top-left floating trigger) */}
        <div
          className={`${
            isMobilePreview ? 'flex' : 'flex md:hidden'
          } sticky top-0 z-40 h-13 px-3 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 items-center justify-between gap-2 shrink-0`}
        >
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            aria-label={mobileDrawerOpen ? '關閉功能設定抽屜' : '開啟功能設定抽屜'}
            aria-expanded={mobileDrawerOpen}
            className="min-w-[44px] min-h-[44px] -ml-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 text-slate-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-slate-100 truncate">
            {showPublicJoin ? '新會員自助開通' : '企業智能雲端入口'}
          </span>
          {!lockedPortalRole ? (
            <button
              type="button"
              onClick={() => setShowBreakfastPortal(true)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/50 text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              早餐店 POS
            </button>
          ) : (
            <div className="w-10 shrink-0" aria-hidden="true" />
          )}
        </div>

        {/* Desktop Floating Top-Left Three-Line Trigger (replaces hidden top preview bar cleanly) */}
        {!isMobilePreview && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            title="開啟版面預覽、字體與系統設定"
            aria-label={mobileDrawerOpen ? '關閉功能設定抽屜' : '開啟功能設定抽屜'}
            aria-expanded={mobileDrawerOpen}
            className="hidden md:flex fixed top-3.5 left-3.5 z-40 w-10 h-10 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-100 items-center justify-center shadow-lg backdrop-blur-md transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <LineInAppBanner />
        {showPublicJoin ? (
          <PublicJoinFormView
            initialSponsorMid={publicJoinSponsorMid}
            onGoToLogin={(prefillMid) => {
              if (prefillMid) {
                setLockedIdentifier(prefillMid);
              }
              setShowPublicJoin(false);
            }}
          />
        ) : (
          <RoleLoginPortal
            onLoginSuccess={handleLoginSuccess}
            lockedRole={lockedPortalRole}
            initialIdentifier={lockedIdentifier}
            onOpenPublicJoin={
              lockedPortalRole === 'HQ_STAFF' ? undefined : () => setShowPublicJoin(true)
            }
            onOpenBreakfastSystem={
              lockedPortalRole ? undefined : () => setShowBreakfastPortal(true)
            }
            onOpenLiveMall={
              lockedPortalRole
                ? undefined
                : () => setLiveMallPortalParam({ active: true, boothId: '' })
            }
            onOpenBoardroom={
              lockedPortalRole
                ? undefined
                : () => setBoardroomPortalParam({ active: true, roomId: '' })
            }
            onOpenStageHost={
              lockedPortalRole
                ? undefined
                : (tab = 'ceremony') =>
                    setStageHostPortalParam({
                      active: true,
                      tab,
                      ktvRoomId: '',
                      isMobileRemote: false,
                    })
            }
            onOpenAiResearch={
              lockedPortalRole ? undefined : () => setShowAiResearchPortal(true)
            }
            onOpenCivicOffice={
              lockedPortalRole ? undefined : () => setShowCivicOfficePortal(true)
            }
            onOpenThemedPavilions={
              lockedPortalRole
                ? undefined
                : (pavilion = 'sports') =>
                    setThemedPavilionsPortalParam({ active: true, pavilion })
            }
            onOpenGreetingCards={
              lockedPortalRole
                ? undefined
                : (tab = 'studio') => setGreetingCardPortalParam({ active: true, tab })
            }
            onOpenFamilyErp={
              lockedPortalRole
                ? undefined
                : (tab = 'ledger') => setFamilyErpPortalParam({ active: true, tab })
            }
          />
        )}
      </>
    );

    const guestDrawerOverlay = (
      <MobileSettingsDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        session={null}
        lockedPortalRole={lockedPortalRole}
        viewportMode={viewportMode}
        isNativeFullscreen={isNativeFullscreen}
        onSelectViewportMode={handleSelectViewportMode}
        fontPrefs={fontPrefs}
        onChangeFontPrefs={handleChangeFontPrefs}
        onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
        onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
        onOpenBreakfastSystem={
          lockedPortalRole ? undefined : () => setShowBreakfastPortal(true)
        }
        onOpenHairSalonSystem={
          lockedPortalRole ? undefined : () => setShowHairSalonPortal(true)
        }
        onOpenLightBoxStudio={() => setShowLightBoxStudio(true)}
        onOpenLiveMall={
          lockedPortalRole
            ? undefined
            : () => setLiveMallPortalParam({ active: true, boothId: '' })
        }
        onOpenBoardroom={
          lockedPortalRole
            ? undefined
            : () => setBoardroomPortalParam({ active: true, roomId: '' })
        }
        onOpenStageHost={
          lockedPortalRole
            ? undefined
            : (tab = 'ceremony') =>
                setStageHostPortalParam({
                  active: true,
                  tab,
                  ktvRoomId: '',
                  isMobileRemote: false,
                })
        }
        onOpenAiResearch={
          lockedPortalRole ? undefined : () => setShowAiResearchPortal(true)
        }
        onOpenCivicOffice={
          lockedPortalRole ? undefined : () => setShowCivicOfficePortal(true)
        }
        onOpenThemedPavilions={
          lockedPortalRole
            ? undefined
            : (pavilion = 'sports') =>
                setThemedPavilionsPortalParam({ active: true, pavilion })
        }
        onOpenGreetingCards={
          lockedPortalRole
            ? undefined
            : () => setGreetingCardPortalParam({ active: true, tab: 'studio' })
        }
        onOpenFamilyErp={
          lockedPortalRole
            ? undefined
            : () => setFamilyErpPortalParam({ active: true, tab: 'ledger' })
        }
      />
    );

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <ViewportToolbar
          mode={viewportMode}
          isNativeFullscreen={isNativeFullscreen}
          onSelectMode={handleSelectViewportMode}
          fontPrefs={fontPrefs}
          onChangeFontPrefs={handleChangeFontPrefs}
          onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
          onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
          onOpenBreakfastSystem={
            lockedPortalRole ? undefined : () => setShowBreakfastPortal(true)
          }
        />
        {isMobilePreview ? (
          <MobileDeviceShell
            preset={mobilePreset}
            onChangePreset={setMobilePreset}
            onExitMobileMode={() => handleSelectViewportMode('desktop')}
            scrollContent={guestScrollContent}
            overlayContent={guestDrawerOverlay}
          />
        ) : (
          <div className="flex-1 bg-slate-950 w-full max-w-full overflow-x-clip">
            <div data-viewport={viewportMode} className={getViewportWrapperClass()}>
              {guestScrollContent}
              {guestDrawerOverlay}
            </div>
          </div>
        )}
        <PublicShareDeployModal
          isOpen={shareDeployModal.open}
          initialTab={shareDeployModal.tab}
          onClose={() => setShareDeployModal((prev) => ({ ...prev, open: false }))}
          sessionRole={null}
          sessionUserId={null}
          lockedPortalRole={lockedPortalRole}
        />
      </div>
    );
  }

  const navItems = NAV_BY_ROLE[session.role];

  // Helper: HQ Staff compact sub-navigation strip for grouped menus (desktop/tablet only; mobile uses left drawer)
  const renderHqSubNav = () => {
    if (session.role !== 'HQ_STAFF' || viewportMode === 'mobile') return null;

    if (
      ['registration', 'booking_system', 'software_order', 'member_portal', 'member_nodes'].includes(
        currentTab
      )
    ) {
      const subTabs = [
        { id: 'registration', label: '1+1 雙發註冊' },
        { id: 'software_order', label: 'AI 雙軌軟體訂購系統' },
        { id: 'booking_system', label: '第 3 種 AI 個人預約管理' },
        { id: 'member_portal', label: '會員個人戰情室' },
        { id: 'member_nodes', label: '全網結點查詢' },
      ];
      return (
        <div className="mb-6 hidden md:flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit text-xs">
          {subTabs.map((st) => (
            <button
              key={st.id}
              onClick={() => setCurrentTab(st.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                currentTab === st.id
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      );
    }

    if (['tree_explorer', 'binary_tree', 'monoline'].includes(currentTab)) {
      const activeTree = currentTab === 'monoline' ? 'monoline' : 'tree_explorer';
      return (
        <div className="mb-6 hidden md:flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit text-xs">
          <button
            onClick={() => setCurrentTab('tree_explorer')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTree === 'tree_explorer'
                ? 'bg-indigo-600 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            BFS 雙軌二元樹
          </button>
          <button
            onClick={() => setCurrentTab('monoline')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTree === 'monoline'
                ? 'bg-teal-600 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            單軌公排隊列
          </button>
        </div>
      );
    }

    if (['settlement', 'store_portal', 'center_portal'].includes(currentTab)) {
      const subTabs = [
        { id: 'settlement', label: '100% 閉環清算試算' },
        { id: 'store_portal', label: '營業店管理與 6 代輔導' },
        { id: 'center_portal', label: '教育中心管理與 6 代培訓' },
      ];
      return (
        <div className="mb-6 hidden md:flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit text-xs">
          {subTabs.map((st) => (
            <button
              key={st.id}
              onClick={() => setCurrentTab(st.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                currentTab === st.id
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBoardroomPortalParam({ active: true, roomId: '' })}
            className="px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/45"
          >
            開啟企業高管 AI 會議室 (月租專業版)
          </button>
          <button
            type="button"
            onClick={() => setShowBreakfastPortal(true)}
            className="px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap bg-amber-600/20 hover:bg-amber-600/35 text-amber-300 border border-amber-500/40"
          >
            開啟早餐店 POS 系統 (獨立模組專業版)
          </button>
        </div>
      );
    }

    if (['hq_db_admin', 'crm_events', 'gas_api'].includes(currentTab)) {
      const subTabs = [
        { id: 'hq_db_admin', label: '總部資料庫維護 (最高權限)' },
        { id: 'crm_events', label: '通訊錄與活動 (CM/CT/EM/ET)' },
        { id: 'gas_api', label: 'GAS 後端 / MySQL 擴容 & API' },
      ];
      return (
        <div className="mb-6 hidden md:flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg w-fit text-xs">
          {subTabs.map((st) => (
            <button
              key={st.id}
              onClick={() => setCurrentTab(st.id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                currentTab === st.id
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      );
    }

    return null;
  };

  const getActiveHqSubNavItems = (): Array<{ id: string; label: string }> => {
    if (session.role !== 'HQ_STAFF') return [];
    if (
      ['registration', 'booking_system', 'software_order', 'member_portal', 'member_nodes'].includes(
        currentTab
      )
    ) {
      return [
        { id: 'registration', label: '1+1 雙發註冊' },
        { id: 'software_order', label: 'AI 雙軌軟體訂購系統' },
        { id: 'booking_system', label: '第 3 種 AI 個人預約管理' },
        { id: 'member_portal', label: '會員個人戰情室' },
        { id: 'member_nodes', label: '全網結點查詢' },
      ];
    }
    if (['tree_explorer', 'binary_tree', 'monoline'].includes(currentTab)) {
      return [
        { id: 'tree_explorer', label: 'BFS 雙軌二元樹' },
        { id: 'monoline', label: '單軌公排隊列' },
      ];
    }
    if (['settlement', 'store_portal', 'center_portal'].includes(currentTab)) {
      return [
        { id: 'settlement', label: '100% 閉環清算試算' },
        { id: 'store_portal', label: '營業店管理與 6 代輔導' },
        { id: 'center_portal', label: '教育中心管理與 6 代培訓' },
      ];
    }
    if (['hq_db_admin', 'crm_events', 'gas_api'].includes(currentTab)) {
      return [
        { id: 'hq_db_admin', label: '總部資料庫維護 (最高權限)' },
        { id: 'crm_events', label: '通訊錄與活動 (CM/CT/EM/ET)' },
        { id: 'gas_api', label: 'GAS 後端 / MySQL 擴容 & API' },
      ];
    }
    return [];
  };

  const activeHqSubNavItems = getActiveHqSubNavItems();
  const isFullBleed = viewportMode === 'fullscreen';
  const isMobileMode = viewportMode === 'mobile';

  const isMemberRole = session.role === 'MEMBER';
  const activeMemberTheme =
    BREAKFAST_POS_THEMES.find((t) => t.id === memberBgTheme) || BREAKFAST_POS_THEMES[0];

  const isMemberFiveStarUnified = isMemberRole && currentTab === 'member_fivestar';

  const memberUnifiedTopBarProps = {
    session,
    currentTab,
    onSelectTab: setCurrentTab,
    onOpenSettingsDrawer: () => setMobileDrawerOpen(true),
    onOpenWorkspaceDrawer: () => {
      if (currentTab !== 'member_fivestar') {
        setCurrentTab('member_fivestar');
      }
      setMemberWorkspaceDrawerTick((n) => n + 1);
    },
    onOpenBreakfastSystem: () => setShowBreakfastPortal(true),
    onOpenHairSalonSystem: () => setShowHairSalonPortal(true),
    onOpenLightBoxStudio: () => setShowLightBoxStudio(true),
    onLogout: handleLogout,
    activeThemeId: memberBgTheme,
    onSelectTheme: handleSelectMemberBgTheme,
    crudModeActive: memberCrudModeActive,
    onRequestToggleCrud: () => {
      if (currentTab !== 'member_fivestar') {
        setCurrentTab('member_fivestar');
      }
      setMemberCrudToggleTick((n) => n + 1);
    },
  };

  const authScrollContent = (
    <>
      <LineInAppBanner />
      {isMemberFiveStarUnified ? (
        <MemberFiveStarWorkspace
          memberMid={session.userId}
          initialOrgNodeId={focusMemberOrgNodeId}
          portalThemeId={memberBgTheme}
          onChangePortalTheme={handleSelectMemberBgTheme}
          externalCrudToggleTick={memberCrudToggleTick}
          externalDrawerOpenTick={memberWorkspaceDrawerTick}
          onCrudModeChange={setMemberCrudModeActive}
          onNodesChanged={refreshStats}
          onNavigateToPortal={() => setCurrentTab('member_portal')}
          onNavigateToBooking={() => setCurrentTab('booking_system')}
          onOpenBreakfastSystem={() => setShowBreakfastPortal(true)}
          onOpenHairSalonSystem={() => setShowHairSalonPortal(true)}
          onOpenLightBoxStudio={() => setShowLightBoxStudio(true)}
          onOpenBoardroom={() => setBoardroomPortalParam({ active: true, roomId: '' })}
          onOpenStageHost={(tab = 'ceremony') =>
            setStageHostPortalParam({
              active: true,
              tab,
              ktvRoomId: '',
              isMobileRemote: false,
            })
          }
          onOpenAiResearch={() => setShowAiResearchPortal(true)}
          onOpenCivicOffice={() => setShowCivicOfficePortal(true)}
          onOpenThemedPavilions={(pavilion = 'sports') =>
            setThemedPavilionsPortalParam({ active: true, pavilion })
          }
          onOpenGreetingCards={() => setGreetingCardPortalParam({ active: true, tab: 'studio' })}
          onOpenFamilyErp={(tab = 'ledger') => setFamilyErpPortalParam({ active: true, tab })}
          onNavigateToRegisterWithClient={(client) => {
            setPrefillRegClient(client);
            setCurrentTab('registration');
          }}
          unifiedTopBar={memberUnifiedTopBarProps}
          fullWidth={isFullBleed}
        />
      ) : (
        <>
          {isMemberRole ? (
            <MemberMinimalTopBar {...memberUnifiedTopBarProps} />
          ) : (
            <Header
              session={session}
              navItems={navItems}
              currentTab={currentTab}
              onSelectTab={setCurrentTab}
              onLogout={handleLogout}
              fullWidth={isFullBleed}
              lockedPortalRole={lockedPortalRole}
              onOpenMobileDrawer={() => setMobileDrawerOpen((v) => !v)}
              mobileDrawerOpen={mobileDrawerOpen}
              isMobileMode={isMobileMode}
            />
          )}

          <main
            className={`ais-app-main flex-1 ${
              isFullBleed ? 'max-w-none' : 'max-w-7xl'
            } w-full mx-auto ${
              isMemberRole
                ? 'px-2.5 sm:px-5 lg:px-6 pt-3 pb-10'
                : 'px-4 sm:px-6 lg:px-8 py-8'
            }`}
          >
        {/* ================= ROLE 1: HQ STAFF PORTAL (FULL ADMIN ACCESS · LAZY LOADED) ================= */}
        {session.role === 'HQ_STAFF' && (
          <Suspense
            fallback={
              <div className="py-12 text-center text-xs text-slate-400">
                正在安全解密載入總部管控模組...
              </div>
            }
          >
            {renderHqSubNav()}

            {currentTab === 'overview' && (
              <div className="space-y-6">
                {/* Independent Pro Modules Hub (Executive AI Boardroom + Breakfast POS Pro) */}
                <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">獨立模組專業版中心</h2>
                      <p className="text-xs text-slate-400">
                        共用本系統三引擎 SFU、ERP 代辦寫入與總部月租收費管理，一鍵切換啟動
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-indigo-500/45 bg-slate-950/90 p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-indigo-200">
                          <Video className="w-4 h-4 text-indigo-400 shrink-0" />
                          <span className="truncate">企業高管 AI 會議室（月租專業版）</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          多人簡報、分組討論、即時逐字稿、Gemini AI 紀要直寫 ERP TODO_T 與全公司月租收費
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBoardroomPortalParam({ active: true, roomId: '' })}
                        className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                      >
                        開啟會議室
                      </button>
                    </div>

                    <div className="rounded-lg border border-amber-500/45 bg-slate-950/90 p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                          <UtensilsCrossed className="w-4 h-4 text-amber-400 shrink-0" />
                          <span className="truncate">早餐店 POS 智慧點餐（獨立模組專業版）</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          掃碼點餐、KDS 廚房出餐、收銀結帳、原料進銷存、500 元月租閉環與獨立樣本匯出
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBreakfastPortal(true)}
                        className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                      >
                        開啟早餐 POS
                      </button>
                    </div>
                  </div>
                </section>

                <OverviewView
                  stats={stats}
                  onNavigate={setCurrentTab}
                  onOpenRegister={() => setCurrentTab('registration')}
                />
              </div>
            )}

            {currentTab === 'member_portal' && (
              <MemberPortalView
                initialMid={memberPortalMid}
                scopedMode={false}
                onNavigateToTree={navigateToTreeWithNode}
                onNavigateToMonoline={() => setCurrentTab('monoline')}
                onNavigateToRegisterWithSponsor={(sponsorMid) => {
                  setPrefillRegClient({ name: '', phone: '', sponsorMid });
                  setCurrentTab('registration');
                }}
                onNavigateToStorePortal={(storeId) => {
                  setStorePortalId(storeId);
                  setCurrentTab('store_portal');
                }}
                onNavigateToCenterPortal={(centerId) => {
                  setCenterPortalId(centerId);
                  setCurrentTab('center_portal');
                }}
                onNavigateToSettlement={navigateToSettlementWithNode}
                onNavigateToCrmEvents={() => setCurrentTab('crm_events')}
                onNavigateToBooking={() => setCurrentTab('booking_system')}
              />
            )}

            {currentTab === 'booking_system' && (
              <BookingSystemView
                ownerMid={memberPortalMid}
                isHqAdminView={true}
                onNavigateToRegisterWithClient={(client) => {
                  setPrefillRegClient(client);
                  setCurrentTab('registration');
                }}
                onRenewalCompleted={refreshStats}
              />
            )}

            {currentTab === 'software_order' && (
              <SoftwareOrderSystemView
                memberMid={memberPortalMid}
                isHqAdminView={true}
                theme="dark"
                onOpenModule={(key) => {
                  if (key === 'BOOKING') setCurrentTab('booking_system');
                  else setCurrentTab('member_portal');
                }}
                onInspectBinaryNode={navigateToTreeWithNode}
                onOrderCompleted={refreshStats}
                onOpenBreakfastSystem={() => setShowBreakfastPortal(true)}
              />
            )}

            {currentTab === 'registration' && (
              <RegistrationSimulator
                prefillClient={prefillRegClient}
                scopedMemberMode={false}
                onNodeCreated={refreshStats}
                onNavigateToTree={navigateToTreeWithNode}
                onNavigateToMonoline={() => setCurrentTab('monoline')}
                onNavigateToMemberNodes={navigateToMemberNodes}
                onNavigateToCrmEvents={() => setCurrentTab('crm_events')}
                onNavigateToMemberPortal={navigateToMemberPortal}
              />
            )}

            {currentTab === 'crm_events' && (
              <CrmEventsView
                onNavigateToMemberNodes={navigateToMemberNodes}
                onNavigateToRegister={() => setCurrentTab('registration')}
              />
            )}

            {(currentTab === 'tree_explorer' || currentTab === 'binary_tree') && (
              <DualTreeVisualizer
                initialFocusId={focusTreeId}
                onSelectForSettlement={navigateToSettlementWithNode}
                onNavigateToMemberNodes={navigateToMemberNodes}
                onNavigateToMemberPortal={navigateToMemberPortal}
              />
            )}

            {currentTab === 'monoline' && (
              <MonolineQueueView
                onSelectNode={navigateToSettlementWithNode}
                onNavigateToTree={() => setCurrentTab('tree_explorer')}
              />
            )}

            {currentTab === 'member_nodes' && (
              <MemberNodesView
                initialQuery={memberNodesSearchMid}
                scopedMode={false}
                onNavigateToTree={navigateToTreeWithNode}
                onSelectForSettlement={navigateToSettlementWithNode}
                onNavigateToMemberPortal={navigateToMemberPortal}
              />
            )}

            {currentTab === 'store_portal' && (
              <StorePortalView
                initialStoreId={storePortalId}
                scopedMode={false}
                onNavigateToMemberNodes={navigateToMemberNodes}
                onNavigateToMemberPortal={navigateToMemberPortal}
              />
            )}

            {currentTab === 'center_portal' && (
              <CenterPortalView
                initialCenterId={centerPortalId}
                scopedMode={false}
                onNavigateToMemberNodes={navigateToMemberNodes}
                onNavigateToMemberPortal={navigateToMemberPortal}
              />
            )}

            {currentTab === 'settlement' && (
              <SettlementCalculator
                initialNodeId={settlementTargetNodeId}
                onSettlementExecuted={refreshStats}
              />
            )}

            {currentTab === 'gas_api' && <GasCodeAndApiView />}

            {currentTab === 'hq_db_admin' && (
              <HqDatabaseAdminView
                onDatabaseChanged={refreshStats}
                onNavigateToGasCode={() => setCurrentTab('gas_api')}
              />
            )}
          </Suspense>
        )}

        {/* ================= ROLE 2: GENERAL MEMBER PORTAL (STRICTLY SCOPED TO SELF) ================= */}
        {session.role === 'MEMBER' && (
          <>
            {currentTab === 'member_fivestar' && (
              <MemberFiveStarWorkspace
                memberMid={session.userId}
                initialOrgNodeId={focusMemberOrgNodeId}
                portalThemeId={memberBgTheme}
                onChangePortalTheme={handleSelectMemberBgTheme}
                externalCrudToggleTick={memberCrudToggleTick}
                externalDrawerOpenTick={memberWorkspaceDrawerTick}
                onCrudModeChange={setMemberCrudModeActive}
                onNodesChanged={refreshStats}
                onNavigateToPortal={() => setCurrentTab('member_portal')}
                onNavigateToBooking={() => setCurrentTab('booking_system')}
                onOpenBreakfastSystem={() => setShowBreakfastPortal(true)}
                onOpenHairSalonSystem={() => setShowHairSalonPortal(true)}
                onOpenLightBoxStudio={() => setShowLightBoxStudio(true)}
                onOpenBoardroom={() => setBoardroomPortalParam({ active: true, roomId: '' })}
                onOpenStageHost={(tab = 'ceremony') =>
                  setStageHostPortalParam({
                    active: true,
                    tab,
                    ktvRoomId: '',
                    isMobileRemote: false,
                  })
                }
                onOpenAiResearch={() => setShowAiResearchPortal(true)}
                onOpenCivicOffice={() => setShowCivicOfficePortal(true)}
                onOpenThemedPavilions={(pavilion = 'sports') =>
                  setThemedPavilionsPortalParam({ active: true, pavilion })
                }
                onOpenGreetingCards={() =>
                  setGreetingCardPortalParam({ active: true, tab: 'studio' })
                }
                onOpenFamilyErp={(tab = 'ledger') =>
                  setFamilyErpPortalParam({ active: true, tab })
                }
                onNavigateToRegisterWithClient={(client) => {
                  setPrefillRegClient(client);
                  setCurrentTab('registration');
                }}
              />
            )}

            {currentTab === 'software_order' && (
              <SoftwareOrderSystemView
                memberMid={session.userId}
                isHqAdminView={false}
                theme="dark"
                onOpenModule={(key) =>
                  setCurrentTab(key === 'BOOKING' ? 'booking_system' : 'member_fivestar')
                }
                onInspectBinaryNode={(nodeId) => {
                  setFocusMemberOrgNodeId(nodeId);
                  setCurrentTab('member_fivestar');
                }}
                onOrderCompleted={refreshStats}
                onOpenBreakfastSystem={() => setShowBreakfastPortal(true)}
              />
            )}

            {currentTab === 'member_portal' && (
              <MemberPortalView
                initialMid={session.userId}
                scopedMode={true}
                onNavigateToRegisterWithSponsor={(sponsorMid) => {
                  setPrefillRegClient({ name: '', phone: '', sponsorMid });
                  setCurrentTab('registration');
                }}
                onNavigateToBooking={() => setCurrentTab('booking_system')}
              />
            )}

            {currentTab === 'booking_system' && (
              <BookingSystemView
                ownerMid={session.userId}
                isHqAdminView={false}
                onNavigateToRegisterWithClient={(client) => {
                  setPrefillRegClient(client);
                  setCurrentTab('registration');
                }}
                onRenewalCompleted={refreshStats}
              />
            )}

            {currentTab === 'member_nodes' && (
              <MemberNodesView
                initialQuery={session.userId}
                scopedMode={true}
                onNavigateToTree={() => {}}
                onSelectForSettlement={() => {}}
              />
            )}

            {currentTab === 'registration' && (
              <RegistrationSimulator
                prefillClient={prefillRegClient}
                lockedSponsorMid={session.userId}
                scopedMemberMode={true}
                onNodeCreated={refreshStats}
                onNavigateToTree={() => {}}
                onNavigateToMonoline={() => {}}
              />
            )}
          </>
        )}

        {/* ================= ROLE 3: BUSINESS STORE PORTAL (STRICTLY SCOPED TO OWN STORE) ================= */}
        {session.role === 'STORE' && (
          <StorePortalView
            initialStoreId={session.userId}
            scopedMode={true}
          />
        )}

        {/* ================= ROLE 4: EDUCATION CENTER PORTAL (STRICTLY SCOPED TO OWN CENTER + EVENTS) ================= */}
        {session.role === 'CENTER' && (
          <>
            {currentTab === 'center_portal' && (
              <CenterPortalView
                initialCenterId={session.userId}
                scopedMode={true}
              />
            )}

            {currentTab === 'center_events' && (
              <CrmEventsView
                eventsOnlyMode={true}
                scopedTitle={`${session.displayName} · 中心活動行事曆與花絮`}
              />
            )}
          </>
        )}
      </main>
        </>
      )}

      {/* Scoped Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-900/50 py-6 pb-16 sm:pb-6 text-xs text-slate-400">
        <div
          className={`${
            isFullBleed ? 'max-w-none' : 'max-w-7xl'
          } mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4`}
        >
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-center sm:text-left">
            <span className="font-semibold text-slate-300">
              {session.role === 'HQ_STAFF'
                ? '產銷合一物流直銷單軌轉雙軌 SaaS ERP 系統'
                : '企業智能雲端營運平台'}
            </span>
            <span aria-hidden="true">·</span>
            <span>角色權限嚴格隔離視角 ({session.displayName})</span>
          </div>
          <div className="font-mono text-slate-500 text-center sm:text-right">
            {session.role === 'HQ_STAFF'
              ? '定海神針: C-25000001 · 公司自營63席: A-00001~A-00063 · 對外開放: A-00064起'
              : '3 大 AI 智能雲端工具 · 伺服器加密授權保護'}
          </div>
        </div>
      </footer>
    </>
  );

  const authOverlayContent = (
    <>
      <MobileSettingsDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        session={session}
        lockedPortalRole={lockedPortalRole}
        navItems={navItems}
        subNavItems={activeHqSubNavItems}
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onLogout={handleLogout}
        viewportMode={viewportMode}
        isNativeFullscreen={isNativeFullscreen}
        onSelectViewportMode={handleSelectViewportMode}
        fontPrefs={fontPrefs}
        onChangeFontPrefs={handleChangeFontPrefs}
        onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
        onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
        onOpenBreakfastSystem={
          lockedPortalRole === 'STORE' || lockedPortalRole === 'CENTER'
            ? undefined
            : () => setShowBreakfastPortal(true)
        }
        onOpenHairSalonSystem={
          lockedPortalRole === 'STORE' || lockedPortalRole === 'CENTER'
            ? undefined
            : () => setShowHairSalonPortal(true)
        }
        onOpenLightBoxStudio={() => setShowLightBoxStudio(true)}
        onOpenLiveMall={() => setLiveMallPortalParam({ active: true, boothId: '' })}
        onOpenBoardroom={() => setBoardroomPortalParam({ active: true, roomId: '' })}
        onOpenStageHost={(tab = 'ceremony') =>
          setStageHostPortalParam({
            active: true,
            tab,
            ktvRoomId: '',
            isMobileRemote: false,
          })
        }
        onOpenAiResearch={() => setShowAiResearchPortal(true)}
        onOpenCivicOffice={() => setShowCivicOfficePortal(true)}
        onOpenThemedPavilions={(pavilion = 'sports') =>
          setThemedPavilionsPortalParam({ active: true, pavilion })
        }
        onOpenGreetingCards={() => setGreetingCardPortalParam({ active: true, tab: 'studio' })}
        onOpenFamilyErp={() => setFamilyErpPortalParam({ active: true, tab: 'ledger' })}
      />

      {/* HQ-Only Floating Bottom Quick Toolbar & Global Lookup Modal */}
      {session.role === 'HQ_STAFF' && (
        <>
          <aside aria-label="總部工具列" className="fixed bottom-4 right-4 z-30 flex flex-wrap justify-end items-center gap-2">
            <button
              onClick={() => setFamilyErpPortalParam({ active: true, tab: 'ledger' })}
              className="px-3.5 py-2 bg-[#0D2B24]/95 hover:bg-[#113A31] border border-emerald-400/75 text-emerald-50 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-300" />
              <span>家庭收支進銷存</span>
            </button>
            <button
              onClick={() => setGreetingCardPortalParam({ active: true, tab: 'studio' })}
              className="px-3.5 py-2 bg-[#251E12]/95 hover:bg-[#332917] border border-[#E5B85B]/75 text-[#FAF3E0] text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <HeartHandshake className="w-3.5 h-3.5 text-[#E5B85B]" />
              <span>親友節慶圖卡</span>
            </button>

            <button
              onClick={() => setThemedPavilionsPortalParam({ active: true, pavilion: 'sports' })}
              className="px-3.5 py-2 bg-amber-950/95 hover:bg-amber-900 border border-amber-500/75 text-amber-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>特色主題直播館</span>
            </button>

            <button
              onClick={() => setShowCivicOfficePortal(true)}
              className="px-3.5 py-2 bg-emerald-950/95 hover:bg-emerald-900 border border-emerald-500/75 text-emerald-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Landmark className="w-3.5 h-3.5 text-emerald-400" />
              <span>立委議員里長系統</span>
            </button>

            <button
              onClick={() => setShowAiResearchPortal(true)}
              className="px-3.5 py-2 bg-sky-950/95 hover:bg-sky-900 border border-sky-500/75 text-sky-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>AI 專題文件搜尋</span>
            </button>

            <button
              onClick={() =>
                setStageHostPortalParam({
                  active: true,
                  tab: 'ceremony',
                  ktvRoomId: '',
                  isMobileRemote: false,
                })
              }
              className="px-3.5 py-2 bg-rose-950/95 hover:bg-rose-900 border border-rose-500/75 text-rose-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-rose-400" />
              <span>主持・晚會・KTV</span>
            </button>

            <button
              onClick={() => setBoardroomPortalParam({ active: true, roomId: '' })}
              className="px-3.5 py-2 bg-indigo-950/95 hover:bg-indigo-900 border border-indigo-500/75 text-indigo-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Video className="w-3.5 h-3.5 text-indigo-400" />
              <span>高管 AI 會議室</span>
            </button>

            <button
              onClick={() => setShowBreakfastPortal(true)}
              className="px-3.5 py-2 bg-amber-950/95 hover:bg-amber-900 border border-amber-500/70 text-amber-100 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-amber-400" />
              <span>早餐 POS 專業版</span>
            </button>

            <button
              onClick={() => setLiveMallPortalParam({ active: true, boothId: '' })}
              className="px-3.5 py-2 bg-[#1B1915]/95 hover:bg-[#26221B] border border-[#D4A553]/75 text-[#F4F1EA] text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Store className="w-3.5 h-3.5 text-[#D4A553]" />
              <span>直播百貨</span>
            </button>

            <button
              onClick={() => setShowLightBoxStudio(true)}
              className="px-3.5 py-2 bg-[#15181F]/95 hover:bg-[#1E232D] border border-[#E5A93B]/70 text-[#F3F4F6] text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-[#E5A93B]" />
              <span>光匣拍攝</span>
            </button>

            <button
              onClick={() => setIsLookupModalOpen(true)}
              className="px-3.5 py-2 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold rounded-lg shadow-lg flex items-center gap-2 backdrop-blur-md cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-indigo-400" />
              <span>全網速查 (A-碼 / C-碼)</span>
            </button>

            <button
              onClick={handleResetSystem}
              title="重設回初始開局狀態"
              className="p-2 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-400 hover:text-rose-400 rounded-lg shadow-lg backdrop-blur-md cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </aside>

          <Suspense fallback={null}>
            <MemberLookupModal
              isOpen={isLookupModalOpen}
              onClose={() => setIsLookupModalOpen(false)}
              onSelectForSettlement={navigateToSettlementWithNode}
              onNavigateToTree={navigateToTreeWithNode}
              onNavigateToMemberNodes={navigateToMemberNodes}
              onNavigateToMemberPortal={navigateToMemberPortal}
            />
          </Suspense>
        </>
      )}
    </>
  );

  return (
    <div
      data-pos-theme={isMemberRole ? memberBgTheme : undefined}
      data-pos-mode={isMemberRole ? (activeMemberTheme.isLight ? 'light' : 'dark') : undefined}
      className={`${
        isMemberRole ? 'member-theme-root ' : ''
      }min-h-screen bg-slate-950 text-slate-100 flex flex-col`}
    >
      {!isMemberRole && (
        <ViewportToolbar
          mode={viewportMode}
          isNativeFullscreen={isNativeFullscreen}
          onSelectMode={handleSelectViewportMode}
          fontPrefs={fontPrefs}
          onChangeFontPrefs={handleChangeFontPrefs}
          onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
          onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
          onOpenBreakfastSystem={
            lockedPortalRole === 'STORE' || lockedPortalRole === 'CENTER'
              ? undefined
              : () => setShowBreakfastPortal(true)
          }
        />
      )}

      {isMobileMode ? (
        <MobileDeviceShell
          preset={mobilePreset}
          onChangePreset={setMobilePreset}
          onExitMobileMode={() => handleSelectViewportMode('desktop')}
          scrollContent={authScrollContent}
          overlayContent={authOverlayContent}
        />
      ) : (
        <div className="flex-1 bg-slate-950 w-full max-w-full overflow-x-clip flex flex-col">
          <div data-viewport={viewportMode} className={getViewportWrapperClass()}>
            {authScrollContent}
            {authOverlayContent}
          </div>
        </div>
      )}

      <PublicShareDeployModal
        isOpen={shareDeployModal.open}
        initialTab={shareDeployModal.tab}
        onClose={() => setShareDeployModal((prev) => ({ ...prev, open: false }))}
        sessionRole={session.role}
        sessionUserId={session.userId}
        lockedPortalRole={lockedPortalRole}
        onNavigateHqGas={
          session.role === 'HQ_STAFF' ? () => setCurrentTab('gas_api') : undefined
        }
        onHydrated={refreshStats}
      />
    </div>
  );
  };

  return (
    <>
      {renderActivePage()}

      <GlobalAiFloatingCardLauncher
        enabled={!isSplashActive && !isMemberFiveStarMounted}
        session={session}
        isOnFamilyErp={familyErpPortalParam.active}
        onOpenSettingsDrawer={() => setMobileDrawerOpen(true)}
        onJumpToWorkspaceSys={(sysKey) => {
          closeAllStandalonePortals();
          try {
            window.sessionStorage.setItem('erp_fivestar_pending_sys_v1', sysKey);
            window.sessionStorage.setItem('erp_fivestar_skip_initial_floating_v1', '1');
          } catch {
            // ignore storage errors
          }
          setCurrentTab('member_fivestar');
          window.setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('erp-fivestar-focus-sys', {
                detail: { sysKey },
              })
            );
          }, 0);
        }}
        onOpenBookingSystem={() => {
          closeAllStandalonePortals();
          setCurrentTab('booking_system');
        }}
        onOpenFamilyErp={() => {
          closeAllStandalonePortals();
          setFamilyErpPortalParam({ active: true, tab: 'ledger' });
        }}
        onOpenBreakfastSystem={() => {
          closeAllStandalonePortals();
          setShowBreakfastPortal(true);
        }}
        onOpenHairSalonSystem={() => {
          closeAllStandalonePortals();
          setShowHairSalonPortal(true);
        }}
        onOpenBoardroom={() => {
          closeAllStandalonePortals();
          setBoardroomPortalParam({ active: true, roomId: '' });
        }}
        onOpenGreetingCards={() => {
          closeAllStandalonePortals();
          setGreetingCardPortalParam({ active: true, tab: 'studio' });
        }}
        onOpenLightBoxStudio={() => {
          closeAllStandalonePortals();
          setShowLightBoxStudio(true);
        }}
        onOpenThemedPavilions={() => {
          closeAllStandalonePortals();
          setThemedPavilionsPortalParam({ active: true, pavilion: 'sports' });
        }}
        onOpenCivicOffice={() => {
          closeAllStandalonePortals();
          setShowCivicOfficePortal(true);
        }}
        onOpenAiResearch={() => {
          closeAllStandalonePortals();
          setShowAiResearchPortal(true);
        }}
        onOpenStageHost={() => {
          closeAllStandalonePortals();
          setStageHostPortalParam({
            active: true,
            tab: 'ceremony',
            ktvRoomId: '',
            isMobileRemote: false,
          });
        }}
        onOpenSoftwareOrder={() => {
          closeAllStandalonePortals();
          setCurrentTab('software_order');
        }}
        onOpenFamily13CatCard={() => {
          window.dispatchEvent(new CustomEvent('ais-open-family-13cat-card'));
        }}
        onRefreshStats={refreshStats}
      />

      {!isSplashActive && !hasOwnSettingsDrawer && (
        <>
          <MobileSettingsDrawer
            isOpen={mobileDrawerOpen}
            onClose={() => setMobileDrawerOpen(false)}
            session={session}
            lockedPortalRole={lockedPortalRole}
            navItems={session ? NAV_BY_ROLE[session.role] : []}
            currentTab={currentTab}
            onSelectTab={(tabId) => {
              closeAllStandalonePortals();
              setCurrentTab(tabId);
            }}
            onLogout={() => {
              closeAllStandalonePortals();
              handleLogout();
            }}
            viewportMode={viewportMode}
            isNativeFullscreen={isNativeFullscreen}
            onSelectViewportMode={handleSelectViewportMode}
            fontPrefs={fontPrefs}
            onChangeFontPrefs={handleChangeFontPrefs}
            onOpenShareModal={() => setShareDeployModal({ open: true, tab: 'share' })}
            onOpenDeployModal={() => setShareDeployModal({ open: true, tab: 'deploy' })}
            onOpenBreakfastSystem={() => {
              closeAllStandalonePortals();
              setShowBreakfastPortal(true);
            }}
            onOpenHairSalonSystem={() => {
              closeAllStandalonePortals();
              setShowHairSalonPortal(true);
            }}
            onOpenLightBoxStudio={() => {
              closeAllStandalonePortals();
              setShowLightBoxStudio(true);
            }}
            onOpenLiveMall={() => {
              closeAllStandalonePortals();
              setLiveMallPortalParam({ active: true, boothId: '' });
            }}
            onOpenBoardroom={() => {
              closeAllStandalonePortals();
              setBoardroomPortalParam({ active: true, roomId: '' });
            }}
            onOpenStageHost={(tab = 'ceremony') => {
              closeAllStandalonePortals();
              setStageHostPortalParam({
                active: true,
                tab,
                ktvRoomId: '',
                isMobileRemote: false,
              });
            }}
            onOpenAiResearch={() => {
              closeAllStandalonePortals();
              setShowAiResearchPortal(true);
            }}
            onOpenCivicOffice={() => {
              closeAllStandalonePortals();
              setShowCivicOfficePortal(true);
            }}
            onOpenThemedPavilions={(pavilion = 'sports') => {
              closeAllStandalonePortals();
              setThemedPavilionsPortalParam({ active: true, pavilion });
            }}
            onOpenGreetingCards={() => {
              closeAllStandalonePortals();
              setGreetingCardPortalParam({ active: true, tab: 'studio' });
            }}
            onOpenFamilyErp={() => {
              closeAllStandalonePortals();
              setFamilyErpPortalParam({ active: true, tab: 'ledger' });
            }}
          />
          <PublicShareDeployModal
            isOpen={shareDeployModal.open}
            initialTab={shareDeployModal.tab}
            onClose={() => setShareDeployModal((prev) => ({ ...prev, open: false }))}
            sessionRole={session?.role}
            sessionUserId={session?.userId}
            lockedPortalRole={lockedPortalRole}
            onHydrated={refreshStats}
          />
        </>
      )}
    </>
  );
}
