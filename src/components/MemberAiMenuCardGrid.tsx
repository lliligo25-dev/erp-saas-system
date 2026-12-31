/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Search, Square, X } from 'lucide-react';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  getPhotoAspectCssRatio,
  loadPhotoAspectMode,
  loadPhotoGridCols,
  savePhotoGridCols,
  subscribePhotoAspectMode,
  subscribePhotoGridCols,
  type PhotoAspectMode,
} from '../services/photoDisplayPrefs';

import contactsCoverImg from '../assets/images/ai_menu_contacts_1796300265898.jpg';
import eventsCoverImg from '../assets/images/ai_menu_events_1796300267442.jpg';
import tcmCoverImg from '../assets/images/ai_menu_tcm_1796300269236.jpg';
import groceryCoverImg from '../assets/images/ai_menu_grocery_1796300268736.jpg';
import elderCareCoverImg from '../assets/images/ai_menu_elder_care_1796300271405.jpg';
import businessHubCoverImg from '../assets/images/ai_menu_business_hub_1796300271209.jpg';
import breakfastCoverImg from '../assets/images/breakfast_combo_hashbrown_1795852243942.jpg';
import salonCoverImg from '../assets/images/salon_haircut_style_1796366601740.jpg';

export interface AiMenuVisualCardItem {
  id: string;
  category: string;
  subTag: string;
  title: string;
  desc: string;
  countLabel: string;
  actionHint?: string;
  imageUrl: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  alertText?: string;
  highlight?: boolean;
  isActive?: boolean;
  onPrimaryClick: () => void;
  onSecondaryClick?: () => void;
}

export function resolveAiModuleCoverImage(key: string): string {
  const normalized = (key || '').trim().toUpperCase();
  if (normalized.startsWith('CONTACT')) return contactsCoverImg;
  if (normalized.startsWith('EVENT')) return eventsCoverImg;
  if (normalized.startsWith('HAIR') || normalized.startsWith('SALON')) return salonCoverImg;
  if (normalized.startsWith('TCM') || normalized.startsWith('NAIL')) return tcmCoverImg;
  if (normalized.startsWith('GROCERY') || normalized.startsWith('FRUIT')) return groceryCoverImg;
  if (normalized.startsWith('ELDER')) return elderCareCoverImg;
  if (normalized.startsWith('BREAKFAST')) return breakfastCoverImg;
  return businessHubCoverImg;
}

interface MemberAiMenuCardGridProps {
  items: AiMenuVisualCardItem[];
  categories?: string[];
  searchPlaceholder?: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  emptyMessage?: string;
  defaultMobileCols?: 1 | 2;
  className?: string;
}

export const MemberAiMenuCardGrid: React.FC<MemberAiMenuCardGridProps> = ({
  items,
  categories,
  searchPlaceholder = '快搜 AI 選單...',
  headerLeft,
  headerRight,
  emptyMessage = '找不到符合條件的 AI 選單項目',
  defaultMobileCols = 2,
  className = '',
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileCols, setMobileCols] = useState<1 | 2>(() =>
    loadPhotoGridCols('ai_menu_grid', defaultMobileCols)
  );
  const [aspectMode, setAspectModeState] = useState<PhotoAspectMode>(() => loadPhotoAspectMode('4/3'));

  useEffect(() => {
    return subscribePhotoAspectMode((mode) => setAspectModeState(mode));
  }, []);

  useEffect(() => {
    return subscribePhotoGridCols((cols) => setMobileCols(cols), 'ai_menu_grid');
  }, []);

  const handleSelectMobileCols = (cols: 1 | 2) => {
    setMobileCols(cols);
    savePhotoGridCols(cols, 'ai_menu_grid');
  };

  const categoryTabs = useMemo(() => {
    const base = categories && categories.length > 0
      ? categories
      : Array.from(new Set(items.map((it) => it.category).filter(Boolean)));
    const unique = Array.from(new Set(base.filter((c) => c !== '全部')));
    return ['全部', ...unique];
  }, [categories, items]);

  // Reset selected category if it no longer exists when switching modes (e.g. 私人 <-> 專業)
  const effectiveCategory = categoryTabs.includes(selectedCategory) ? selectedCategory : '全部';

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (effectiveCategory !== '全部' && item.category !== effectiveCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.subTag.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
      );
    });
  }, [items, effectiveCategory, searchQuery]);

  return (
    <div
      className={`bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-3 ${className}`}
    >
      {/* Optional Top Context Header */}
      {(headerLeft || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="min-w-0 flex items-center gap-2">{headerLeft}</div>
          {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
        </div>
      )}

      {/* Breakfast-POS-Style Category Tabs + Quick Search + Mobile 單圖/雙圖 Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <HorizontalScrollStrip
            theme="dark"
            ariaLabel="AI 選單分類"
            className="gap-1.5 py-0.5"
          >
            {categoryTabs.map((cat) => {
              const active = effectiveCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-950/85 hover:bg-slate-800 border border-slate-800 text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </HorizontalScrollStrip>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 md:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-slate-100 placeholder:text-slate-500 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清除搜尋"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Mobile 1-col / 2-col Photo Density Switch (mirrors Breakfast POS) */}
          {aspectMode !== 'detail' && (
            <div
              className="flex sm:hidden items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 shrink-0"
              role="group"
              aria-label="圖卡欄位切換"
            >
              <button
                type="button"
                onClick={() => handleSelectMobileCols(1)}
                aria-pressed={mobileCols === 1}
                title="單圖顯示"
                className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  mobileCols === 1
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Square className="w-3 h-3" />
                <span>單圖</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectMobileCols(2)}
                aria-pressed={mobileCols === 2}
                title="雙圖顯示"
                className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  mobileCols === 2
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                <span>雙圖</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Visual Photo Card Grid (HD Center Crop + Luminous Salon Brightness + Scrollable Detail Mode) */}
      {filteredItems.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 space-y-2">
          <div className="text-sm font-semibold text-slate-300">{emptyMessage}</div>
          {(searchQuery || effectiveCategory !== '全部') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('全部');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300 cursor-pointer"
            >
              重設篩選條件
            </button>
          )}
        </div>
      ) : aspectMode === 'detail' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 max-h-[68vh] overflow-y-auto pr-1">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`group flex flex-row items-center gap-3 rounded-xl border p-2.5 bg-slate-950/90 transition-all ${
                item.isActive
                  ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                  : item.highlight
                    ? 'border-amber-500/50 hover:border-amber-400'
                    : 'border-slate-800 hover:border-emerald-500/60'
              }`}
            >
              <button
                type="button"
                onClick={item.onPrimaryClick}
                style={{ width: 112, minWidth: 112, height: 84 }}
                className="salon-photo-frame rounded-lg shrink-0 cursor-pointer"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="salon-photo-img w-full h-full object-cover object-center group-hover:scale-[1.04]"
                />
                <div className="bf-photo-scrim absolute inset-0 pointer-events-none" />
                <div className="bf-photo-overlay absolute inset-x-0 bottom-0 px-2 pb-1 pt-3">
                  <span
                    className={`text-[11px] font-bold font-mono tabular-nums drop-shadow truncate block ${
                      item.highlight ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {item.countLabel}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={item.onPrimaryClick}
                className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
              >
                <div className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">
                  {item.category} · {item.subTag}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-100 leading-snug truncate">
                  {item.title}
                </div>
                <div className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">{item.desc}</div>
              </button>

              <button
                type="button"
                onClick={item.onPrimaryClick}
                className={`px-3 py-1.5 rounded-lg text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  item.highlight
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {item.primaryLabel || '進入'}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`grid gap-3 sm:gap-3.5 ${
            mobileCols === 1 ? 'grid-cols-1' : 'grid-cols-2'
          } ${
            aspectMode === '3/4'
              ? 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
              : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border overflow-hidden flex flex-col transition-all bg-slate-950/90 ${
                item.isActive
                  ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                  : item.highlight
                    ? 'border-amber-500/50 hover:border-amber-400'
                    : 'border-slate-800 hover:border-emerald-500/60'
              }`}
            >
              {/* Top Clickable HD Center-Crop Salon Cover Photo */}
              <button
                type="button"
                onClick={item.onPrimaryClick}
                className="group text-left flex-1 flex flex-col cursor-pointer"
              >
                <div
                  style={{ aspectRatio: getPhotoAspectCssRatio(aspectMode) }}
                  className="salon-photo-frame relative w-full"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="salon-photo-img w-full h-full object-cover object-center group-hover:scale-[1.04]"
                  />
                  <div className="bf-photo-scrim absolute inset-0" />
                  <div className="bf-photo-overlay absolute inset-x-0 bottom-0 px-2.5 sm:px-3 pb-2 pt-6 flex items-end justify-between gap-2">
                    <span
                      className={`text-sm sm:text-base font-bold font-mono tabular-nums drop-shadow leading-none ${
                        item.highlight ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {item.countLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-200 drop-shadow whitespace-nowrap">
                      {item.actionHint || '點擊進入'}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 sm:p-3 space-y-1 flex-1 w-full">
                  <div className="flex items-center justify-between gap-1.5 text-[11px] text-slate-400">
                    <span className="ais-mobile-hide-desc truncate">
                      {item.category} · {item.subTag}
                    </span>
                    {item.alertText && (
                      <span className="text-rose-400 font-semibold whitespace-nowrap shrink-0">
                        {item.alertText}
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-100 leading-snug line-clamp-2">
                    {item.title}
                  </div>
                </div>
              </button>

              {/* Card Footer: Optional Secondary Action / Subtitle + Emerald Primary CTA */}
              <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                {item.secondaryLabel && item.onSecondaryClick ? (
                  <button
                    type="button"
                    onClick={item.onSecondaryClick}
                    className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 truncate cursor-pointer text-left"
                  >
                    {item.secondaryLabel}
                  </button>
                ) : (
                  <span className="ais-mobile-hide-desc text-[11px] text-slate-400 truncate">{item.desc}</span>
                )}

                <button
                  type="button"
                  onClick={item.onPrimaryClick}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    item.highlight
                      ? 'bg-amber-600 hover:bg-amber-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {item.primaryLabel || '進入'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
