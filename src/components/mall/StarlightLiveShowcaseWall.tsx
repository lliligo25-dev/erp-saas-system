/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Minus,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Tv,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { LiveMallBoothItem, MallCoverKey, MallFloorId } from '../LiveDepartmentMallView';
import type { OrderReceiptInfo } from './MallYouTubeTheaterModal';
import type { MallAnalyticsSummaryClient } from './MallPerformanceDashboardView';

export interface ActiveIndependentLiveRoom {
  roomId: string;
  title: string;
  scenario: string;
  isMallBooth: boolean;
  hostName: string;
  participantCount: number;
  cohostCount: number;
  likeCount: number;
  pinnedProduct: {
    id: string;
    title: string;
    price: number;
    note: string;
    imageUrl?: string;
    orderCount: number;
  } | null;
  createdAt: string;
}

interface StarlightLiveShowcaseWallProps {
  booths: LiveMallBoothItem[];
  independentRooms: ActiveIndependentLiveRoom[];
  coverImageMap: Record<MallCoverKey, string>;
  defaultDisplayName: string;
  defaultOwnerCode: string;
  loading: boolean;
  onRefresh: () => void;
  onEnterBoothLive: (booth: LiveMallBoothItem, mode: 'viewer' | 'host') => void;
  onEnterIndependentRoom: (room: ActiveIndependentLiveRoom) => void;
  onOpenBoothDetail: (booth: LiveMallBoothItem) => void;
  onOrderCompleted: (payload: {
    booths?: LiveMallBoothItem[];
    liveCount?: number;
    youtubeLiveCount?: number;
    analytics?: MallAnalyticsSummaryClient;
  }) => void;
}

type ShowcaseStatusFilter = 'all' | 'live_now' | 'showcase_24h';
type ShowcasePriceFilter = 'all' | 'under_500' | 'mid_500_1500' | 'over_1500';
type ShowcaseSortMode = 'live_hot' | 'orders_desc' | 'price_asc' | 'price_desc';

const FLOOR_OPTIONS: Array<{ id: 'ALL' | MallFloorId; label: string }> = [
  { id: 'ALL', label: '全館櫥窗' },
  { id: '1F', label: '1F 美妝美髮' },
  { id: '2F', label: '2F 產地嚴選' },
  { id: '3F', label: '3F 美食輕食' },
  { id: '4F', label: '4F 養生照護' },
  { id: 'VIP', label: 'VIP 採買室' },
];

export const StarlightLiveShowcaseWall: React.FC<StarlightLiveShowcaseWallProps> = ({
  booths,
  independentRooms,
  coverImageMap,
  defaultDisplayName,
  defaultOwnerCode,
  loading,
  onRefresh,
  onEnterBoothLive,
  onEnterIndependentRoom,
  onOpenBoothDetail,
  onOrderCompleted,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [floorFilter, setFloorFilter] = useState<'ALL' | MallFloorId>('ALL');
  const [statusFilter, setStatusFilter] = useState<ShowcaseStatusFilter>('all');
  const [priceFilter, setPriceFilter] = useState<ShowcasePriceFilter>('all');
  const [sortMode, setSortMode] = useState<ShowcaseSortMode>('live_hot');

  // Slide-over Quick Order & Live Focus Drawer
  const [focusedBoothId, setFocusedBoothId] = useState<string | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [buyerName, setBuyerName] = useState(defaultDisplayName || '');
  const [buyerContact, setBuyerContact] = useState('');
  const [referrerCode, setReferrerCode] = useState(defaultOwnerCode || '');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<OrderReceiptInfo | null>(null);

  const focusedBooth = useMemo(
    () => booths.find((b) => b.boothId === focusedBoothId) || null,
    [booths, focusedBoothId]
  );

  // Reset checkout form when opening another booth card
  useEffect(() => {
    if (!focusedBooth) {
      setOrderError(null);
      setOrderReceipt(null);
      return;
    }
    setOrderQty(1);
    setBuyerName(defaultDisplayName || '');
    setBuyerContact('');
    setReferrerCode(defaultOwnerCode || focusedBooth.ownerCode || '');
    setOrderError(null);
    setOrderReceipt(null);
  }, [focusedBooth?.boothId, defaultDisplayName, defaultOwnerCode]);

  const liveIndependentRooms = useMemo(
    () => independentRooms.filter((r) => !r.isMallBooth),
    [independentRooms]
  );

  const counts = useMemo(() => {
    let liveBooths = 0;
    for (const b of booths) {
      if (b.isLive || (b.youtubeLive?.enabled && b.youtubeLive.videoId)) {
        liveBooths += 1;
      }
    }
    return {
      all: booths.length,
      liveNow: liveBooths,
      showcase24h: booths.length - liveBooths,
    };
  }, [booths]);

  const filteredBooths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = booths.filter((b) => {
      const isLiveNow = Boolean(b.isLive || (b.youtubeLive?.enabled && b.youtubeLive.videoId));
      const effectivePrice = b.livePinnedProduct?.price ?? b.signatureItem.priceNtd;

      if (floorFilter !== 'ALL' && b.floorId !== floorFilter) return false;
      if (statusFilter === 'live_now' && !isLiveNow) return false;
      if (statusFilter === 'showcase_24h' && isLiveNow) return false;

      if (priceFilter === 'under_500' && effectivePrice >= 500) return false;
      if (priceFilter === 'mid_500_1500' && (effectivePrice < 500 || effectivePrice > 1500)) {
        return false;
      }
      if (priceFilter === 'over_1500' && effectivePrice <= 1500) return false;

      if (q) {
        const haystack = [
          b.name,
          b.boothId,
          b.hostName,
          b.ownerCode,
          b.tagline,
          b.signatureItem.title,
          b.livePinnedProduct?.title || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const aLiveScore =
        (a.isLive ? 2000 + a.liveParticipantCount * 10 : 0) +
        (a.youtubeLive?.enabled ? 1200 : 0);
      const bLiveScore =
        (b.isLive ? 2000 + b.liveParticipantCount * 10 : 0) +
        (b.youtubeLive?.enabled ? 1200 : 0);
      const aPrice = a.livePinnedProduct?.price ?? a.signatureItem.priceNtd;
      const bPrice = b.livePinnedProduct?.price ?? b.signatureItem.priceNtd;
      const aOrders = (a.totalOrders || 0) + (a.livePinnedProduct?.orderCount || 0);
      const bOrders = (b.totalOrders || 0) + (b.livePinnedProduct?.orderCount || 0);

      if (sortMode === 'orders_desc') {
        if (bOrders !== aOrders) return bOrders - aOrders;
        return bLiveScore - aLiveScore;
      }
      if (sortMode === 'price_asc') return aPrice - bPrice;
      if (sortMode === 'price_desc') return bPrice - aPrice;
      if (bLiveScore !== aLiveScore) return bLiveScore - aLiveScore;
      return bOrders - aOrders;
    });
  }, [booths, searchQuery, floorFilter, statusFilter, priceFilter, sortMode]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    floorFilter !== 'ALL' ||
    statusFilter !== 'all' ||
    priceFilter !== 'all';

  const resetAllFilters = () => {
    setSearchQuery('');
    setFloorFilter('ALL');
    setStatusFilter('all');
    setPriceFilter('all');
  };

  const handleSubmitDrawerOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedBooth || submittingOrder) return;

    const cleanName = buyerName.trim();
    const cleanContact = buyerContact.trim();
    if (!cleanName || !cleanContact) {
      setOrderError('請填寫訂購人姓名與聯絡電話／LINE ID');
      return;
    }

    const activeTitle = focusedBooth.livePinnedProduct?.title || focusedBooth.signatureItem.title;
    const activePrice = focusedBooth.livePinnedProduct?.price ?? focusedBooth.signatureItem.priceNtd;

    setSubmittingOrder(true);
    setOrderError(null);
    try {
      const resp = await fetch(
        `/api/mall/booths/${encodeURIComponent(focusedBooth.boothId)}/orders`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: focusedBooth.isLive
              ? 'webrtc_live'
              : focusedBooth.youtubeLive?.enabled
              ? 'youtube_live'
              : 'showcase',
            itemTitle: activeTitle,
            unitPriceNtd: activePrice,
            quantity: orderQty,
            customerName: cleanName,
            contactInfo: cleanContact,
            referrerCode: referrerCode.trim().toUpperCase(),
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setOrderError(data?.error || '訂單送出失敗，請稍後重試');
        return;
      }

      setOrderReceipt({
        orderId: data.order.orderId,
        boothName: data.order.boothName,
        itemTitle: data.order.itemTitle,
        quantity: data.order.quantity,
        amountNtd: data.order.amountNtd,
        hostCommissionNtd: data.order.hostCommissionNtd,
        referrerBonusNtd: data.order.referrerBonusNtd,
        platformFeeNtd: data.order.platformFeeNtd,
      });
      setBuyerContact('');
      onOrderCompleted({
        booths: Array.isArray(data.booths) ? (data.booths as LiveMallBoothItem[]) : undefined,
        liveCount: typeof data.liveCount === 'number' ? data.liveCount : undefined,
        youtubeLiveCount:
          typeof data.youtubeLiveCount === 'number' ? data.youtubeLiveCount : undefined,
        analytics: data.analytics as MallAnalyticsSummaryClient | undefined,
      });
    } catch {
      setOrderError('網路連線異常，請稍後再試');
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Independent LightBox Live Commerce Rooms Strip (when any non-mall host is live) */}
      {liveIndependentRooms.length > 0 && (
        <div className="rounded-2xl border border-[#D4A553]/35 bg-[#16181D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[#D4A553]">即時獨立帶貨間同步聯播</div>
              <h3 className="font-serif text-lg font-bold text-[#F4F1EA] mt-0.5">
                此刻正在開播的團主／網紅直播攤位（
                <span className="font-mono tabular-nums">{liveIndependentRooms.length}</span> 攤）
              </h3>
            </div>
            <span className="text-xs text-[#A59F93]">
              點選任意攤位立即進入 1080p 多機位／連麥櫥窗間
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveIndependentRooms.map((room) => (
              <div
                key={room.roomId}
                className="rounded-xl border border-white/10 bg-[#0E0F12] p-4 flex flex-col justify-between gap-3 hover:border-[#D4A553]/60 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold">
                      LIVE 直播中
                    </span>
                    <span className="font-mono tabular-nums text-[#A59F93] inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {room.participantCount} 人觀看
                      {room.cohostCount > 0 ? ` · ${room.cohostCount} 連麥` : ''}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#F4F1EA] truncate">{room.title}</div>
                  <div className="text-xs text-[#A59F93]">
                    主播：{room.hostName} · 房號 {room.roomId}
                  </div>
                  {room.pinnedProduct && (
                    <div className="pt-1.5 flex items-baseline justify-between gap-2 text-xs border-t border-white/10">
                      <span className="text-[#E5E0D5] truncate">{room.pinnedProduct.title}</span>
                      <span className="font-mono tabular-nums font-bold text-[#D4A553] shrink-0">
                        NT$ {room.pinnedProduct.price.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onEnterIndependentRoom(room)}
                  className="w-full h-9 px-3 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>進入即時帶貨櫥窗</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter, Search & Sort Control Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#16181D] p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#8E887C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋直播商品、專櫃品牌、主播姓名或櫃號..."
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs sm:text-sm text-[#F4F1EA] placeholder:text-[#7E786E]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清除搜尋"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E887C] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Status Segmented Tabs */}
          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#0E0F12] p-1 text-xs shrink-0 overflow-x-auto">
            {(
              [
                { id: 'all', label: '全部櫥窗', count: counts.all },
                { id: 'live_now', label: 'LIVE 開播中', count: counts.liveNow },
                { id: 'showcase_24h', label: '24H 精選購', count: counts.showcase24h },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-8 px-3 rounded-md font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? tab.id === 'live_now'
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#D4A553] text-[#0E0F12] font-semibold'
                      : 'text-[#B8B2A6] hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-85">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Price & Sort Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as ShowcasePriceFilter)}
              aria-label="價位篩選"
              className="h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-[#E5E0D5] cursor-pointer"
            >
              <option value="all">全部價位</option>
              <option value="under_500">NT$ 500 以下</option>
              <option value="mid_500_1500">NT$ 500 – 1,500</option>
              <option value="over_1500">NT$ 1,500 以上</option>
            </select>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as ShowcaseSortMode)}
              aria-label="排序櫥窗"
              className="h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-[#E5E0D5] cursor-pointer"
            >
              <option value="live_hot">排序：開播熱度優先</option>
              <option value="orders_desc">排序：累計熱銷最高</option>
              <option value="price_asc">排序：價格由低到高</option>
              <option value="price_desc">排序：價格由高到低</option>
            </select>

            <button
              type="button"
              onClick={onRefresh}
              title="即時重新整理開播與熱銷數據"
              className="h-10 px-3 rounded-lg bg-[#0E0F12] hover:bg-[#1E2128] border border-white/10 text-xs text-[#D6D1C7] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>刷新</span>
            </button>
          </div>
        </div>

        {/* Category / Floor Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {FLOOR_OPTIONS.map((fl) => {
              const active = floorFilter === fl.id;
              return (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => setFloorFilter(fl.id)}
                  className={`h-8 px-3 rounded-md border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#D4A553]/15 border-[#D4A553] text-[#F4F1EA] font-semibold'
                      : 'bg-[#0E0F12] border-white/10 text-[#A59F93] hover:text-white hover:border-white/25'
                  }`}
                >
                  {fl.label}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-mono tabular-nums text-[#A59F93]">
            顯示 {filteredBooths.length} / {booths.length} 件直播櫥窗商品
          </span>
        </div>
      </div>

      {/* Uniform 3-Column Shoppable Live Showcase Grid */}
      {filteredBooths.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-2xl bg-[#16181D] border border-white/10 space-y-3">
          <ShoppingBag className="w-8 h-8 text-[#D4A553] mx-auto" />
          <div className="text-base font-semibold text-[#F4F1EA]">
            目前篩選條件下尚無符合的直播櫥窗商品
          </div>
          <p className="text-xs sm:text-sm text-[#A59F93]">
            調整價位區間、樓層分類或搜尋關鍵字，即可瀏覽全館即時直播與 24H 嚴選商品。
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-2 h-9 px-4 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重設所有篩選</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooths.map((booth) => {
            const coverSrc = coverImageMap[booth.coverKey];
            const hasYoutube = Boolean(booth.youtubeLive?.enabled && booth.youtubeLive.videoId);
            const activeTitle = booth.livePinnedProduct?.title || booth.signatureItem.title;
            const activePrice = booth.livePinnedProduct?.price ?? booth.signatureItem.priceNtd;
            const orderCount = (booth.totalOrders || 0) + (booth.livePinnedProduct?.orderCount || 0);

            return (
              <article
                key={booth.boothId}
                className="group rounded-2xl overflow-hidden bg-[#16181D] border border-white/10 hover:border-[#D4A553]/60 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col"
              >
                {/* Top 4:3 Visual Lead (Clickable to open Quick-Order & Live Focus Drawer) */}
                <button
                  type="button"
                  onClick={() => setFocusedBoothId(booth.boothId)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E0F12] text-left cursor-pointer"
                >
                  <img
                    src={coverSrc}
                    alt={`${booth.name} — ${activeTitle}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                  {/* Max 1 Clean Functional Live Indicator */}
                  {booth.isLive ? (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5" />
                      <span>LIVE 視訊中</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{booth.liveParticipantCount} 人</span>
                    </div>
                  ) : hasYoutube ? (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/85 border border-rose-500/70 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5">
                      <Tv className="w-3.5 h-3.5 text-rose-400" />
                      <span>YouTube 直播中</span>
                    </div>
                  ) : null}

                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-xs text-white/90">
                    <span className="font-mono tabular-nums font-medium">
                      {booth.floorId} · {booth.boothId}
                    </span>
                    <span className="text-[#D4A553] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                      點卡展開下單抽屜
                    </span>
                  </div>
                </button>

                {/* Uniform E-Commerce Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A59F93]">
                      <span className="truncate">
                        {booth.name} · {booth.hostName}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        已售 {orderCount} 單
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setFocusedBoothId(booth.boothId)}
                      className="text-left text-base font-semibold text-[#F4F1EA] hover:text-[#D4A553] transition-colors leading-snug line-clamp-2 cursor-pointer"
                    >
                      {activeTitle}
                    </button>

                    <p className="text-xs text-[#9C968A] line-clamp-1">
                      {booth.livePinnedProduct?.note || booth.signatureItem.note || booth.tagline}
                    </p>
                  </div>

                  {/* Aligned Price Baseline + Contiguous Action Row */}
                  <div className="pt-3 border-t border-white/10 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono tabular-nums text-base font-bold text-[#D4A553]">
                        NT$ {activePrice.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-[#8E887C] font-mono tabular-nums">
                        {booth.signatureItem.unitLabel || '直播特惠組'} · 碼 {booth.ownerCode}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFocusedBoothId(booth.boothId)}
                        className="h-10 px-3 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>點卡快速下單</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          booth.isLive
                            ? onEnterBoothLive(booth, 'viewer')
                            : onOpenBoothDetail(booth)
                        }
                        className="h-10 px-3 rounded-lg bg-[#0E0F12] hover:bg-white/10 border border-white/15 text-[#F4F1EA] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        {booth.isLive ? (
                          <>
                            <Play className="w-3.5 h-3.5 text-rose-400" />
                            <span>進直播櫥窗</span>
                          </>
                        ) : (
                          <>
                            <Store className="w-3.5 h-3.5 text-[#D4A553]" />
                            <span>專櫃詳情</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-Over Live Focus & Quick-Order Drawer */}
      {focusedBooth && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[2px]"
          onClick={() => setFocusedBoothId(null)}
        >
          <div
            className="w-full max-w-lg h-full bg-[#12141A] border-l border-white/10 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-white/10 bg-[#16181D] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#D4A553] font-mono tabular-nums">
                  {focusedBooth.floorId} · {focusedBooth.boothId} · 櫃長 {focusedBooth.hostName}
                </div>
                <h3 className="font-serif text-lg font-bold text-[#F4F1EA] truncate mt-0.5">
                  {focusedBooth.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFocusedBoothId(null)}
                aria-label="關閉直播快速下單抽屜"
                className="w-9 h-9 rounded-lg border border-white/15 bg-[#0E0F12] hover:bg-white/10 text-[#D6D1C7] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Top Live Media Preview Stage */}
              <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0E0F12]">
                {focusedBooth.youtubeLive?.enabled && focusedBooth.youtubeLive.videoId ? (
                  <div className="aspect-video w-full bg-black">
                    <iframe
                      title={`${focusedBooth.name} YouTube 直播`}
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                        focusedBooth.youtubeLive.videoId
                      )}?autoplay=1&rel=0`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : (
                  <div className="relative aspect-video w-full overflow-hidden">
                    <img
                      src={coverImageMap[focusedBooth.coverKey]}
                      alt={focusedBooth.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-white font-medium">
                        {focusedBooth.isLive
                          ? `LIVE 視訊直播中 · ${focusedBooth.liveParticipantCount} 人在線${
                              focusedBooth.liveCohostCount > 0
                                ? ` · ${focusedBooth.liveCohostCount} 個連麥機位`
                                : ''
                            }`
                          : `24H 品牌櫥窗營業中 · ${focusedBooth.businessHours}`}
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-3.5 py-2.5 bg-[#16181D] border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = focusedBooth;
                      setFocusedBoothId(null);
                      onEnterBoothLive(target, target.isLive ? 'viewer' : 'host');
                    }}
                    className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      focusedBooth.isLive
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-white/10 hover:bg-white/15 text-[#F4F1EA]'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>
                      {focusedBooth.isLive
                        ? '進入 1080p 多機位互動直播間'
                        : '櫃長立即開啟 1080p 直播'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = focusedBooth;
                      setFocusedBoothId(null);
                      onOpenBoothDetail(target);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-white/15 text-xs text-[#D6D1C7] hover:text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>專櫃完整介紹／QR</span>
                  </button>
                </div>
              </div>

              {/* Contiguous Purchase Module */}
              {(() => {
                const itemTitle =
                  focusedBooth.livePinnedProduct?.title || focusedBooth.signatureItem.title;
                const unitPrice =
                  focusedBooth.livePinnedProduct?.price ?? focusedBooth.signatureItem.priceNtd;
                const subtotal = unitPrice * orderQty;

                return (
                  <div className="rounded-xl border border-white/10 bg-[#16181D] p-4 space-y-4">
                    <div className="space-y-1">
                      <div className="text-xs text-[#A59F93]">本專櫃直播主推商品</div>
                      <h4 className="text-base font-bold text-[#F4F1EA]">{itemTitle}</h4>
                      <p className="text-xs text-[#B8B2A6] leading-relaxed">
                        {focusedBooth.livePinnedProduct?.note || focusedBooth.signatureItem.note}
                      </p>
                    </div>

                    <div className="flex items-baseline justify-between gap-3 pt-2 border-t border-white/10">
                      <div>
                        <span className="font-mono tabular-nums text-2xl font-bold text-[#D4A553]">
                          NT$ {unitPrice.toLocaleString()}
                        </span>
                        <span className="ml-2 text-xs text-[#9C968A]">
                          / {focusedBooth.signatureItem.unitLabel || '組'}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-emerald-400">
                        累計成交 {(focusedBooth.totalOrders || 0) + (focusedBooth.livePinnedProduct?.orderCount || 0)} 單
                      </span>
                    </div>

                    {orderReceipt ? (
                      <div className="rounded-xl bg-emerald-950/45 border border-emerald-500/50 p-4 space-y-2.5 text-xs">
                        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>訂單已成立，已同步寫入 ERP 業績與分潤帳本</span>
                        </div>
                        <div className="space-y-1 text-[#E5E0D5] font-mono tabular-nums">
                          <div>訂單編號：{orderReceipt.orderId}</div>
                          <div>
                            品項：{orderReceipt.itemTitle} × {orderReceipt.quantity}
                          </div>
                          <div className="text-[#D4A553] font-bold">
                            應付總計：NT$ {orderReceipt.amountNtd.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-emerald-200/80 pt-1">
                            櫃長分潤 NT$ {orderReceipt.hostCommissionNtd.toLocaleString()} · 推薦獎金 NT${' '}
                            {orderReceipt.referrerBonusNtd.toLocaleString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOrderReceipt(null)}
                          className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                        >
                          再加購一筆
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitDrawerOrder} className="space-y-3 text-xs">
                        {/* Quantity Stepper + Live Subtotal */}
                        <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0E0F12] border border-white/10">
                          <div className="flex items-center gap-2">
                            <span className="text-[#B8B2A6]">購買數量</span>
                            <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#16181D]">
                              <button
                                type="button"
                                onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                                aria-label="減少數量"
                                className="w-8 h-8 flex items-center justify-center text-[#D6D1C7] hover:text-white cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-9 text-center font-mono tabular-nums font-bold text-white">
                                {orderQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => setOrderQty((q) => Math.min(99, q + 1))}
                                aria-label="增加數量"
                                className="w-8 h-8 flex items-center justify-center text-[#D6D1C7] hover:text-white cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[11px] text-[#8E887C]">小計</div>
                            <div className="font-mono tabular-nums text-base font-bold text-[#D4A553]">
                              NT$ {subtotal.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[#B8B2A6] mb-1">訂購人姓名 *</label>
                            <input
                              type="text"
                              required
                              value={buyerName}
                              onChange={(e) => setBuyerName(e.target.value)}
                              placeholder="請輸入您的稱呼"
                              className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/15 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[#B8B2A6] mb-1">手機或 LINE ID *</label>
                            <input
                              type="text"
                              required
                              value={buyerContact}
                              onChange={(e) => setBuyerContact(e.target.value)}
                              placeholder="例：0912-345-678"
                              className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/15 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[#B8B2A6] mb-1">
                            分銷推薦碼 / 團主業績歸屬碼（選填）
                          </label>
                          <input
                            type="text"
                            value={referrerCode}
                            onChange={(e) => setReferrerCode(e.target.value.toUpperCase())}
                            placeholder="例：A-00064"
                            className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/15 focus:border-[#D4A553] focus:outline-none text-xs font-mono text-[#D4A553] uppercase"
                          />
                        </div>

                        {orderError && (
                          <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
                            {orderError}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submittingOrder}
                          className="w-full h-11 px-4 rounded-lg bg-[#D4A553] hover:bg-[#C39341] disabled:opacity-50 text-[#0E0F12] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>
                            {submittingOrder
                              ? '正在寫入 ERP 訂單與分潤...'
                              : `確認下單 NT$ ${subtotal.toLocaleString()}（免平台抽成直購）`}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
