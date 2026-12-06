/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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

export interface MemberWorkspaceUnifiedBar {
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
  onSelectSys: (
    sys: 'HOME' | 'ALL' | 'TODO_BOARD' | 'BOOKING' | 'ORG_TREE' | 'ORDER_STORE'
  ) => void;
  onToggleAiMenu: () => void;
  onOpenCloud: () => void;
  onToggleSearch: () => void;
  onToggleShareMode: () => void;
  onCreateRecord: () => void;
  onToggleRightDrawer: () => void;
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
      {/* ================= SINGLE UNIFIED HEADER BAR (Left [☰] + Unified Tabs + Right [☰]) ================= */}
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

          {/* CENTER: Unified Single-Row Scrollable Tabs */}
          {workspaceBar ? (
            <nav
              aria-label="全能五星整合導覽列"
              className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-5 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                onClick={() => {
                  setLeftDrawerOpen(false);
                  workspaceBar.onSelectSys('HOME');
                }}
                className={`h-12 px-2.5 sm:px-3.5 text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center border-b-2 transition-colors cursor-pointer ${
                  workspaceBar.activeSys === 'HOME' && !workspaceBar.aiMenuOpen
                    ? 'text-emerald-400 border-emerald-400'
                    : 'text-slate-300 border-transparent hover:text-slate-100'
                }`}
              >
                首頁
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftDrawerOpen(false);
                  workspaceBar.onToggleAiMenu();
                }}
                aria-expanded={workspaceBar.aiMenuOpen}
                className={`h-12 px-2.5 sm:px-3.5 text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center gap-1 border-b-2 transition-colors cursor-pointer ${
                  workspaceBar.aiMenuOpen || workspaceBar.activeSys === 'ALL'
                    ? 'text-emerald-400 border-emerald-400'
                    : 'text-slate-300 border-transparent hover:text-slate-100'
                }`}
              >
                <span>AI選單</span>
                {workspaceBar.aiMenuOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {(
                [
                  {
                    id: 'TODO_BOARD',
                    label:
                      workspaceBar.overdueTodoCount > 0
                        ? `待辦 (${workspaceBar.overdueTodoCount}逾期)`
                        : `待辦 (${workspaceBar.todoCount})`,
                  },
                  { id: 'BOOKING', label: `預約 (${workspaceBar.bookingCount})` },
                ] as const
              ).map((tab) => {
                const isActive =
                  !workspaceBar.aiMenuOpen &&
                  (workspaceBar.activeSys === tab.id ||
                    (tab.id === 'TODO_BOARD' &&
                      (workspaceBar.activeSys === 'TODO_M' || workspaceBar.activeSys === 'TODO_T')));
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      workspaceBar.onSelectSys(tab.id);
                    }}
                    className={`h-12 px-2.5 sm:px-3.5 text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-emerald-400 border-emerald-400'
                        : 'text-slate-300 border-transparent hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          ) : (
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
          )}

          {/* RIGHT ACTIONS + RIGHT THREE-LINE [☰] */}
          <div className="flex items-center gap-1.5 shrink-0">
            {workspaceBar && (
              <>
                <button
                  type="button"
                  onClick={workspaceBar.onToggleSearch}
                  title="搜尋姓名、商品、活動、預約單或 ID"
                  aria-label="切換搜尋列"
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    workspaceBar.searchOpen || workspaceBar.hasSearchTerm
                      ? 'bg-sky-950/70 border-sky-500/60 text-sky-300'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>

                {workspaceBar.shareMode && (
                  <button
                    type="button"
                    onClick={workspaceBar.onToggleShareMode}
                    title="結束 LINE 多選分享模式"
                    className="h-8 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">分享中</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!workspaceBar.canCreate}
                  onClick={workspaceBar.onCreateRecord}
                  title={
                    !workspaceBar.canCreate
                      ? '此 AI 軟體未續約：僅能查看舊資料，不能新增資料'
                      : '新增目前模組專屬資料'
                  }
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                    !workspaceBar.canCreate
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                  }`}
                >
                  {!workspaceBar.canCreate ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">新增</span>
                </button>
              </>
            )}

            {crudModeActive ? (
              <button
                type="button"
                onClick={onRequestToggleCrud}
                title="存檔並返回乾淨正式頁面"
                className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>存檔</span>
              </button>
            ) : (
              workspaceBar && (
                <button
                  type="button"
                  onClick={onRequestToggleCrud}
                  title="頁面修改（需輸入密碼解鎖）"
                  className="hidden md:inline-flex h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/70 text-amber-300 text-xs font-semibold items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>頁面修改</span>
                  <Lock className="w-3 h-3 opacity-80" />
                </button>
              )
            )}

            {/* RIGHT THREE-LINE [☰] -> Right Workspace Detail Drawer (or Display Settings Drawer) */}
            <button
              type="button"
              onClick={handleRightHamburgerClick}
              aria-label={
                workspaceBar
                  ? workspaceBar.rightDrawerOpen
                    ? '關閉右側工作區細節抽屜'
                    : '開啟右側工作區細節抽屜'
                  : '開啟右側顯示與版面抽屜'
              }
              aria-expanded={workspaceBar ? workspaceBar.rightDrawerOpen : undefined}
              title={
                workspaceBar
                  ? '右側三條線：AI 選單、雲端同步、LINE 分享、字體與圖片格式'
                  : '右側三條線：版面預覽、字體與分享設定'
              }
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                workspaceBar?.rightDrawerOpen
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 hover:border-slate-500 text-slate-100'
              }`}
            >
              {workspaceBar?.rightDrawerOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ================= LEFT THREE-LINE [☰] CATEGORIZED DETAIL DRAWER ================= */}
      <div
        onClick={() => setLeftDrawerOpen(false)}
        aria-hidden={!leftDrawerOpen}
        className={`fixed inset-0 bg-black/55 backdrop-blur-[2px] z-50 transition-opacity duration-200 ${
          leftDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />
      <aside
        aria-label="左側系統選單與細節收納抽屜"
        className={`fixed inset-y-0 left-0 z-50 w-[310px] max-w-[88vw] bg-slate-900 border-r border-slate-800 text-slate-100 shadow-2xl flex flex-col transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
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
                        <div className="text-[11px] text-slate-400 truncate">{tab.desc}</div>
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
                      <div className="text-[11px] text-amber-200/70 truncate">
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
                      <div className="text-[11px] text-slate-400 truncate">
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
                      <div className="text-[11px] text-slate-400 truncate">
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
                  className="w-full h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>版面預覽（手機／平板／桌機）與分享</span>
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
