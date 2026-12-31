/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  X,
  ChevronDown,
  ChevronUp,
  Palette,
  SlidersHorizontal,
  Lock,
  Save,
  LogOut,
  UtensilsCrossed,
  Scissors,
  LayoutGrid,
  ShoppingBag,
  Activity,
  CalendarClock,
  Network,
  UserPlus,
  Check,
  Monitor,
  Layers,
  Compass,
  Wrench,
  UserCheck,
  Search,
  Plus,
  Share2,
  Camera,
} from 'lucide-react';
import type { AuthSession } from '../types/erp';
import {
  BREAKFAST_POS_THEMES,
  type BreakfastPosThemeId,
} from '../services/breakfastPosEngine';
import { resolveAiModuleCoverImage } from './MemberAiMenuCardGrid';
import { FloatingAiProductCardsPanel } from './FloatingAiProductCardsPanel';
import type { FloatingAiProductCardData } from '../services/floatingAiCardStore';
import {
  loadRestorableBootLayout,
  patchLastLayoutSnapshot,
} from '../services/lastLayoutPersistence';

export interface MemberMinimalTabItem {
  id: string;
  shortLabel: string;
  fullLabel: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MEMBER_TABS: MemberMinimalTabItem[] = [
  {
    id: 'member_fivestar',
    shortLabel: '全能五星',
    fullLabel: '全能五星會員系統',
    desc: '私人 / 專業 AI 模組與雲端同步工作區',
    icon: LayoutGrid,
  },
  {
    id: 'software_order',
    shortLabel: '軟體訂購',
    fullLabel: 'AI 軟體訂購系統',
    desc: '30 天免費體驗、訂閱開通與方案管理',
    icon: ShoppingBag,
  },
  {
    id: 'member_portal',
    shortLabel: '戰情室',
    fullLabel: '個人戰情室',
    desc: '名下節點統計、結算與營運儀表板',
    icon: Activity,
  },
  {
    id: 'booking_system',
    shortLabel: '個人預約',
    fullLabel: 'AI 個人預約系統',
    desc: '時段排程管理與客戶自助預約連結',
    icon: CalendarClock,
  },
  {
    id: 'member_nodes',
    shortLabel: '組織節點',
    fullLabel: '我的組織與節點',
    desc: '1+1 雙軌節點查詢與組織結構瀏覽',
    icon: Network,
  },
  {
    id: 'registration',
    shortLabel: '推薦開通',
    fullLabel: '推薦夥伴開通',
    desc: '協助新夥伴註冊開通專屬會員帳號',
    icon: UserPlus,
  },
];

export interface MemberFloatingModuleCardItem {
  baseKey: string;
  title: string;
  masterKey: string;
  masterLabel: string;
  masterCount: number;
  detailKey: string;
  detailLabel: string;
  detailCount: number;
  imageUrl: string;
}

export type MemberFloatingAiProductCardItem = FloatingAiProductCardData;

export interface MemberWorkspaceUnifiedBar {
  memberMid?: string;
  activeSys: string;
  totalCount: number;
  todoCount: number;
  overdueTodoCount: number;
  bookingCount: number;
  cloudTabCount: number;
  searchOpen: boolean;
  hasSearchTerm: boolean;
  shareMode: boolean;
  canCreate: boolean;
  rightDrawerOpen: boolean;
  aiMenuOpen: boolean;
  moduleCards?: MemberFloatingModuleCardItem[];
  aiProductCards?: MemberFloatingAiProductCardItem[];
  onSelectSys: (
    sys: 'HOME' | 'ALL' | 'TODO_BOARD' | 'BOOKING' | 'ORG_TREE' | 'ORDER_STORE'
  ) => void;
  onSelectModuleKey?: (sysKey: string) => void;
  onToggleAiMenu: () => void;
  onOpenCloud: () => void;
  onToggleSearch: () => void;
  onToggleShareMode: () => void;
  onCreateRecord: () => void;
  onToggleRightDrawer: () => void;
  onNotify?: (msg: string) => void;
  onAfterPurchaseOrSync?: () => void;
  renderOrderStore?: () => React.ReactNode;
}

export interface MemberMinimalTopBarProps {
  session: AuthSession;
  currentTab: string;
  onSelectTab: (tabId: string) => void;
  onOpenSettingsDrawer: () => void;
  onOpenWorkspaceDrawer?: () => void;
  onOpenBreakfastSystem?: () => void;
  onOpenHairSalonSystem?: () => void;
  onOpenLightBoxStudio?: () => void;
  onLogout: () => void;
  activeThemeId: BreakfastPosThemeId;
  onSelectTheme: (themeId: BreakfastPosThemeId) => void;
  crudModeActive: boolean;
  onRequestToggleCrud: () => void;
  /** When provided (on Five-Star workspace), merges both top bars into ONE unified bar */
  workspaceBar?: MemberWorkspaceUnifiedBar;
}

export const MemberMinimalTopBar: React.FC<MemberMinimalTopBarProps> = ({
  session,
  currentTab,
  onSelectTab,
  onOpenSettingsDrawer,
  onOpenWorkspaceDrawer,
  onOpenBreakfastSystem,
  onOpenHairSalonSystem,
  onOpenLightBoxStudio,
  onLogout,
  activeThemeId,
  onSelectTheme,
  crudModeActive,
  onRequestToggleCrud,
  workspaceBar,
}) => {
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [floatingNavOpen, setFloatingNavOpen] = useState(() => {
    if (!workspaceBar) return false;
    try {
      if (window.sessionStorage.getItem('erp_fivestar_skip_initial_floating_v1') === '1') {
        window.sessionStorage.removeItem('erp_fivestar_skip_initial_floating_v1');
        return false;
      }
    } catch {
      // ignore storage errors
    }
    const saved = loadRestorableBootLayout();
    if (saved && typeof saved.floatingNavOpen === 'boolean') {
      return saved.floatingNavOpen;
    }
    return true;
  });
  const [floatingCardTab, setFloatingCardTab] = useState<'ai_store' | 'core' | 'master' | 'detail'>(
    () => {
      const savedTab = loadRestorableBootLayout()?.floatingCardTab;
      if (
        savedTab === 'ai_store' ||
        savedTab === 'core' ||
        savedTab === 'master' ||
        savedTab === 'detail'
      ) {
        return savedTab;
      }
      return 'ai_store';
    }
  );

  useEffect(() => {
    if (!workspaceBar) return;
    patchLastLayoutSnapshot({
      floatingNavOpen,
      floatingCardTab,
    });
  }, [Boolean(workspaceBar), floatingNavOpen, floatingCardTab]);
  const [floatingSearchOpen, setFloatingSearchOpen] = useState(false);
  const [floatingSearchTerm, setFloatingSearchTerm] = useState('');
  const [floatingOrderStoreOpen, setFloatingOrderStoreOpen] = useState(false);
  const [floatingMobileMenuOpen, setFloatingMobileMenuOpen] = useState(false);
  const [aiBlockFloatingMenuOpen, setAiBlockFloatingMenuOpen] = useState(false);
  const floatingBodyHostRef = useRef<HTMLDivElement | null>(null);
  const blankTapTimestampsRef = useRef<number[]>([]);
  const [openSections, setOpenSections] = useState({
    nav: true,
    theme: false,
    tools: true,
    account: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeTheme =
    BREAKFAST_POS_THEMES.find((t) => t.id === activeThemeId) || BREAKFAST_POS_THEMES[0];
  const darkThemes = BREAKFAST_POS_THEMES.filter((t) => !t.isLight);
  const lightThemes = BREAKFAST_POS_THEMES.filter((t) => t.isLight);

  const hasWorkspaceBar = Boolean(workspaceBar);
  const rightDrawerOpen = Boolean(workspaceBar?.rightDrawerOpen);
  const onNotifyRef = useRef(workspaceBar?.onNotify);
  onNotifyRef.current = workspaceBar?.onNotify;

  // Reset mobile three-line menu & floating block menu whenever floating dialog closes
  useEffect(() => {
    if (!floatingNavOpen) {
      if (floatingMobileMenuOpen) setFloatingMobileMenuOpen(false);
      if (aiBlockFloatingMenuOpen) setAiBlockFloatingMenuOpen(false);
    }
  }, [floatingNavOpen, floatingMobileMenuOpen, aiBlockFloatingMenuOpen]);

  const handleToggleAiBlockMenu = () => {
    if (floatingOrderStoreOpen) {
      setFloatingOrderStoreOpen(false);
      if (aiProductCards.length > 0) setFloatingCardTab('ai_store');
      setAiBlockFloatingMenuOpen(true);
      return;
    }
    if (aiProductCards.length > 0 && floatingCardTab !== 'ai_store') {
      setFloatingCardTab('ai_store');
      setAiBlockFloatingMenuOpen(true);
      return;
    }
    setAiBlockFloatingMenuOpen((v) => !v);
  };

  // Esc key closes inner overlays first, then floating photo-card navigation panel
  useEffect(() => {
    if (!floatingNavOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (aiBlockFloatingMenuOpen) {
          setAiBlockFloatingMenuOpen(false);
          return;
        }
        if (floatingMobileMenuOpen) {
          setFloatingMobileMenuOpen(false);
          return;
        }
        if (floatingOrderStoreOpen) {
          setFloatingOrderStoreOpen(false);
          return;
        }
        if (leftDrawerOpen || rightDrawerOpen) return;
        setFloatingNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    floatingNavOpen,
    aiBlockFloatingMenuOpen,
    floatingMobileMenuOpen,
    floatingOrderStoreOpen,
    leftDrawerOpen,
    rightDrawerOpen,
  ]);

  // Triple-click / triple-tap on any blank area toggles the hidden floating photo-card panel
  useEffect(() => {
    if (!hasWorkspaceBar) return;
    const handleGlobalClick = (ev: MouseEvent) => {
      if (leftDrawerOpen || rightDrawerOpen) return;
      const targetEl = ev.target as HTMLElement | null;
      if (
        targetEl &&
        targetEl.closest(
          'button, a, input, select, textarea, label, [role="button"], [role="dialog"], [data-no-triple-tap="true"]'
        )
      ) {
        return;
      }
      const now = Date.now();
      const recent = blankTapTimestampsRef.current.filter((ts) => now - ts <= 1000);
      recent.push(now);
      if (recent.length >= 3) {
        blankTapTimestampsRef.current = [];
        try {
          window.getSelection()?.removeAllRanges();
        } catch {
          // Ignore selection clear errors
        }
        setFloatingNavOpen((prev) => {
          const next = !prev;
          onNotifyRef.current?.(
            next
              ? '已喚出主導覽浮貼 AI 產品已購買／免費體驗照片卡片（點選直達該獨立系統首頁，按 Esc 或點背景可隱藏）'
              : '已收合隱藏主導覽浮貼照片卡片'
          );
          return next;
        });
      } else {
        blankTapTimestampsRef.current = recent;
      }
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [hasWorkspaceBar, leftDrawerOpen, rightDrawerOpen]);

  const moduleCards = workspaceBar?.moduleCards || [];
  const aiProductCards = workspaceBar?.aiProductCards || [];
  const normalizedFloatingQuery = floatingSearchTerm.trim().toLowerCase();
  const filteredModuleCards = useMemo(() => {
    if (!normalizedFloatingQuery) return moduleCards;
    return moduleCards.filter(
      (mod) =>
        mod.title.toLowerCase().includes(normalizedFloatingQuery) ||
        mod.masterLabel.toLowerCase().includes(normalizedFloatingQuery) ||
        mod.detailLabel.toLowerCase().includes(normalizedFloatingQuery)
    );
  }, [moduleCards, normalizedFloatingQuery]);
  const totalMasterCount = useMemo(
    () => moduleCards.reduce((sum, item) => sum + item.masterCount, 0),
    [moduleCards]
  );
  const totalDetailCount = useMemo(
    () => moduleCards.reduce((sum, item) => sum + item.detailCount, 0),
    [moduleCards]
  );

  const handleRightHamburgerClick = () => {
    setLeftDrawerOpen(false);
    if (workspaceBar) {
      workspaceBar.onToggleRightDrawer();
    } else {
      onOpenSettingsDrawer();
    }
  };

  return (
    <>
      {/* ================= NON-WORKSPACE HEADER BAR (Only when NOT in Five-Star Workspace) ================= */}
      {!workspaceBar && (
        <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/90">
          <div className="max-w-7xl mx-auto px-2.5 sm:px-5 h-12 flex items-center justify-between gap-2">
            {/* LEFT THREE-LINE [☰] -> System Menu & Categorized Detail Drawer */}
            <button
              type="button"
              onClick={() => setLeftDrawerOpen((v) => !v)}
              aria-label={leftDrawerOpen ? '關閉左側系統選單' : '開啟左側系統選單'}
              aria-expanded={leftDrawerOpen}
              title="左側三條線：系統主導覽、底色主題、頁面修改與帳號"
              className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 text-slate-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {leftDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <nav
              aria-label="一般會員功能導覽"
              className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1 sm:gap-4 overflow-x-auto no-scrollbar"
            >
              {MEMBER_TABS.map((tab) => {
                const isActive = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id);
                      setLeftDrawerOpen(false);
                    }}
                    className={`h-12 px-2 sm:px-2.5 text-[13px] sm:text-sm font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-emerald-400 border-emerald-400'
                        : 'text-slate-300 border-transparent hover:text-slate-100'
                    }`}
                  >
                    {tab.shortLabel}
                  </button>
                );
              })}

              {onOpenBreakfastSystem && (
                <button
                  type="button"
                  onClick={() => {
                    setLeftDrawerOpen(false);
                    onOpenBreakfastSystem();
                  }}
                  className="h-12 px-2 sm:px-2.5 text-[13px] sm:text-sm font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1 border-b-2 border-transparent text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                  <span>早餐店POS</span>
                </button>
              )}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              {crudModeActive && (
                <button
                  type="button"
                  onClick={onRequestToggleCrud}
                  title="存檔並返回乾淨正式頁面"
                  className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  <span>存檔</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRightHamburgerClick}
                aria-label="企業智能雲端平台・功能與顯示設定"
                title="企業智能雲端平台・功能與顯示設定（桌機／平板／手提／手機／全螢幕版面切換、字體字級調整、分享部署與獨立模組切換）"
                className="ais-floating-desktop-tools h-9 px-2.5 rounded-lg border bg-[#4f46e5] hover:bg-[#4338ca] border-[#3730a3] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Monitor className="w-4 h-4 shrink-0 text-white" />
                <span className="hidden md:inline">企業智能雲端平台・功能與顯示設定</span>
                <span className="md:hidden">功能與顯示設定</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* ================= HIDDEN FLOATING PHOTO-CARD PANEL (空白處連點 3 下喚出，點選自動收合) ================= */}
      {workspaceBar && floatingNavOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              e.stopPropagation();
              setFloatingNavOpen(false);
            }
          }}
        >
          <div
            data-no-triple-tap="true"
            role="dialog"
            aria-modal="true"
            aria-label="主導覽浮貼 AI 產品已購買與免費體驗照片卡片"
            className="w-full max-w-5xl max-h-full h-full sm:h-auto sm:max-h-[88vh] bg-white border-2 border-[#059669] text-black rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Floating Card Header + Clickable AI 產品（已購買與免費體驗）Block + Always-Visible Three-Line Button [☰] (原上方工具列全數收納至三條線) */}
            <div className="shrink-0 px-3 sm:px-5 py-2.5 border-b border-[#cbd5e1] bg-white flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleToggleAiBlockMenu}
                aria-expanded={aiBlockFloatingMenuOpen}
                title="按此區塊一下浮貼背板功能卡片（進入系統、購買／續約、置頂／前後移動、狀態篩選、新增補登、版面切換、分頁切換、隱藏），再按一下隱藏"
                className={`flex-1 min-w-0 px-3.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  aiBlockFloatingMenuOpen
                    ? 'bg-[#059669] border-[#047857] text-white shadow-xs'
                    : 'bg-[#f0fdf4]/80 hover:bg-[#dcfce7] border-[#10b981]/60 text-black'
                }`}
              >
                <div
                  className={`text-sm sm:text-base font-extrabold truncate ${
                    aiBlockFloatingMenuOpen ? 'text-white' : 'text-black'
                  }`}
                >
                  AI 產品（已購買與免費體驗）
                </div>
                <div
                  className={`ais-mobile-hide-desc text-[11px] font-bold mt-0.5 truncate ${
                    aiBlockFloatingMenuOpen ? 'text-white/95' : 'text-slate-600'
                  }`}
                >
                  按此區塊一下浮貼背板功能卡片、再按一下隱藏（點下方卡片直達系統）
                </div>
              </button>

              {/* Always-Visible Three-Line Menu Button [☰] */}
              <button
                type="button"
                onClick={() => {
                  setAiBlockFloatingMenuOpen(false);
                  setFloatingMobileMenuOpen((v) => !v);
                }}
                aria-label={
                  floatingMobileMenuOpen
                    ? '關閉三條線功能選單'
                    : '開啟三條線功能選單（企業智能雲端平台・一般會員系統、會員側邊選單、工作區細節抽屜、搜尋、AI 購買選單、頁面修改、隱藏）'
                }
                aria-expanded={floatingMobileMenuOpen}
                title="三條線功能選單（企業智能雲端平台・一般會員系統、側邊選單、工作區細節抽屜、搜尋、AI 購買選單、頁面修改、隱藏）"
                className={`h-10 min-w-[44px] px-3 rounded-lg border-2 inline-flex items-center justify-center gap-1.5 text-sm font-extrabold whitespace-nowrap cursor-pointer shrink-0 shadow-sm transition-colors ${
                  floatingMobileMenuOpen
                    ? 'bg-[#059669] hover:bg-[#047857] border-[#047857] text-white'
                    : 'bg-[#0f172a] hover:bg-[#1e293b] border-[#334155] text-white'
                }`}
              >
                {floatingMobileMenuOpen ? (
                  <X className="w-5 h-5 text-white shrink-0" />
                ) : (
                  <Menu className="w-5 h-5 text-white shrink-0" />
                )}
              </button>
            </div>

            {/* Always-Available Expanded Three-Line Menu Panel (含 企業智能雲端平台・一般會員系統 + 全部功能按鈕) */}
            {floatingMobileMenuOpen && (
              <div
                role="menu"
                aria-label="三條線功能選單"
                className="shrink-0 px-3 sm:px-5 py-3 border-b-2 border-[#059669] bg-white shadow-md"
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      setLeftDrawerOpen(false);
                      onOpenSettingsDrawer();
                    }}
                    className="col-span-2 sm:col-span-3 min-h-[46px] px-3.5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] border-2 border-[#3730a3] text-white flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Monitor className="w-4 h-4 text-white shrink-0" />
                    <span className="text-sm font-extrabold truncate">
                      企業智能雲端平台・一般會員系統（功能與顯示設定）
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      setLeftDrawerOpen((v) => !v);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border-2 text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      leftDrawerOpen
                        ? 'bg-[#059669] hover:bg-[#047857] border-[#047857] text-white font-extrabold'
                        : 'bg-white hover:bg-[#f1f5f9] border-[#94a3b8] text-black font-extrabold'
                    }`}
                  >
                    <Menu className={`w-4 h-4 shrink-0 ${leftDrawerOpen ? 'text-white' : 'text-[#047857]'}`} />
                    <span className="truncate">會員側邊選單</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      setLeftDrawerOpen(false);
                      workspaceBar.onToggleRightDrawer();
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border-2 text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      workspaceBar.rightDrawerOpen
                        ? 'bg-[#0284c7] hover:bg-[#0369a1] border-[#0369a1] text-white font-extrabold'
                        : 'bg-white hover:bg-[#f1f5f9] border-[#94a3b8] text-black font-extrabold'
                    }`}
                  >
                    <Layers
                      className={`w-4 h-4 shrink-0 ${
                        workspaceBar.rightDrawerOpen ? 'text-white' : 'text-[#0369a1]'
                      }`}
                    />
                    <span className="truncate">工作區細節抽屜</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      setFloatingOrderStoreOpen(false);
                      setFloatingSearchOpen((v) => !v);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border-2 text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      floatingSearchOpen || normalizedFloatingQuery.length > 0
                        ? 'bg-[#0284c7] hover:bg-[#0369a1] border-[#0369a1] text-white font-extrabold'
                        : 'bg-white hover:bg-[#f1f5f9] border-[#94a3b8] text-black font-extrabold'
                    }`}
                  >
                    <Search
                      className={`w-4 h-4 shrink-0 ${
                        floatingSearchOpen || normalizedFloatingQuery.length > 0
                          ? 'text-white'
                          : 'text-black'
                      }`}
                    />
                    <span className="truncate">搜尋</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      if (workspaceBar.renderOrderStore) {
                        setFloatingOrderStoreOpen((v) => !v);
                      } else {
                        workspaceBar.onSelectSys('ORDER_STORE');
                      }
                    }}
                    className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                      floatingOrderStoreOpen
                        ? 'bg-[#047857] hover:bg-[#065f46] border-[#064e3b] text-white'
                        : 'bg-[#059669] hover:bg-[#047857] border-[#047857] text-white'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4 text-white shrink-0" />
                    <span className="truncate">
                      {floatingOrderStoreOpen ? '返回照片卡片' : 'AI 購買選單'}
                    </span>
                  </button>

                  {crudModeActive ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setFloatingMobileMenuOpen(false);
                        setFloatingNavOpen(false);
                        onRequestToggleCrud();
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#d97706] hover:bg-[#b45309] border-2 border-[#b45309] text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4 text-white shrink-0" />
                      <span className="truncate">存檔（鎖定頁面）</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setFloatingMobileMenuOpen(false);
                        setFloatingNavOpen(false);
                        onRequestToggleCrud();
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#d97706] hover:bg-[#b45309] border-2 border-[#b45309] text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-white shrink-0" />
                      <span className="truncate">頁面修改</span>
                      <Lock className="w-3.5 h-3.5 text-white shrink-0" />
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFloatingMobileMenuOpen(false);
                      setFloatingNavOpen(false);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#334155] hover:bg-[#1e293b] border-2 border-[#1e293b] text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4 text-white shrink-0" />
                    <span className="truncate">隱藏</span>
                  </button>

                  {workspaceBar.shareMode && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setFloatingMobileMenuOpen(false);
                        workspaceBar.onToggleShareMode();
                      }}
                      className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[#059669] hover:bg-[#047857] border-2 border-[#047857] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-white shrink-0" />
                      <span>結束分享</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Inline Search Bar inside Floating Card Panel (搜尋完仍保留本頁面) */}
            {floatingSearchOpen && !floatingOrderStoreOpen && (
              <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-[#cbd5e1] bg-[#f8fafc] flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-lg bg-white border-2 border-[#0284c7] shadow-xs">
                  <Search className="w-4 h-4 text-[#0284c7] shrink-0" />
                  <input
                    type="text"
                    value={floatingSearchTerm}
                    onChange={(e) => setFloatingSearchTerm(e.target.value)}
                    placeholder="搜尋 AI 產品名稱、說明、主檔或副檔關鍵字..."
                    autoFocus
                    className="w-full bg-white text-black text-xs sm:text-sm font-bold focus:outline-none"
                  />
                  {floatingSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setFloatingSearchTerm('')}
                      aria-label="清除搜尋"
                      className="px-2 py-0.5 rounded bg-[#e2e8f0] hover:bg-[#cbd5e1] text-black text-[11px] font-extrabold cursor-pointer shrink-0"
                    >
                      清除
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFloatingSearchTerm('');
                    setFloatingSearchOpen(false);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                >
                  收合搜尋
                </button>
              </div>
            )}

            {/* Floating Photo-Card Scrollable Grid Body (or In-Panel AI 購買選單) */}
            <div
              ref={floatingBodyHostRef}
              className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#f8fafc]"
            >
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-smooth p-4 sm:p-5 bg-[#f8fafc] [scrollbar-gutter:stable]">
              {floatingOrderStoreOpen && workspaceBar.renderOrderStore ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#059669] shadow-xs">
                    <div className="text-xs sm:text-sm font-extrabold text-black">
                      AI 購買選單（完成體驗開通或選購後，仍保留本頁面與背景工作區）
                    </div>
                    <button
                      type="button"
                      onClick={() => setFloatingOrderStoreOpen(false)}
                      className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                    >
                      ← 返回照片卡片
                    </button>
                  </div>
                  <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 p-3 sm:p-4 text-slate-100">
                    {workspaceBar.renderOrderStore()}
                  </div>
                </div>
              ) : floatingCardTab === 'ai_store' && aiProductCards.length > 0 ? (
                <FloatingAiProductCardsPanel
                  cards={aiProductCards}
                  memberMid={workspaceBar.memberMid || session.userId}
                  searchTerm={floatingSearchTerm}
                  onClearSearch={() => setFloatingSearchTerm('')}
                  onCardNavigate={(prod) => {
                    setAiBlockFloatingMenuOpen(false);
                    setFloatingNavOpen(false);
                    setLeftDrawerOpen(false);
                    prod.onClick();
                  }}
                  onOpenFullOrderStore={
                    workspaceBar.renderOrderStore
                      ? () => {
                          setAiBlockFloatingMenuOpen(false);
                          setFloatingOrderStoreOpen(true);
                        }
                      : () => {
                          setAiBlockFloatingMenuOpen(false);
                          workspaceBar.onSelectSys('ORDER_STORE');
                        }
                  }
                  onAfterPurchaseOrSync={workspaceBar.onAfterPurchaseOrSync}
                  onNotify={workspaceBar.onNotify}
                  floatingMenuOpen={aiBlockFloatingMenuOpen}
                  onCloseFloatingMenu={() => setAiBlockFloatingMenuOpen(false)}
                  overlayHostRef={floatingBodyHostRef}
                  viewTabs={[
                    {
                      id: 'ai_store',
                      label: `已購／免費體驗 (${aiProductCards.length})`,
                      active: true,
                      onSelect: () => {
                        setFloatingOrderStoreOpen(false);
                        setFloatingCardTab('ai_store');
                      },
                    },
                    {
                      id: 'core',
                      label: '核心導覽 (6)',
                      active: false,
                      onSelect: () => {
                        setFloatingOrderStoreOpen(false);
                        setFloatingCardTab('core');
                      },
                    },
                    ...(moduleCards.length > 0
                      ? [
                          {
                            id: 'master',
                            label: `主檔 (${totalMasterCount})`,
                            active: false,
                            onSelect: () => {
                              setFloatingOrderStoreOpen(false);
                              setFloatingCardTab('master');
                            },
                          },
                          {
                            id: 'detail',
                            label: `副檔 (${totalDetailCount})`,
                            active: false,
                            onSelect: () => {
                              setFloatingOrderStoreOpen(false);
                              setFloatingCardTab('detail');
                            },
                          },
                        ]
                      : []),
                  ]}
                />
              ) : floatingCardTab === 'core' ||
                (floatingCardTab === 'ai_store' && aiProductCards.length === 0) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-2">
                  {[
                    {
                      id: 'ORDER_STORE',
                      title: 'AI 產品免費體驗（AI 購買選單）',
                      desc: '30 天免費體驗與全部 AI 軟體訂購開通',
                      countLabel: '30天免費體驗',
                      badgeTone: 'bg-[#d97706] text-white border-[#b45309]',
                      imageUrl: resolveAiModuleCoverImage('BREAKFAST'),
                      isActive: workspaceBar.activeSys === 'ORDER_STORE',
                      disabled: false,
                      onClick: () => {
                        if (workspaceBar.renderOrderStore) {
                          setFloatingOrderStoreOpen(true);
                        } else {
                          workspaceBar.onSelectSys('ORDER_STORE');
                        }
                      },
                    },
                    {
                      id: 'AI_MENU',
                      title: 'AI選單',
                      desc: '全部 AI 視覺圖卡快選與行業系統',
                      countLabel: `${workspaceBar.totalCount} 筆`,
                      badgeTone: 'bg-[#0284c7] text-white border-[#0369a1]',
                      imageUrl: resolveAiModuleCoverImage('GROCERY'),
                      isActive: workspaceBar.aiMenuOpen || workspaceBar.activeSys === 'ALL',
                      disabled: false,
                      onClick: () => {
                        setFloatingNavOpen(false);
                        setLeftDrawerOpen(false);
                        workspaceBar.onToggleAiMenu();
                      },
                    },
                    {
                      id: 'TODO_BOARD',
                      title:
                        workspaceBar.overdueTodoCount > 0
                          ? `待辦 (${workspaceBar.overdueTodoCount}逾期)`
                          : `待辦 (${workspaceBar.todoCount})`,
                      desc: '個人待辦任務拖曳看板與逾期提醒',
                      countLabel:
                        workspaceBar.overdueTodoCount > 0
                          ? `${workspaceBar.overdueTodoCount} 逾期`
                          : `${workspaceBar.todoCount} 筆`,
                      badgeTone:
                        workspaceBar.overdueTodoCount > 0
                          ? 'bg-[#e11d48] text-white border-[#be123c]'
                          : 'bg-[#0284c7] text-white border-[#0369a1]',
                      imageUrl: resolveAiModuleCoverImage('ELDER'),
                      isActive:
                        !workspaceBar.aiMenuOpen &&
                        (workspaceBar.activeSys === 'TODO_BOARD' ||
                          workspaceBar.activeSys === 'TODO_M' ||
                          workspaceBar.activeSys === 'TODO_T'),
                      disabled: false,
                      onClick: () => {
                        setFloatingNavOpen(false);
                        setLeftDrawerOpen(false);
                        workspaceBar.onSelectSys('TODO_BOARD');
                      },
                    },
                    {
                      id: 'BOOKING',
                      title: `預約 (${workspaceBar.bookingCount})`,
                      desc: 'AI 個人預約時段與客戶排程管理',
                      countLabel: `${workspaceBar.bookingCount} 筆`,
                      badgeTone: 'bg-[#059669] text-white border-[#047857]',
                      imageUrl: resolveAiModuleCoverImage('TCM'),
                      isActive: !workspaceBar.aiMenuOpen && workspaceBar.activeSys === 'BOOKING',
                      disabled: false,
                      onClick: () => {
                        setFloatingNavOpen(false);
                        setLeftDrawerOpen(false);
                        workspaceBar.onSelectSys('BOOKING');
                      },
                    },
                    {
                      id: 'CREATE',
                      title: '新增',
                      desc: workspaceBar.canCreate
                        ? '快速新增目前模組專屬紀錄資料'
                        : '此 AI 軟體未續約，僅供查看舊資料',
                      countLabel: workspaceBar.canCreate ? '立即新增' : '已鎖定',
                      badgeTone: workspaceBar.canCreate
                        ? 'bg-[#059669] text-white border-[#047857]'
                        : 'bg-[#475569] text-white border-[#334155]',
                      imageUrl: resolveAiModuleCoverImage('EVENT'),
                      isActive: false,
                      disabled: !workspaceBar.canCreate,
                      onClick: () => {
                        if (!workspaceBar.canCreate) return;
                        setFloatingNavOpen(false);
                        setLeftDrawerOpen(false);
                        workspaceBar.onCreateRecord();
                      },
                    },
                    {
                      id: 'CRUD',
                      title: crudModeActive ? '存檔（結束頁面修改）' : '頁面修改',
                      desc: crudModeActive
                        ? '儲存修改並返回乾淨正式頁面'
                        : '密碼解鎖 CRUD、底色主題與選單排序',
                      countLabel: crudModeActive ? '修改中' : '密碼解鎖',
                      badgeTone: 'bg-[#d97706] text-white border-[#b45309]',
                      imageUrl: resolveAiModuleCoverImage('CONTACT'),
                      isActive: crudModeActive,
                      disabled: false,
                      onClick: () => {
                        setFloatingNavOpen(false);
                        setLeftDrawerOpen(false);
                        onRequestToggleCrud();
                      },
                    },
                  ]
                    .filter(
                      (card) =>
                        !normalizedFloatingQuery ||
                        card.title.toLowerCase().includes(normalizedFloatingQuery) ||
                        card.desc.toLowerCase().includes(normalizedFloatingQuery)
                    )
                    .map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        disabled={card.disabled}
                        onClick={() => {
                          if (card.disabled) return;
                          card.onClick();
                        }}
                        className={`group relative rounded-2xl overflow-hidden border text-left transition-all duration-200 flex flex-col bg-white shadow-sm hover:shadow-xl hover:-translate-y-0.5 select-none touch-manipulation ${
                          card.disabled
                            ? 'opacity-55 border-slate-200 cursor-not-allowed'
                            : card.isActive
                              ? 'border-emerald-500 ring-2 ring-emerald-400/40 shadow-md cursor-pointer'
                              : 'border-slate-200/90 hover:border-emerald-500 cursor-pointer'
                        }`}
                      >
                        <div className="relative w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                          <img
                            src={card.imageUrl}
                            alt={card.title}
                            draggable={false}
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 pointer-events-none"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/5 to-transparent" />
                          <span
                            className={`pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold tabular-nums shadow-sm ${card.badgeTone}`}
                          >
                            {card.countLabel}
                          </span>
                        </div>
                        <div className="p-3.5 sm:p-4 bg-white border-t border-slate-100 flex-1 flex flex-col justify-center">
                          <div className="text-[15px] sm:text-base font-extrabold text-slate-900 leading-snug truncate group-hover:text-emerald-700 transition-colors">
                            {card.title}
                          </div>
                          <div className="ais-mobile-hide-desc text-xs font-medium text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                            {card.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFloatingNavOpen(false);
                      workspaceBar.onSelectSys('ALL');
                    }}
                    className={`group relative rounded-2xl overflow-hidden border text-left transition-all duration-200 flex flex-col bg-white shadow-sm hover:shadow-xl hover:-translate-y-0.5 cursor-pointer select-none touch-manipulation ${
                      workspaceBar.activeSys === 'ALL'
                        ? 'border-emerald-500 ring-2 ring-emerald-400/40 shadow-md'
                        : 'border-slate-200/90 hover:border-emerald-500'
                    }`}
                  >
                    <div className="relative w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                      <img
                        src={resolveAiModuleCoverImage('ALL')}
                        alt="全部模組"
                        draggable={false}
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 pointer-events-none"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/5 to-transparent" />
                      <span className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg bg-emerald-600/95 border border-emerald-500/80 text-white text-[11px] font-extrabold tabular-nums shadow-sm">
                        {workspaceBar.totalCount} 筆
                      </span>
                    </div>
                    <div className="p-3.5 sm:p-4 bg-white border-t border-slate-100">
                      <div className="text-[15px] sm:text-base font-extrabold text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                        全部總覽
                      </div>
                      <div className="ais-mobile-hide-desc text-xs font-medium text-slate-600 mt-1 truncate">
                        跨模組即時紀錄小計
                      </div>
                    </div>
                  </button>

                  {filteredModuleCards.map((mod) => {
                    const isMaster = floatingCardTab === 'master';
                    const targetKey = isMaster ? mod.masterKey : mod.detailKey;
                    const label = isMaster ? mod.masterLabel : mod.detailLabel;
                    const count = isMaster ? mod.masterCount : mod.detailCount;
                    const isActive = workspaceBar.activeSys === targetKey;
                    return (
                      <button
                        key={`${mod.baseKey}-${floatingCardTab}`}
                        type="button"
                        onClick={() => {
                          setFloatingNavOpen(false);
                          if (workspaceBar.onSelectModuleKey) {
                            workspaceBar.onSelectModuleKey(targetKey);
                          } else {
                            workspaceBar.onSelectSys('ALL');
                          }
                        }}
                        className={`group relative rounded-2xl overflow-hidden border text-left transition-all duration-200 flex flex-col bg-white shadow-sm hover:shadow-xl hover:-translate-y-0.5 cursor-pointer select-none touch-manipulation ${
                          isActive
                            ? 'border-emerald-500 ring-2 ring-emerald-400/40 shadow-md'
                            : 'border-slate-200/90 hover:border-sky-500'
                        }`}
                      >
                        <div className="relative w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                          <img
                            src={mod.imageUrl}
                            alt={label}
                            draggable={false}
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 pointer-events-none"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/5 to-transparent" />
                          <span
                            className={`pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold tabular-nums shadow-sm ${
                              isMaster
                                ? 'bg-sky-600/95 border-sky-500/80 text-white'
                                : 'bg-amber-600/95 border-amber-500/80 text-white'
                            }`}
                          >
                            {count} 筆
                          </span>
                        </div>
                        <div className="p-3.5 sm:p-4 bg-white border-t border-slate-100">
                          <div className="text-[15px] sm:text-base font-extrabold text-slate-900 truncate group-hover:text-emerald-700 transition-colors">
                            {mod.title}
                          </div>
                          <div className="text-xs font-semibold text-slate-600 mt-0.5 truncate">{label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= LEFT THREE-LINE [☰] CATEGORIZED DETAIL DRAWER ================= */}
      <div
        onClick={() => setLeftDrawerOpen(false)}
        aria-hidden={!leftDrawerOpen}
        className={`fixed inset-0 bg-black/55 backdrop-blur-[2px] z-[59] transition-opacity duration-200 ${
          leftDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />
      <aside
        aria-label="左側系統選單與細節收納抽屜"
        className={`fixed inset-y-0 left-0 z-[60] w-[310px] max-w-[88vw] bg-slate-900 border-r border-slate-800 text-slate-100 shadow-2xl flex flex-col transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          leftDrawerOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
      >
        {/* Drawer Header */}
        <div className="h-13 px-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-100 truncate">系統選單與細節收納</div>
            <div className="text-[11px] text-slate-400 truncate">
              {session.displayName} · <span className="font-mono text-emerald-400">{session.userId}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLeftDrawerOpen(false)}
            aria-label="關閉左側主選單抽屜"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Categorized Collapsible Detail Sections */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Quick Access to 企業智能雲端平台・一般會員系統（功能與顯示設定） */}
          <button
            type="button"
            onClick={() => {
              setLeftDrawerOpen(false);
              onOpenSettingsDrawer();
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] border border-[#3730a3] text-white text-xs font-extrabold flex items-center gap-2.5 cursor-pointer shadow-sm"
          >
            <Monitor className="w-4 h-4 text-white shrink-0" />
            <div className="min-w-0 text-left">
              <div className="text-xs font-extrabold text-white truncate">企業智能雲端平台</div>
              <div className="text-[11px] font-bold text-indigo-100 truncate">
                一般會員系統・功能與顯示設定
              </div>
            </div>
          </button>

          {/* Detail Group 1: Main System Navigation */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('nav')}
              aria-expanded={openSections.nav}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-slate-100 truncate">主要功能分頁導覽</span>
              </div>
              {openSections.nav ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {openSections.nav && (
              <div className="px-2 pb-2 pt-1 space-y-1 border-t border-slate-800/80">
                {MEMBER_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = currentTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(tab.id);
                        setLeftDrawerOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start gap-2.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300'
                          : 'hover:bg-slate-800/80 text-slate-200 border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{tab.fullLabel}</div>
                        <div className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">{tab.desc}</div>
                      </div>
                    </button>
                  );
                })}

                {onOpenBreakfastSystem && (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onOpenBreakfastSystem();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-amber-950/50 border border-transparent hover:border-amber-500/40 text-amber-300 flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <UtensilsCrossed className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">早餐店 POS 專屬系統</div>
                      <div className="ais-mobile-hide-desc text-[11px] text-amber-200/70 truncate">
                        獨立早餐店點餐、出餐與 30 天體驗
                      </div>
                    </div>
                  </button>
                )}

                {onOpenHairSalonSystem && (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onOpenHairSalonSystem();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-950/50 border border-transparent hover:border-rose-500/40 text-rose-200 flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <Scissors className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">美髮沙龍 POS 智慧系統</div>
                      <div className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">
                        髮長加價、設計師業績、染膏 BOM 與髮型履歷
                      </div>
                    </div>
                  </button>
                )}

                {onOpenLightBoxStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onOpenLightBoxStudio();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#15181F] border border-transparent hover:border-[#E5A93B]/60 text-[#F3F4F6] flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4 mt-0.5 shrink-0 text-[#E5A93B]" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">光匣｜專業拍照與錄影</div>
                      <div className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">
                        暗房取景、正中裁切比例、時間戳存證與離線媒體庫
                      </div>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Detail Group 2: Tools, Workspace Drawer & CRUD */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('tools')}
              aria-expanded={openSections.tools}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs font-bold text-slate-100 truncate">頁面修改與顯示工具</span>
              </div>
              {openSections.tools ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {openSections.tools && (
              <div className="px-2.5 pb-2.5 pt-1.5 space-y-1.5 border-t border-slate-800/80">
                {crudModeActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onRequestToggleCrud();
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-between cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Save className="w-3.5 h-3.5" />
                      <span>存檔並鎖定頁面</span>
                    </span>
                    <span className="text-[10px] opacity-90">修改中</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onRequestToggleCrud();
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-semibold flex items-center justify-between cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>頁面修改（CRUD 解鎖）</span>
                    </span>
                    <Lock className="w-3.5 h-3.5 opacity-80" />
                  </button>
                )}

                {onOpenWorkspaceDrawer && (
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      onOpenWorkspaceDrawer();
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>開啟右側 AI 選單與字體抽屜</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setLeftDrawerOpen(false);
                    onOpenSettingsDrawer();
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] border border-[#3730a3] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5 text-white shrink-0" />
                  <span className="truncate">企業智能雲端平台・功能與顯示設定</span>
                </button>
              </div>
            )}
          </div>

          {/* Detail Group 3: 24-Color Background Themes */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('theme')}
              aria-expanded={openSections.theme}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-slate-100 truncate">
                  背景底色主題（{activeTheme.label}）
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-slate-500"
                  style={{ backgroundColor: activeTheme.canvasHex }}
                />
                {openSections.theme ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {openSections.theme && (
              <div className="px-3 pb-3 pt-2 space-y-2.5 border-t border-slate-800/80">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 mb-1.5">深色系（12 色）</div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {darkThemes.map((t) => {
                      const selected = t.id === activeThemeId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          title={t.label}
                          aria-label={t.label}
                          onClick={() => onSelectTheme(t.id)}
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
                    {lightThemes.map((t) => {
                      const selected = t.id === activeThemeId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          title={t.label}
                          aria-label={t.label}
                          onClick={() => onSelectTheme(t.id)}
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
              </div>
            )}
          </div>

          {/* Detail Group 4: Account & Switch Role */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => toggleSection('account')}
              aria-expanded={openSections.account}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="w-4 h-4 text-slate-300 shrink-0" />
                <span className="text-xs font-bold text-slate-100 truncate">會員帳號與登出</span>
              </div>
              {openSections.account ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {openSections.account && (
              <div className="px-3 pb-3 pt-2 space-y-2 border-t border-slate-800/80">
                <div className="text-xs text-slate-300 space-y-0.5">
                  <div className="font-bold text-slate-100">{session.displayName}</div>
                  <div className="font-mono text-[11px] text-emerald-400">
                    會員編號：{session.userId} · 資料隔離鎖定
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLeftDrawerOpen(false);
                    onLogout();
                  }}
                  className="w-full h-8 px-3 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>切換身分 / 登出</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
