/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Search, ShoppingBag, X, Layers, Menu } from 'lucide-react';
import type { AuthSession } from '../types/erp';
import { erpEngine } from '../services/erpEngine';
import {
  ORDERABLE_SOFTWARE_CATALOG,
  getMemberModuleSubscriptions,
} from '../services/memberFiveStarConfig';
import {
  notifyNodesUpdated,
  syncMemberPurchasedProductsToNodes,
} from '../services/softwareNodeSync';
import { SALON_HERO_COVER_PHOTO } from '../services/hairSalonPosPhotos';
import { resolveAiModuleCoverImage } from './MemberAiMenuCardGrid';
import { SoftwareOrderSystemView } from './SoftwareOrderSystemView';
import { FloatingAiProductCardsPanel } from './FloatingAiProductCardsPanel';
import type { FloatingAiProductCardData } from '../services/floatingAiCardStore';

export interface GlobalAiFloatingCardLauncherProps {
  /** Active on every page EXCEPT when MemberFiveStarWorkspace's own floating card panel is mounted */
  enabled: boolean;
  session: AuthSession | null;
  isOnFamilyErp?: boolean;
  onOpenSettingsDrawer: () => void;
  onJumpToWorkspaceSys: (sysKey: string) => void;
  onOpenBookingSystem: () => void;
  onOpenFamilyErp: () => void;
  onOpenBreakfastSystem: () => void;
  onOpenHairSalonSystem: () => void;
  onOpenBoardroom: () => void;
  onOpenGreetingCards: () => void;
  onOpenLightBoxStudio: () => void;
  onOpenThemedPavilions: () => void;
  onOpenCivicOffice: () => void;
  onOpenAiResearch: () => void;
  onOpenStageHost: () => void;
  onOpenSoftwareOrder: () => void;
  onOpenFamily13CatCard?: () => void;
  onRefreshStats?: () => void;
}

type FloatingProductCard = FloatingAiProductCardData;

export const GlobalAiFloatingCardLauncher: React.FC<GlobalAiFloatingCardLauncherProps> = ({
  enabled,
  session,
  isOnFamilyErp = false,
  onOpenSettingsDrawer,
  onJumpToWorkspaceSys,
  onOpenBookingSystem,
  onOpenFamilyErp,
  onOpenBreakfastSystem,
  onOpenHairSalonSystem,
  onOpenBoardroom,
  onOpenGreetingCards,
  onOpenLightBoxStudio,
  onOpenThemedPavilions,
  onOpenCivicOffice,
  onOpenAiResearch,
  onOpenStageHost,
  onOpenSoftwareOrder,
  onOpenFamily13CatCard,
  onRefreshStats,
}) => {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [orderStoreOpen, setOrderStoreOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiBlockFloatingMenuOpen, setAiBlockFloatingMenuOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const floatingBodyHostRef = useRef<HTMLDivElement | null>(null);
  const tapTimestampsRef = useRef<number[]>([]);

  // Close when disabled (e.g. switched back into MemberFiveStarWorkspace which has its own panel)
  useEffect(() => {
    if (!enabled && open) {
      setOpen(false);
      setOrderStoreOpen(false);
      setMobileMenuOpen(false);
      setAiBlockFloatingMenuOpen(false);
    }
  }, [enabled, open]);

  useEffect(() => {
    if (!open) {
      if (mobileMenuOpen) setMobileMenuOpen(false);
      if (aiBlockFloatingMenuOpen) setAiBlockFloatingMenuOpen(false);
    }
  }, [open, mobileMenuOpen, aiBlockFloatingMenuOpen]);

  // Esc key closes inner overlays first, then floating photo-card dialog
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (aiBlockFloatingMenuOpen) {
          setAiBlockFloatingMenuOpen(false);
          return;
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          return;
        }
        if (orderStoreOpen) {
          setOrderStoreOpen(false);
          return;
        }
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, aiBlockFloatingMenuOpen, mobileMenuOpen, orderStoreOpen]);

  // Global triple-click / triple-tap on any blank area across EVERY page summons the floating photo-card panel
  useEffect(() => {
    if (!enabled) return;
    const handleGlobalClick = (ev: MouseEvent) => {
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
      const recent = tapTimestampsRef.current.filter((ts) => now - ts <= 1000);
      recent.push(now);
      if (recent.length >= 3) {
        tapTimestampsRef.current = [];
        try {
          window.getSelection()?.removeAllRanges();
        } catch {
          // Ignore selection clear errors
        }
        setRefreshTick((n) => n + 1);
        setOpen((prev) => !prev);
      } else {
        tapTimestampsRef.current = recent;
      }
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [enabled]);

  const memberMid = session?.role === 'MEMBER' ? session.userId : '';

  const productCards = useMemo<FloatingProductCard[]>(() => {
    void refreshTick;
    const member = memberMid ? erpEngine.getMemberById(memberMid) : undefined;
    const bookingProfile = memberMid ? erpEngine.getBookingProfile(memberMid) : undefined;
    const memberSubs = memberMid
      ? getMemberModuleSubscriptions(memberMid, member?.trialExpiresAt)
      : {};

    const calcRemainDays = (expiresAt?: string): number => {
      if (!expiresAt) return 30;
      const diff = new Date(expiresAt).getTime() - Date.now();
      return Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)));
    };

    const subscribedCatalogCards: FloatingProductCard[] = memberMid
      ? ORDERABLE_SOFTWARE_CATALOG.flatMap((cat) => {
          if (cat.isBooking) {
            const bookingStatus = bookingProfile?.status || 'TRIAL_ACTIVE';
            const isPurchased = bookingStatus === 'ACTIVE_RENEWED';
            const isExpired = bookingStatus === 'EXPIRED_FROZEN';
            const expIso = bookingProfile?.expiresAt || member?.trialExpiresAt;
            const remainDays = calcRemainDays(expIso);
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
                  ? '已過期・可查詢'
                  : isPurchased
                    ? '正式版'
                    : `剩 ${remainDays} 天`,
                statusType: isExpired ? 'expired' : isPurchased ? 'purchased' : 'trial',
                imageUrl: resolveAiModuleCoverImage(cat.key),
                expiresAt: expIso,
                moduleKey: cat.key,
                onClick: () => {
                  setOpen(false);
                  onOpenBookingSystem();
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
          const targetSysKey = cat.key === 'TODO' ? 'TODO_BOARD' : `${cat.key}_M`;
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
                ? '已過期・可查詢'
                : isPurchased
                  ? '正式版'
                  : `剩 ${remainDays} 天`,
              statusType: isExpired ? 'expired' : isPurchased ? 'purchased' : 'trial',
              imageUrl: resolveAiModuleCoverImage(cat.key),
              purchasedAt: sub.activatedAt,
              expiresAt: sub.expiresAt,
              moduleKey: cat.key,
              onClick: () => {
                setOpen(false);
                onJumpToWorkspaceSys(targetSysKey);
              },
            },
          ];
        })
      : [];

    const breakfastPurchased =
      member?.breakfastSystemStatus === 'APPROVED' && !member?.breakfastIsTrial;

    const standaloneCards: FloatingProductCard[] = [
      {
        id: 'standalone-family-erp',
        title: '家庭收支明細＆進銷存系統',
        desc: '13 大生活分類帳本、日用品進銷存與多維查詢',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '30天體驗・$300/月',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('GROCERY'),
        onClick: () => {
          setOpen(false);
          onOpenFamilyErp();
        },
      },
      {
        id: 'standalone-breakfast-pos',
        title: '早餐店 POS 智慧點餐系統',
        desc: '掃碼點餐、KDS 廚房出餐、結帳日結與原料進銷存',
        badgeLabel: breakfastPurchased ? '已購買・直達首頁' : '免費體驗中・直達首頁',
        priceTag: breakfastPurchased ? '正式版・已開通' : '30天體驗・$500/月',
        statusType: breakfastPurchased ? 'purchased' : 'trial',
        imageUrl: resolveAiModuleCoverImage('BREAKFAST'),
        onClick: () => {
          setOpen(false);
          onOpenBreakfastSystem();
        },
      },
      {
        id: 'standalone-hair-salon',
        title: '美髮沙龍 POS 智慧系統',
        desc: '髮長加價、現場工位、設計師業績與染膏 BOM',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '獨立系統首頁',
        statusType: 'trial',
        imageUrl: SALON_HERO_COVER_PHOTO,
        onClick: () => {
          setOpen(false);
          onOpenHairSalonSystem();
        },
      },
      {
        id: 'standalone-boardroom',
        title: '企業高管 AI 會議室',
        desc: '多人簡報、分組討論、即時逐字稿與 AI 紀要直寫 ERP',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '獨立系統首頁',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('ALL'),
        onClick: () => {
          setOpen(false);
          onOpenBoardroom();
        },
      },
      {
        id: 'standalone-greeting-cards',
        title: '親朋好友節慶關懷照片圖卡',
        desc: '早安晚安、生日與傳統節慶無浮水印高畫質圖卡',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '30天體驗・$100/月',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('EVENT'),
        onClick: () => {
          setOpen(false);
          onOpenGreetingCards();
        },
      },
      {
        id: 'standalone-lightbox',
        title: '光匣｜專業拍照與錄影',
        desc: '正中裁切比例、樂齡大字語音與時間戳離線媒體庫',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '獨立系統首頁',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('CONTACT'),
        onClick: () => {
          setOpen(false);
          onOpenLightBoxStudio();
        },
      },
      {
        id: 'standalone-themed-pavilions',
        title: '五大特色主題直播館',
        desc: '球賽冠名加油、街頭藝人打賞與植寵水族認養直播',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '5 大主題館',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('ELDER'),
        onClick: () => {
          setOpen(false);
          onOpenThemedPavilions();
        },
      },
      {
        id: 'standalone-civic-office',
        title: '立委・議員・里鄰長選服系統',
        desc: '選民陳情會勘、紅白帖跑攤、里鄰廣播與長輩關懷',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '6 大選服模組',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('TCM'),
        onClick: () => {
          setOpen(false);
          onOpenCivicOffice();
        },
      },
      {
        id: 'standalone-ai-research',
        title: 'AI 專業專題資料文件搜尋',
        desc: '即時網路檢索查證、引證來源與白皮書 Word 匯出',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: 'AI 專題庫',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('ALL'),
        onClick: () => {
          setOpen(false);
          onOpenAiResearch();
        },
      },
      {
        id: 'standalone-stage-host',
        title: '婚喪喜慶・晚會主持・卡拉OK',
        desc: '大字提詞機、互動摸彩抽獎機與手機掃碼點歌',
        badgeLabel: '免費體驗中・直達首頁',
        priceTag: '舞台娛樂',
        statusType: 'trial',
        imageUrl: resolveAiModuleCoverImage('EVENT'),
        onClick: () => {
          setOpen(false);
          onOpenStageHost();
        },
      },
    ];

    return [...standaloneCards, ...subscribedCatalogCards];
  }, [
    memberMid,
    refreshTick,
    onOpenBookingSystem,
    onJumpToWorkspaceSys,
    onOpenFamilyErp,
    onOpenBreakfastSystem,
    onOpenHairSalonSystem,
    onOpenBoardroom,
    onOpenGreetingCards,
    onOpenLightBoxStudio,
    onOpenThemedPavilions,
    onOpenCivicOffice,
    onOpenAiResearch,
    onOpenStageHost,
  ]);

  const normalizedQuery = searchTerm.trim().toLowerCase();

  if (!enabled || !open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          setOpen(false);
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
        {/* Header + Clickable AI 產品（已購買與免費體驗）Block + Always-Visible Three-Line Button [☰] (原上方 企業智能雲端平台・搜尋・AI 購買選單・隱藏 全數收納至三條線) */}
        <div className="shrink-0 px-3 sm:px-5 py-2.5 border-b border-[#cbd5e1] bg-white flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (orderStoreOpen) {
                setOrderStoreOpen(false);
                setAiBlockFloatingMenuOpen(true);
              } else {
                setAiBlockFloatingMenuOpen((v) => !v);
              }
            }}
            aria-expanded={aiBlockFloatingMenuOpen}
            title="按此區塊一下浮貼背板功能卡片（進入系統、購買／續約、置頂／前後移動、狀態篩選、新增補登、版面切換、隱藏），再按一下隱藏"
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
              任一頁面空白處連點 3 下喚出 · 按此區塊一下浮貼背板功能卡片、再按一下隱藏
            </div>
          </button>

          {/* Always-Visible Three-Line Menu Button [☰] */}
          <button
            type="button"
            onClick={() => {
              setAiBlockFloatingMenuOpen(false);
              setMobileMenuOpen((v) => !v);
            }}
            aria-label={
              mobileMenuOpen
                ? '關閉三條線功能選單'
                : '開啟三條線功能選單（企業智能雲端平台・功能與顯示設定、搜尋、AI 購買選單、隱藏）'
            }
            aria-expanded={mobileMenuOpen}
            title="三條線功能選單（企業智能雲端平台・功能與顯示設定、搜尋、AI 購買選單、隱藏）"
            className={`h-10 min-w-[44px] px-3 rounded-lg border-2 inline-flex items-center justify-center gap-1.5 text-sm font-extrabold whitespace-nowrap cursor-pointer shrink-0 shadow-sm transition-colors ${
              mobileMenuOpen
                ? 'bg-[#059669] hover:bg-[#047857] border-[#047857] text-white'
                : 'bg-[#0f172a] hover:bg-[#1e293b] border-[#334155] text-white'
            }`}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 text-white shrink-0" />
            ) : (
              <Menu className="w-5 h-5 text-white shrink-0" />
            )}
          </button>
        </div>

        {/* Expanded Three-Line Menu Panel (桌機／平板／手機共用：企業智能雲端平台・功能與顯示設定、搜尋、AI 購買選單、隱藏) */}
        {mobileMenuOpen && (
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
                  setMobileMenuOpen(false);
                  onOpenSettingsDrawer();
                }}
                className="col-span-2 sm:col-span-3 min-h-[46px] px-3.5 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] border-2 border-[#3730a3] text-white flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Monitor className="w-4 h-4 text-white shrink-0" />
                <span className="text-sm font-extrabold truncate">
                  {session?.role === 'HQ_STAFF'
                    ? '產銷合一 SaaS ERP・功能與顯示設定'
                    : '企業智能雲端平台・一般會員系統（功能與顯示設定）'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setOrderStoreOpen(false);
                  setSearchOpen((v) => !v);
                }}
                className={`min-h-[44px] px-3 rounded-xl border-2 text-sm flex items-center justify-center gap-2 cursor-pointer ${
                  searchOpen || normalizedQuery.length > 0
                    ? 'bg-[#0284c7] hover:bg-[#0369a1] border-[#0369a1] text-white font-extrabold'
                    : 'bg-white hover:bg-[#f1f5f9] border-[#94a3b8] text-black font-extrabold'
                }`}
              >
                <Search
                  className={`w-4 h-4 shrink-0 ${
                    searchOpen || normalizedQuery.length > 0 ? 'text-white' : 'text-black'
                  }`}
                />
                <span className="truncate">搜尋</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (memberMid) {
                    setOrderStoreOpen((v) => !v);
                  } else {
                    setOpen(false);
                    onOpenSoftwareOrder();
                  }
                }}
                className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                  orderStoreOpen
                    ? 'bg-[#047857] hover:bg-[#065f46] border-[#064e3b] text-white'
                    : 'bg-[#059669] hover:bg-[#047857] border-[#047857] text-white'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-white shrink-0" />
                <span className="truncate">{orderStoreOpen ? '返回照片卡片' : 'AI 購買選單'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setOpen(false);
                }}
                className="col-span-2 sm:col-span-1 min-h-[44px] px-3 rounded-xl bg-[#334155] hover:bg-[#1e293b] border-2 border-[#1e293b] text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4 text-white shrink-0" />
                <span>隱藏</span>
              </button>

              {isOnFamilyErp && onOpenFamily13CatCard && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setOpen(false);
                    onOpenFamily13CatCard();
                  }}
                  className="col-span-2 sm:col-span-3 min-h-[44px] px-3 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] border-2 border-[#0369a1] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-white shrink-0" />
                  <span>13 大生活分類浮貼卡</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Inline Search Bar */}
        {searchOpen && !orderStoreOpen && (
          <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-[#cbd5e1] bg-[#f8fafc] flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-lg bg-white border-2 border-[#0284c7] shadow-xs">
              <Search className="w-4 h-4 text-[#0284c7] shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜尋 AI 產品名稱或功能關鍵字..."
                autoFocus
                className="w-full bg-white text-black text-xs sm:text-sm font-bold focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="px-2 py-0.5 rounded bg-[#e2e8f0] hover:bg-[#cbd5e1] text-black text-[11px] font-extrabold cursor-pointer shrink-0"
                >
                  清除
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSearchOpen(false);
              }}
              className="h-9 px-3 rounded-lg bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
            >
              收合搜尋
            </button>
          </div>
        )}

        {/* Scrollable Card Area / In-Panel AI 購買選單 */}
        <div
          ref={floatingBodyHostRef}
          className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#f8fafc]"
        >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-smooth p-4 sm:p-5 bg-[#f8fafc] [scrollbar-gutter:stable]">
          {orderStoreOpen && memberMid ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#059669] shadow-xs">
                <div className="text-xs sm:text-sm font-extrabold text-black">
                  AI 購買選單（完成體驗開通或選購後，仍保留本頁面與背景畫面）
                </div>
                <button
                  type="button"
                  onClick={() => setOrderStoreOpen(false)}
                  className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                >
                  ← 返回照片卡片
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 p-3 sm:p-4 text-slate-100">
                <SoftwareOrderSystemView
                  memberMid={memberMid}
                  theme="dark"
                  onOpenModule={(key) => {
                    setOrderStoreOpen(false);
                    setOpen(false);
                    if (key === 'BOOKING') {
                      onOpenBookingSystem();
                    } else {
                      onJumpToWorkspaceSys(`${key}_M`);
                    }
                  }}
                  onOrderCompleted={() => {
                    syncMemberPurchasedProductsToNodes(memberMid);
                    notifyNodesUpdated(memberMid);
                    setRefreshTick((n) => n + 1);
                    onRefreshStats?.();
                  }}
                  onOpenBreakfastSystem={() => {
                    setOrderStoreOpen(false);
                    setOpen(false);
                    onOpenBreakfastSystem();
                  }}
                />
              </div>
            </div>
          ) : (
            <FloatingAiProductCardsPanel
              cards={productCards}
              memberMid={memberMid || session?.userId}
              searchTerm={searchTerm}
              onClearSearch={() => setSearchTerm('')}
              onCardNavigate={(prod) => {
                setAiBlockFloatingMenuOpen(false);
                setOpen(false);
                prod.onClick();
              }}
              onOpenFullOrderStore={() => {
                setAiBlockFloatingMenuOpen(false);
                if (memberMid) {
                  setOrderStoreOpen(true);
                } else {
                  setOpen(false);
                  onOpenSoftwareOrder();
                }
              }}
              onAfterPurchaseOrSync={() => {
                setRefreshTick((n) => n + 1);
                onRefreshStats?.();
              }}
              floatingMenuOpen={aiBlockFloatingMenuOpen}
              onCloseFloatingMenu={() => setAiBlockFloatingMenuOpen(false)}
              overlayHostRef={floatingBodyHostRef}
            />
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
