/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  Monitor,
  Tablet,
  Laptop,
  Smartphone,
  Maximize2,
  Minimize2,
  Type,
  ALargeSmall,
  Share2,
  Rocket,
  LogOut,
  ChevronRight,
  Network,
  UtensilsCrossed,
  Scissors,
  Camera,
  Store,
  Video,
  Mic,
  BookOpen,
  Landmark,
  Trophy,
  HeartHandshake,
  Wallet,
  SlidersHorizontal,
  Palette,
  RotateCcw,
  Save,
  Power,
  Code2,
  Copy,
  Download,
  ExternalLink,
} from 'lucide-react';
import type { AuthSession } from '../types/erp';
import type { NavItem } from './Header';
import type { ViewportMode } from './ViewportToolbar';
import {
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  FontFamilyKey,
  FontPreferences,
} from '../services/fontPreferences';
import {
  DEFAULT_SCROLLBAR_PREFERENCES,
  MOBILE_HIDE_DESC_UPDATED_EVENT,
  SCROLLBAR_COLOR_PRESETS,
  SCROLLBAR_SIZE_PRESETS,
  SCROLLBAR_UPDATED_EVENT,
  ScrollbarPreferences,
  buildCustomScrollbarColorPrefs,
  loadMobileHideDescriptions,
  loadScrollbarPreferences,
  saveMobileHideDescriptions,
  saveScrollbarPreferences,
} from '../services/scrollbarPreferences';
import {
  LAST_LAYOUT_UPDATED_EVENT,
  LastLayoutSnapshot,
  clearLastLayoutSnapshot,
  isAutoRestoreLastLayoutEnabled,
  loadLastLayoutSnapshot,
  patchLastLayoutSnapshot,
  setAutoRestoreLastLayoutEnabled,
} from '../services/lastLayoutPersistence';
import {
  apiDownloadHqCodeOnlyZip,
  apiDownloadHqGasCode,
  apiDownloadHqGitHubPartZip,
  apiDownloadHqProjectZip,
} from '../services/confidentialApiClient';
import { loadBreakfastPosCustomTexts } from '../services/breakfastPosEngine';

interface SubNavItem {
  id: string;
  label: string;
}

interface MobileSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession | null;
  lockedPortalRole?: AuthSession['role'] | null;
  navItems?: NavItem[];
  subNavItems?: SubNavItem[];
  currentTab?: string;
  onSelectTab?: (tabId: string) => void;
  onLogout?: () => void;
  viewportMode: ViewportMode;
  isNativeFullscreen: boolean;
  onSelectViewportMode: (mode: ViewportMode) => void;
  fontPrefs: FontPreferences;
  onChangeFontPrefs: (next: FontPreferences) => void;
  onOpenShareModal?: () => void;
  onOpenDeployModal?: () => void;
  onOpenBreakfastSystem?: () => void;
  onOpenHairSalonSystem?: () => void;
  onOpenLightBoxStudio?: () => void;
  onOpenLiveMall?: () => void;
  onOpenBoardroom?: () => void;
  onOpenStageHost?: (tab?: 'ceremony' | 'gala' | 'karaoke') => void;
  onOpenAiResearch?: () => void;
  onOpenCivicOffice?: () => void;
  onOpenThemedPavilions?: (pavilion?: 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium') => void;
  onOpenGreetingCards?: () => void;
  onOpenFamilyErp?: () => void;
}

const ROLE_TITLES: Record<AuthSession['role'], string> = {
  HQ_STAFF: '總部工作人員系統',
  MEMBER: '一般會員系統',
  STORE: '營業店系統',
  CENTER: '教育中心系統',
};

const VIEWPORT_OPTIONS: Array<{
  id: ViewportMode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'desktop', label: '桌機板', Icon: Monitor },
  { id: 'tablet', label: '平板', Icon: Tablet },
  { id: 'laptop', label: '手提版', Icon: Laptop },
  { id: 'mobile', label: '手機板', Icon: Smartphone },
  { id: 'fullscreen', label: '全螢幕', Icon: Maximize2 },
];

export const MobileSettingsDrawer: React.FC<MobileSettingsDrawerProps> = ({
  isOpen,
  onClose,
  session,
  lockedPortalRole = null,
  navItems = [],
  subNavItems = [],
  currentTab,
  onSelectTab,
  onLogout,
  viewportMode,
  isNativeFullscreen,
  onSelectViewportMode,
  fontPrefs,
  onChangeFontPrefs,
  onOpenShareModal,
  onOpenDeployModal,
  onOpenBreakfastSystem,
  onOpenHairSalonSystem,
  onOpenLightBoxStudio,
  onOpenLiveMall,
  onOpenBoardroom,
  onOpenStageHost,
  onOpenAiResearch,
  onOpenCivicOffice,
  onOpenThemedPavilions,
  onOpenGreetingCards,
  onOpenFamilyErp,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const [scrollbarPrefs, setScrollbarPrefs] = useState<ScrollbarPreferences>(() =>
    loadScrollbarPreferences()
  );
  const [mobileHideDesc, setMobileHideDesc] = useState<boolean>(() =>
    loadMobileHideDescriptions()
  );

  useEffect(() => {
    const onScrollbarUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ScrollbarPreferences>).detail;
      if (detail) {
        setScrollbarPrefs(detail);
      }
    };
    const onMobileHideDescUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setMobileHideDesc(detail);
      }
    };
    window.addEventListener(SCROLLBAR_UPDATED_EVENT, onScrollbarUpdated);
    window.addEventListener(MOBILE_HIDE_DESC_UPDATED_EVENT, onMobileHideDescUpdated);
    return () => {
      window.removeEventListener(SCROLLBAR_UPDATED_EVENT, onScrollbarUpdated);
      window.removeEventListener(MOBILE_HIDE_DESC_UPDATED_EVENT, onMobileHideDescUpdated);
    };
  }, []);

  const updateScrollbarPrefs = (next: ScrollbarPreferences) => {
    setScrollbarPrefs(next);
    saveScrollbarPreferences(next);
  };

  const handleToggleMobileHideDesc = () => {
    const next = !mobileHideDesc;
    setMobileHideDesc(next);
    saveMobileHideDescriptions(next);
  };

  const [autoRestoreEnabled, setAutoRestoreEnabled] = useState<boolean>(() =>
    isAutoRestoreLastLayoutEnabled()
  );
  const [lastLayoutSnap, setLastLayoutSnap] = useState<LastLayoutSnapshot | null>(() =>
    loadLastLayoutSnapshot()
  );
  const [savedNowNotice, setSavedNowNotice] = useState(false);
  const [gsDownloading, setGsDownloading] = useState(false);
  const [drawerZipBusy, setDrawerZipBusy] = useState<'full' | 'codeonly' | 'p1' | 'p2' | 'p3a' | 'p3b' | null>(null);
  const [drawerZipPct, setDrawerZipPct] = useState<number>(0);
  const [gsStatusMsg, setGsStatusMsg] = useState<string | null>(null);
  const [copiedDownloadUrl, setCopiedDownloadUrl] = useState(false);
  const [readyDownload, setReadyDownload] = useState<{
    url: string;
    fullUrl?: string;
    filename: string;
    sizeLabel: string;
    isDirectHttp: boolean;
  } | null>(null);

  const handleCopyReadyUrl = async () => {
    const target = readyDownload?.fullUrl || readyDownload?.url;
    if (!target || target.startsWith('blob:')) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopiedDownloadUrl(true);
      window.setTimeout(() => setCopiedDownloadUrl(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownloadLatestGs = async () => {
    if (gsDownloading || drawerZipBusy) return;
    setGsDownloading(true);
    setGsStatusMsg(null);
    setReadyDownload(null);
    const res = await apiDownloadHqGasCode();
    setGsDownloading(false);
    if (res.ok) {
      const kbText = res.bytes ? `${Math.round(res.bytes / 1024)} KB` : '約 150 KB';
      setGsStatusMsg('已產生 Code-v4.0.gs 直連下載連結（15 分鐘有效）！');
      const url = res.directUrl || res.blobUrl;
      if (url) {
        setReadyDownload({
          url,
          fullUrl: res.fullUrl,
          filename: res.filename || 'Code-v4.0.gs',
          sizeLabel: kbText,
          isDirectHttp: Boolean(res.directUrl),
        });
      }
    } else {
      setGsStatusMsg(res.error || '請登入總部授權帳號後下載 Code-v4.0.gs');
    }
  };

  const handleDownloadDrawerCodeOnly = async () => {
    if (gsDownloading || drawerZipBusy) return;
    setDrawerZipBusy('codeonly');
    setGsStatusMsg(null);
    setReadyDownload(null);
    const res = await apiDownloadHqCodeOnlyZip();
    setDrawerZipBusy(null);
    if (res.ok) {
      setGsStatusMsg('已產生「純代碼完整包＋Code-v4.0.gs」直連下載（約 1.6 MB，15 分鐘有效）！');
      const url = res.directUrl || res.blobUrl;
      if (url && res.filename) {
        setReadyDownload({
          url,
          fullUrl: res.fullUrl,
          filename: res.filename,
          sizeLabel: '約 1.6 MB',
          isDirectHttp: Boolean(res.directUrl),
        });
      }
    } else {
      setGsStatusMsg(res.error || '下載純代碼完整包失敗');
    }
  };

  const handleDownloadDrawerPart = async (part: 1 | 2 | '3a' | '3b') => {
    if (gsDownloading || drawerZipBusy) return;
    const key = part === 1 ? 'p1' : part === 2 ? 'p2' : part === '3a' ? 'p3a' : 'p3b';
    setDrawerZipBusy(key);
    setDrawerZipPct(0);
    setGsStatusMsg(null);
    setReadyDownload(null);
    const res = await apiDownloadHqGitHubPartZip(part, (p) => setDrawerZipPct(p.percent));
    setDrawerZipBusy(null);
    setDrawerZipPct(0);
    if (res.ok) {
      const partLabel = part === '3a' ? '3A（圖片上）' : part === '3b' ? '3B（圖片下）' : String(part);
      const sizeHint =
        part === 1
          ? '約 0.8 MB'
          : part === 2
            ? '約 0.8 MB'
            : '約 19 MB';
      setGsStatusMsg(`已產生 GitHub Part ${partLabel} 直連下載連結（15 分鐘有效）！`);
      const url = res.directUrl || res.blobUrl;
      if (url && res.filename) {
        setReadyDownload({
          url,
          fullUrl: res.fullUrl,
          filename: res.filename,
          sizeLabel: sizeHint,
          isDirectHttp: Boolean(res.directUrl),
        });
      }
    } else {
      setGsStatusMsg(res.error || `下載 GitHub Part ${part} 失敗`);
    }
  };

  const handleDownloadDrawerFullZip = async () => {
    if (gsDownloading || drawerZipBusy) return;
    setDrawerZipBusy('full');
    setDrawerZipPct(0);
    setGsStatusMsg(null);
    setReadyDownload(null);
    const res = await apiDownloadHqProjectZip((p) => setDrawerZipPct(p.percent));
    setDrawerZipBusy(null);
    setDrawerZipPct(0);
    if (res.ok) {
      const mbText = res.totalBytes ? `${(res.totalBytes / 1024 / 1024).toFixed(1)} MB` : '';
      setGsStatusMsg(`已打包完成完整含圖版 (${res.fileCount ?? ''}檔${mbText ? `・${mbText}` : ''})！`);
      const url = res.directUrl || res.blobUrl;
      if (url && res.filename) {
        setReadyDownload({
          url,
          fullUrl: res.fullUrl,
          filename: res.filename,
          sizeLabel: mbText,
          isDirectHttp: Boolean(res.directUrl),
        });
      }
    } else {
      setGsStatusMsg(res.error || '下載完整壓縮版失敗');
    }
  };

  useEffect(() => {
    const syncLastLayout = () => {
      setAutoRestoreEnabled(isAutoRestoreLastLayoutEnabled());
      setLastLayoutSnap(loadLastLayoutSnapshot());
    };
    syncLastLayout();
    window.addEventListener(LAST_LAYOUT_UPDATED_EVENT, syncLastLayout);
    return () => window.removeEventListener(LAST_LAYOUT_UPDATED_EVENT, syncLastLayout);
  }, [isOpen]);

  const handleToggleAutoRestore = () => {
    const next = !autoRestoreEnabled;
    setAutoRestoreEnabled(next);
    setAutoRestoreLastLayoutEnabled(next);
  };

  const handleSaveLayoutNow = () => {
    const scrollY = typeof window !== 'undefined' ? Math.max(0, Math.round(window.scrollY || 0)) : 0;
    const updated = patchLastLayoutSnapshot({
      viewportMode,
      scrollY,
    });
    setLastLayoutSnap(updated);
    setSavedNowNotice(true);
    window.setTimeout(() => setSavedNowNotice(false), 2200);
  };

  const handleClearSavedLayout = () => {
    clearLastLayoutSnapshot();
    setLastLayoutSnap(null);
  };

  const handleNavClick = (tabId: string) => {
    onSelectTab?.(tabId);
    onClose();
  };

  const handleViewportClick = (nextMode: ViewportMode) => {
    onSelectViewportMode(nextMode);
    if (nextMode !== 'mobile') {
      onClose();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[70] transition-opacity duration-200 ${
        isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop Scrim */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs"
      />

      {/* Left Slide-Out Drawer Panel */}
      <aside
        role="dialog"
        aria-modal={isOpen}
        aria-label="手機功能與設定抽屜選單"
        className={`absolute inset-y-0 left-0 w-[296px] max-w-[86%] bg-slate-900 border-r border-slate-800 shadow-2xl flex flex-col transform transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="px-4 h-14 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
              <Network className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-100 truncate">
                {session?.role === 'HQ_STAFF' ? '產銷合一 SaaS ERP' : '企業智能雲端平台'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {session ? ROLE_TITLES[session.role] : '功能與顯示設定'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉側邊抽屜"
            className="min-w-[40px] min-h-[40px] rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {/* Section 1: Identity & Primary Navigation (when logged in) */}
          {session && (
            <div className="space-y-3">
              <div className="px-3 py-2.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {session.displayName}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                    {session.userId}
                  </div>
                </div>
                {lockedPortalRole && (
                  <span className="text-[11px] text-indigo-300 font-medium shrink-0">專屬入口</span>
                )}
              </div>

              {navItems.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-slate-400 px-1 pb-1">
                    主功能導覽
                  </div>
                  {navItems.map((item) => {
                    const isActive =
                      currentTab === item.id ||
                      (item.matchTabs ? item.matchTabs.includes(currentTab || '') : false);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-left text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-indigo-600 text-white font-semibold'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-indigo-200' : 'text-slate-500'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {subNavItems.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-800/80">
                  <div className="text-[11px] font-semibold text-slate-400 px-1 pb-1">
                    目前分區細項
                  </div>
                  {subNavItems.map((st) => {
                    const isActive = currentTab === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleNavClick(st.id)}
                        className={`w-full min-h-[40px] px-3 py-1.5 rounded-lg text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-slate-800 text-indigo-300 font-semibold border border-indigo-500/40'
                            : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{st.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Section 2: Display Device / Viewport Switcher */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold text-slate-400 px-1">
              版面與顯示裝置切換
            </div>
            <div className="grid grid-cols-2 gap-2">
              {VIEWPORT_OPTIONS.map((opt) => {
                const isActive = viewportMode === opt.id;
                const IconComp =
                  opt.id === 'fullscreen' && (isActive || isNativeFullscreen)
                    ? Minimize2
                    : opt.Icon;
                const buttonLabel =
                  opt.id === 'fullscreen' && isActive ? '退出全螢幕' : opt.label;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleViewportClick(opt.id)}
                    aria-pressed={isActive}
                    className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isActive
                        ? opt.id === 'fullscreen'
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-indigo-600 text-white font-semibold'
                        : 'bg-slate-950/70 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{buttonLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Font Family & Font Size */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold text-slate-400 px-1">
              字體與字級設定
            </div>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-300">
                <Type className="w-3.5 h-3.5 text-indigo-400" />
                <span>系統字體</span>
              </span>
              <select
                aria-label="選擇系統字體"
                value={fontPrefs.family}
                onChange={(e) =>
                  onChangeFontPrefs({
                    ...fontPrefs,
                    family: e.target.value as FontFamilyKey,
                  })
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none cursor-pointer"
              >
                {FONT_FAMILY_OPTIONS.map((opt) => (
                  <option
                    key={opt.key}
                    value={opt.key}
                    style={{ fontFamily: opt.cssFamily }}
                    className="bg-slate-900 text-slate-100"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-300">
                <ALargeSmall className="w-3.5 h-3.5 text-emerald-400" />
                <span>字體大小</span>
              </span>
              <select
                aria-label="選擇字體大小"
                value={String(fontPrefs.sizePx)}
                onChange={(e) =>
                  onChangeFontPrefs({
                    ...fontPrefs,
                    sizePx: Number(e.target.value) || 16,
                  })
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none cursor-pointer"
              >
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <option
                    key={opt.px}
                    value={String(opt.px)}
                    className="bg-slate-900 text-slate-100"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Section 3B: Age-Inclusive Scrollbar Size & Color Controls (老中青適用滾動條調控) */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span>滾動條大小與顏色（老中青適用）</span>
              </span>
              <button
                type="button"
                onClick={() => updateScrollbarPrefs({ ...DEFAULT_SCROLLBAR_PREFERENCES })}
                title="重設滾動條為預設值"
                className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>重設</span>
              </button>
            </div>

            {/* 4-Stage Age Presets (青年 / 中年 / 舒適 / 長輩) */}
            <div className="grid grid-cols-2 gap-1.5">
              {SCROLLBAR_SIZE_PRESETS.map((preset) => {
                const isActive = scrollbarPrefs.sizePx === preset.sizePx;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      updateScrollbarPrefs({
                        ...scrollbarPrefs,
                        sizePx: preset.sizePx,
                      })
                    }
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-400 text-white font-bold shadow-xs'
                        : 'bg-slate-950/75 hover:bg-slate-800 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{preset.shortLabel}</div>
                    <div
                      className={`ais-mobile-hide-desc text-[10px] leading-tight mt-0.5 ${
                        isActive ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {preset.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Fine-Grained Thickness Slider (6px ~ 26px) */}
            <div className="px-2.5 py-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">滾動條粗細微調</span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  {scrollbarPrefs.sizePx} px
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={26}
                step={1}
                aria-label="調整滾動條粗細（像素）"
                value={scrollbarPrefs.sizePx}
                onChange={(e) =>
                  updateScrollbarPrefs({
                    ...scrollbarPrefs,
                    sizePx: Number(e.target.value) || 12,
                  })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>細 6px</span>
                <span>標準 12px</span>
                <span>寬 18px</span>
                <span>特寬 26px</span>
              </div>
            </div>

            {/* High-Contrast Color Swatches + Custom Color Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs px-0.5">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-sky-400" />
                  <span>滾動條顏色</span>
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer">
                  <span>自訂色</span>
                  <input
                    type="color"
                    aria-label="自訂滾動條顏色"
                    value={scrollbarPrefs.thumbColor}
                    onChange={(e) =>
                      updateScrollbarPrefs(
                        buildCustomScrollbarColorPrefs(scrollbarPrefs, e.target.value)
                      )
                    }
                    className="w-6 h-6 rounded border border-slate-600 bg-transparent cursor-pointer p-0"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {SCROLLBAR_COLOR_PRESETS.map((c) => {
                  const isActive = scrollbarPrefs.colorKey === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() =>
                        updateScrollbarPrefs({
                          ...scrollbarPrefs,
                          colorKey: c.key,
                          thumbColor: c.thumbColor,
                          thumbHoverColor: c.thumbHoverColor,
                          trackColor: c.trackColor,
                        })
                      }
                      className={`h-8 px-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-slate-800 border-white text-white shadow-xs'
                          : 'bg-slate-950/75 hover:bg-slate-800 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/50 shrink-0"
                        style={{ backgroundColor: c.thumbColor }}
                      />
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Interactive Scrollbar Preview Box */}
            <div className="ais-mobile-hide-desc rounded-lg bg-slate-950 border border-slate-800 p-2 space-y-1">
              <div className="text-[10px] font-semibold text-slate-400">
                即時試拉預覽（拖曳右側滾動條體驗手感）
              </div>
              <div className="h-16 overflow-y-auto pr-1 rounded bg-slate-900/90 border border-slate-800 p-2 text-[11px] text-slate-300 leading-relaxed">
                <p>第 1 行：青年可選 8px 精簡俐落。</p>
                <p>第 2 行：中年建議 12px～16px 清晰順手。</p>
                <p>第 3 行：樂齡長輩推薦 22px 搭配暖陽琥珀或黑黃高對比。</p>
                <p>第 4 行：設定會自動套用至全站所有頁面與浮貼照片卡片！</p>
              </div>
            </div>
          </div>

          {/* Section 3B-2: 手機版隱藏說明文字（樂齡清晰極簡模式） */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>手機版隱藏說明（樂齡清晰）</span>
              </div>
              <button
                type="button"
                onClick={handleToggleMobileHideDesc}
                className={`h-7 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer border shrink-0 ${
                  mobileHideDesc
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-800 border-slate-600 text-slate-200'
                }`}
              >
                {mobileHideDesc ? '已隱藏說明' : '顯示說明'}
              </button>
            </div>
            <div className="ais-mobile-hide-desc text-[11px] text-slate-400 px-1 leading-snug">
              手機版自動隱藏冗長說明與提示段落，只保留大字標題、照片圖卡與按鈕，長輩操作更清楚。
            </div>
          </div>

          {/* Section 3C: 關機自動儲存最後版面・開機自動開啟最後版面 */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Power className="w-3.5 h-3.5 text-emerald-400" />
                <span>關機自動儲存・開機開啟最後版面</span>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoRestore}
                className={`h-6 px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer border ${
                  autoRestoreEnabled
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-800 border-slate-600 text-slate-300'
                }`}
              >
                {autoRestoreEnabled ? '已啟用' : '已關閉'}
              </button>
            </div>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-2.5 space-y-2">
              <div className="ais-mobile-hide-desc text-[11px] text-slate-300 leading-snug">
                系統於切換頁面或關機／關閉視窗時自動儲存目前版面、所在獨立系統與捲動位置，下次開機直接回到最後版面。
              </div>
              <div className="px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px] text-emerald-300 font-semibold truncate">
                目前記憶版面：{lastLayoutSnap?.label || '尚未建立（瀏覽中將自動儲存）'}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveLayoutNow}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savedNowNotice ? '已立即儲存目前版面！' : '立即儲存目前版面'}</span>
                </button>
                {lastLayoutSnap && (
                  <button
                    type="button"
                    onClick={handleClearSavedLayout}
                    title="清除記憶版面並恢復預設開機畫面"
                    className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>重設</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Industry System & Share/Deploy Quick Actions */}
          {(onOpenFamilyErp || onOpenGreetingCards || onOpenThemedPavilions || onOpenCivicOffice || onOpenAiResearch || onOpenStageHost || onOpenBoardroom || onOpenLiveMall || onOpenBreakfastSystem || onOpenHairSalonSystem || onOpenLightBoxStudio || onOpenShareModal || onOpenDeployModal) && (
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="text-[11px] font-semibold text-slate-400 px-1">
                獨立專業版模組與工具
              </div>
              {onOpenFamilyErp && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFamilyErp();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-[#0D2B24] hover:bg-[#123B31] text-emerald-50 border border-emerald-400/65 transition-colors cursor-pointer"
                >
                  <Wallet className="w-4 h-4 shrink-0 text-emerald-300" />
                  <span>家庭收支明細與進銷存（30天體驗·月租300元）</span>
                </button>
              )}
              {onOpenGreetingCards && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGreetingCards();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-[#262015] hover:bg-[#332A1B] text-[#FAF3E0] border border-[#E5B85B]/65 transition-colors cursor-pointer"
                >
                  <HeartHandshake className="w-4 h-4 shrink-0 text-[#E5B85B]" />
                  <span>親友節慶關懷照片圖卡（30天體驗·月租100元）</span>
                </button>
              )}
              {onOpenThemedPavilions && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenThemedPavilions('sports');
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-amber-950/60 hover:bg-amber-900/60 text-amber-100 border border-amber-500/55 transition-colors cursor-pointer"
                >
                  <Trophy className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>五大特色主題直播館（球賽・藝人・植寵水族）</span>
                </button>
              )}
              {onOpenCivicOffice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCivicOffice();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-100 border border-emerald-500/55 transition-colors cursor-pointer"
                >
                  <Landmark className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>立委・議員・里長・鄰長｜政務選服系統</span>
                </button>
              )}
              {onOpenAiResearch && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiResearch();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-sky-950/60 hover:bg-sky-900/60 text-sky-100 border border-sky-500/55 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 shrink-0 text-sky-400" />
                  <span>AI 專業專題資料文件搜尋</span>
                </button>
              )}
              {onOpenStageHost && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStageHost('ceremony');
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-rose-950/60 hover:bg-rose-900/60 text-rose-100 border border-rose-500/55 transition-colors cursor-pointer"
                  >
                    <Mic className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>婚喪喜慶・晚會主持・卡拉OK系統</span>
                  </button>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStageHost('ceremony');
                      }}
                      className="min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
                    >
                      大會主持
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStageHost('gala');
                      }}
                      className="min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-amber-200 border border-slate-700 cursor-pointer"
                    >
                      晚會摸彩
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStageHost('karaoke');
                      }}
                      className="min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-cyan-200 border border-slate-700 cursor-pointer"
                    >
                      卡拉OK
                    </button>
                  </div>
                </div>
              )}
              {onOpenBoardroom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBoardroom();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-100 border border-indigo-500/55 transition-colors cursor-pointer"
                >
                  <Video className="w-4 h-4 shrink-0 text-indigo-400" />
                  <span>企業高管 AI 會議室｜月租專業版</span>
                </button>
              )}
              {onOpenBreakfastSystem && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBreakfastSystem();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-200 border border-amber-500/50 transition-colors cursor-pointer"
                >
                  <UtensilsCrossed className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{loadBreakfastPosCustomTexts().systemTitle}｜獨立模組專業版</span>
                </button>
              )}
              {onOpenLiveMall && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLiveMall();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-[#1B1915] hover:bg-[#26221B] text-[#F4F1EA] border border-[#D4A553]/70 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4 shrink-0 text-[#D4A553]" />
                  <span>雲端星光百貨｜線上直播專櫃大廳</span>
                </button>
              )}
              {onOpenLightBoxStudio && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLightBoxStudio();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-[#15181F] hover:bg-[#1E232D] text-[#F3F4F6] border border-[#E5A93B]/60 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0 text-[#E5A93B]" />
                  <span>光匣｜專業拍照與錄影</span>
                </button>
              )}
              {onOpenHairSalonSystem && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHairSalonSystem();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-amber-600/15 hover:bg-amber-600/25 text-amber-100 border border-amber-500/40 transition-colors cursor-pointer"
                >
                  <Scissors className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>美髮沙龍 POS 智慧系統</span>
                </button>
              )}
              {onOpenShareModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShareModal();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-sky-600/15 hover:bg-sky-600/25 text-sky-300 border border-sky-500/40 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>分享連結與 QR Code</span>
                </button>
              )}
              {onOpenDeployModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDeployModal();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2.5 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/40 transition-colors cursor-pointer"
                >
                  <Rocket className="w-4 h-4 shrink-0" />
                  <span>部署發布與試算表同步</span>
                </button>
              )}
              {session?.role === 'HQ_STAFF' && (
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <div className="text-[11px] font-semibold text-cyan-300 px-1">
                    完整最新代碼壓縮下載（直連回本機・含 .gs）
                  </div>
                  <button
                    type="button"
                    disabled={gsDownloading || drawerZipBusy !== null}
                    onClick={handleDownloadDrawerCodeOnly}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg text-xs font-black font-sans flex items-center justify-center gap-2 bg-[#fde68a] hover:bg-[#fcd34d] text-[#000000] border-2 border-[#b45309] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Download className={`w-4 h-4 text-[#000000] shrink-0 ${drawerZipBusy === 'codeonly' ? 'animate-bounce' : ''}`} />
                    <span>
                      {drawerZipBusy === 'codeonly'
                        ? '建立直連下載中...'
                        : '純代碼整包 ZIP（含 Code-v4.0.gs・1.6MB）'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={gsDownloading || drawerZipBusy !== null}
                    onClick={handleDownloadLatestGs}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/70 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Code2 className={`w-4 h-4 shrink-0 ${gsDownloading ? 'animate-bounce' : ''}`} />
                    <span>{gsDownloading ? '建立直連下載中...' : '下載完整最新 Code-v4.0.gs'}</span>
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={gsDownloading || drawerZipBusy !== null}
                      onClick={() => handleDownloadDrawerPart(1)}
                      className="min-h-[38px] px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-400/60 cursor-pointer disabled:opacity-60"
                    >
                      <Download className={`w-3.5 h-3.5 shrink-0 ${drawerZipBusy === 'p1' ? 'animate-bounce' : ''}`} />
                      <span>{drawerZipBusy === 'p1' ? '建立中...' : 'Part 1 (程式+.gs)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={gsDownloading || drawerZipBusy !== null}
                      onClick={() => handleDownloadDrawerPart(2)}
                      className="min-h-[38px] px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white border border-teal-400/60 cursor-pointer disabled:opacity-60"
                    >
                      <Download className={`w-3.5 h-3.5 shrink-0 ${drawerZipBusy === 'p2' ? 'animate-bounce' : ''}`} />
                      <span>{drawerZipBusy === 'p2' ? '建立中...' : 'Part 2 (模組)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={gsDownloading || drawerZipBusy !== null}
                      onClick={() => handleDownloadDrawerPart('3a')}
                      className="min-h-[38px] px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white border border-violet-400/60 cursor-pointer disabled:opacity-60"
                    >
                      <Download className={`w-3.5 h-3.5 shrink-0 ${drawerZipBusy === 'p3a' ? 'animate-bounce' : ''}`} />
                      <span>{drawerZipBusy === 'p3a' ? '建立中...' : 'Part 3A (圖片上)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={gsDownloading || drawerZipBusy !== null}
                      onClick={() => handleDownloadDrawerPart('3b')}
                      className="min-h-[38px] px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/60 cursor-pointer disabled:opacity-60"
                    >
                      <Download className={`w-3.5 h-3.5 shrink-0 ${drawerZipBusy === 'p3b' ? 'animate-bounce' : ''}`} />
                      <span>{drawerZipBusy === 'p3b' ? '建立中...' : 'Part 3B (圖片下)'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={gsDownloading || drawerZipBusy !== null}
                    onClick={handleDownloadDrawerFullZip}
                    className="w-full min-h-[38px] px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 bg-sky-700 hover:bg-sky-600 text-white border border-sky-400/60 cursor-pointer disabled:opacity-60"
                  >
                    <Download className={`w-3.5 h-3.5 shrink-0 ${drawerZipBusy === 'full' ? 'animate-bounce' : ''}`} />
                    <span>
                      {drawerZipBusy === 'full'
                        ? drawerZipPct > 0
                          ? `下載中 ${drawerZipPct}%`
                          : '打包中...'
                        : '完整含圖整包 ZIP (39 MB)'}
                    </span>
                  </button>
                  {gsStatusMsg && (
                    <div className="px-2.5 py-2 rounded-lg bg-slate-950 border border-emerald-500/40 text-[11px] text-emerald-300 font-semibold space-y-2">
                      <div>{gsStatusMsg}</div>
                      {readyDownload && (
                        <div className="space-y-1.5">
                          <a
                            href={readyDownload.url}
                            download={readyDownload.filename}
                            target={readyDownload.isDirectHttp ? '_blank' : undefined}
                            rel={readyDownload.isDirectHttp ? 'noopener noreferrer' : 'noopener'}
                            className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs font-black font-sans flex items-center justify-center gap-1.5 no-underline transition-colors"
                          >
                            <Download className="w-4 h-4 text-[#000000] shrink-0" />
                            <span className="truncate">
                              點此直連下載回本機：{readyDownload.filename}
                              {readyDownload.sizeLabel ? ` (${readyDownload.sizeLabel})` : ''}
                            </span>
                          </a>
                          {readyDownload.isDirectHttp && readyDownload.fullUrl && (
                            <button
                              type="button"
                              onClick={handleCopyReadyUrl}
                              className="w-full min-h-[34px] px-3 py-1.5 rounded-lg bg-[#ffffff] hover:bg-[#f1f5f9] border-2 border-[#059669] text-[#000000] text-[11px] font-black font-sans flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#000000] shrink-0" />
                              <span>
                                {copiedDownloadUrl
                                  ? '已複製！請貼到瀏覽器網址列即下載'
                                  : '複製直連下載網址（貼到瀏覽器即存本機）'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  {typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 no-underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>在獨立瀏覽器新分頁開啟（解除預覽框下載限制）</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer: Logout (when logged in) */}
        {session && onLogout && (
          <div className="p-4 border-t border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-400" />
              <span>{lockedPortalRole ? '切換帳號 / 登出' : '切換身分 / 登出'}</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
