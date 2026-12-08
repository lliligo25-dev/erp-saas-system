/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  DollarSign,
  RefreshCw,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
  Tv,
} from 'lucide-react';
import { buildAuthHeaders } from '../../services/confidentialApiClient';

export interface MallMonetizationConfigClient {
  platformFeeRatePct: number;
  hostCommissionRatePct: number;
  referrerBonusRatePct: number;
  monthlyTargetNtd: number;
  targetBonusNtd: number;
  youtubeChannelName: string;
  youtubeSubscribers: number;
  youtubeWatchHours365d: number;
  updatedAt: string;
}

export interface BoothPerformanceRowClient {
  boothId: string;
  name: string;
  floorId: string;
  hostName: string;
  youtubeActive: boolean;
  webrtcLive: boolean;
  orderCount: number;
  totalSalesNtd: number;
  hostCommissionNtd: number;
  platformFeeNtd: number;
  referrerBonusNtd: number;
  targetReached: boolean;
  milestoneBonusNtd: number;
}

export interface PublicMallSalesOrderClient {
  orderId: string;
  boothId: string;
  boothName: string;
  floorId: string;
  source: 'youtube_live' | 'webrtc_live' | 'showcase';
  itemTitle: string;
  unitPriceNtd: number;
  quantity: number;
  amountNtd: number;
  customerName: string;
  contactMasked: string;
  referrerCode: string;
  platformFeeNtd: number;
  hostCommissionNtd: number;
  referrerBonusNtd: number;
  netBoothPayoutNtd: number;
  createdAt: string;
}

export interface MallAnalyticsSummaryClient {
  config: MallMonetizationConfigClient;
  totals: {
    totalSalesNtd: number;
    totalOrders: number;
    youtubeOrders: number;
    youtubeSalesNtd: number;
    totalPlatformFeeNtd: number;
    totalHostCommissionNtd: number;
    totalReferrerBonusNtd: number;
    totalMilestoneBonusNtd: number;
    activeYoutubeBooths: number;
  };
  yppProgress: {
    tier1SubsTarget: number;
    tier1HoursTarget: number;
    tier2SubsTarget: number;
    tier2HoursTarget: number;
    tier1SubsPct: number;
    tier1HoursPct: number;
    tier2SubsPct: number;
    tier2HoursPct: number;
    tier1Unlocked: boolean;
    tier2Unlocked: boolean;
  };
  boothLeaderboard: BoothPerformanceRowClient[];
  recentOrders: PublicMallSalesOrderClient[];
}

interface MallPerformanceDashboardViewProps {
  analytics: MallAnalyticsSummaryClient | null;
  loading: boolean;
  onRefresh: () => void;
  onAnalyticsUpdated: (next: MallAnalyticsSummaryClient) => void;
  onSelectBooth: (boothId: string) => void;
}

function formatSourceLabel(source: PublicMallSalesOrderClient['source']): string {
  if (source === 'youtube_live') return 'YouTube 直播';
  if (source === 'webrtc_live') return '1 對 1 視訊直播';
  return '24H 專櫃櫥窗';
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export const MallPerformanceDashboardView: React.FC<MallPerformanceDashboardViewProps> = ({
  analytics,
  loading,
  onRefresh,
  onAnalyticsUpdated,
  onSelectBooth,
}) => {
  const [platformFee, setPlatformFee] = useState('8');
  const [hostComm, setHostComm] = useState('12');
  const [refBonus, setRefBonus] = useState('5');
  const [monthlyTarget, setMonthlyTarget] = useState('100000');
  const [targetBonus, setTargetBonus] = useState('8000');
  const [ytChannelName, setYtChannelName] = useState('雲端星光百貨官方直播頻道');
  const [ytSubs, setYtSubs] = useState('0');
  const [ytHours, setYtHours] = useState('0');
  const [simSalesInput, setSimSalesInput] = useState('120000');
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!analytics) return;
    const c = analytics.config;
    setPlatformFee(String(c.platformFeeRatePct));
    setHostComm(String(c.hostCommissionRatePct));
    setRefBonus(String(c.referrerBonusRatePct));
    setMonthlyTarget(String(c.monthlyTargetNtd));
    setTargetBonus(String(c.targetBonusNtd));
    setYtChannelName(c.youtubeChannelName);
    setYtSubs(String(c.youtubeSubscribers));
    setYtHours(String(c.youtubeWatchHours365d));
  }, [analytics]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPolicy) return;
    setSavingPolicy(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch('/api/mall/analytics/config', {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          platformFeeRatePct: Number(platformFee),
          hostCommissionRatePct: Number(hostComm),
          referrerBonusRatePct: Number(refBonus),
          monthlyTargetNtd: Number(monthlyTarget),
          targetBonusNtd: Number(targetBonus),
          youtubeChannelName: ytChannelName.trim(),
          youtubeSubscribers: Number(ytSubs),
          youtubeWatchHours365d: Number(ytHours),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setSaveError('此設定需先登入總部管理員或店長帳號才可修改儲存。');
        return;
      }
      if (!res.ok || !data?.ok) {
        setSaveError(data?.error || '儲存設定失敗');
        return;
      }
      if (data.analytics) {
        onAnalyticsUpdated(data.analytics as MallAnalyticsSummaryClient);
      }
      setSaveMessage('已儲存最新分潤規則與 YouTube 頻道進度');
    } catch {
      setSaveError('網路連線異常，無法儲存設定');
    } finally {
      setSavingPolicy(false);
    }
  };

  if (!analytics) {
    return (
      <div className="py-16 text-center rounded-2xl bg-[#16181D] border border-white/10 space-y-3">
        <TrendingUp className="w-8 h-8 text-[#D4A553] mx-auto" />
        <div className="text-sm font-semibold text-[#F4F1EA]">正在載入直播業績與獎金看板...</div>
      </div>
    );
  }

  const { totals, yppProgress, boothLeaderboard, recentOrders, config } = analytics;
  const totalBonusPoolNtd =
    totals.totalHostCommissionNtd +
    totals.totalReferrerBonusNtd +
    totals.totalMilestoneBonusNtd;

  // Live Interactive Commission Simulator
  const simGmv = Math.max(0, Number(simSalesInput) || 0);
  const simPlatformRate = Math.max(0, Math.min(40, Number(platformFee) || 0));
  const simHostRate = Math.max(0, Math.min(60, Number(hostComm) || 0));
  const simRefRate = Math.max(0, Math.min(30, Number(refBonus) || 0));
  const simTarget = Math.max(1000, Number(monthlyTarget) || 100000);
  const simMilestone = simGmv >= simTarget ? Math.max(0, Number(targetBonus) || 0) : 0;
  const simPlatformNtd = Math.round((simGmv * simPlatformRate) / 100);
  const simHostNtd = Math.round((simGmv * simHostRate) / 100);
  const simRefNtd = Math.round((simGmv * simRefRate) / 100);
  const simHostTotalNtd = simHostNtd + simMilestone;
  const simNetBoothNtd = Math.max(0, simGmv - simPlatformNtd - simHostNtd - simRefNtd);

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#F4F1EA]">
            直播業績・獎金分潤與 YouTube 分潤門檻看板
          </h2>
          <p className="text-xs sm:text-sm text-[#A59F93] mt-1">
            自建專櫃帶貨成交從第 1 筆即可自動計算櫃長分潤、推薦獎金與平台收費；同步追蹤 YouTube 官方合作夥伴計畫（YPP）達標進度。
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="h-10 px-3.5 rounded-lg bg-[#16181D] hover:bg-[#1E2128] border border-white/10 text-xs text-[#D6D1C7] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>重新整理業績數據</span>
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#16181D] border border-white/10 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#A59F93]">
            <span>全館直播總成交額</span>
            <DollarSign className="w-4 h-4 text-[#D4A553]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#F4F1EA]">
            NT$ {totals.totalSalesNtd.toLocaleString()}
          </div>
          <div className="text-xs text-[#8E887C] font-mono tabular-nums">
            其中 YouTube 直播：NT$ {totals.youtubeSalesNtd.toLocaleString()}
          </div>
        </div>

        <div className="rounded-xl bg-[#16181D] border border-white/10 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#A59F93]">
            <span>累計直播成交訂單</span>
            <ShoppingBag className="w-4 h-4 text-[#D4A553]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#F4F1EA]">
            {totals.totalOrders.toLocaleString()} 筆
          </div>
          <div className="text-xs text-[#8E887C] font-mono tabular-nums">
            YouTube 直播開播中：{totals.activeYoutubeBooths} 櫃（{totals.youtubeOrders} 單）
          </div>
        </div>

        <div className="rounded-xl bg-[#16181D] border border-white/10 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#A59F93]">
            <span>櫃長＋推薦＆達標獎金池</span>
            <Award className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
            NT$ {totalBonusPoolNtd.toLocaleString()}
          </div>
          <div className="text-xs text-[#8E887C] font-mono tabular-nums">
            分潤 {totals.totalHostCommissionNtd.toLocaleString()} · 推薦{' '}
            {totals.totalReferrerBonusNtd.toLocaleString()} · 達標{' '}
            {totals.totalMilestoneBonusNtd.toLocaleString()}
          </div>
        </div>

        <div className="rounded-xl bg-[#16181D] border border-white/10 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#A59F93]">
            <span>平台專櫃服務費收入</span>
            <TrendingUp className="w-4 h-4 text-[#D4A553]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#D4A553]">
            NT$ {totals.totalPlatformFeeNtd.toLocaleString()}
          </div>
          <div className="text-xs text-[#8E887C] font-mono tabular-nums">
            現行平台抽成費率：{config.platformFeeRatePct}%
          </div>
        </div>
      </div>

      {/* Row 2: 7-col YouTube YPP Progress + 5-col Monetization Rules & Simulator */}
      <form onSubmit={handleSaveConfig} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: YouTube Partner Program (YPP) Official Threshold Tracker */}
        <div className="lg:col-span-7 rounded-2xl bg-[#16181D] border border-white/10 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
                <Tv className="w-4 h-4 text-rose-400" />
                <span>YouTube 官方分潤門檻（YPP）達標追蹤</span>
              </div>
              <p className="text-xs text-[#A59F93] mt-1 leading-relaxed">
                YouTube 不以「單場直播同時在線人數」發獎金，而是依「頻道訂閱數＋近 365 天有效觀看時數」分兩階段開通收益。
              </p>
            </div>
            <span className="text-xs font-mono text-[#D4A553]">{ytChannelName}</span>
          </div>

          {/* Tier 1 & Tier 2 Progress Blocks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Tier 1 */}
            <div className="rounded-xl bg-[#0E0F12] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4F1EA]">
                  第一階段：粉絲贊助與會員
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    yppProgress.tier1Unlocked ? 'text-emerald-400' : 'text-[#D4A553]'
                  }`}
                >
                  {yppProgress.tier1Unlocked ? '已達開通資格' : '累積中'}
                </span>
              </div>
              <p className="text-[11px] text-[#8E887C]">
                開通 Super Chat 超級留言、超級貼圖、頻道會員與購物功能
              </p>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                    <span className="text-[#B8B2A6]">訂閱人數</span>
                    <span className="text-white">
                      {config.youtubeSubscribers.toLocaleString()} /{' '}
                      {yppProgress.tier1SubsTarget.toLocaleString()}（{yppProgress.tier1SubsPct}%）
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#D4A553] transition-all"
                      style={{ width: `${yppProgress.tier1SubsPct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                    <span className="text-[#B8B2A6]">近 365 天觀看時數</span>
                    <span className="text-white">
                      {config.youtubeWatchHours365d.toLocaleString()} /{' '}
                      {yppProgress.tier1HoursTarget.toLocaleString()} 時（
                      {yppProgress.tier1HoursPct}%）
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#D4A553] transition-all"
                      style={{ width: `${yppProgress.tier1HoursPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Tier 2 */}
            <div className="rounded-xl bg-[#0E0F12] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4F1EA]">
                  第二階段：官方廣告分潤
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    yppProgress.tier2Unlocked ? 'text-emerald-400' : 'text-[#A59F93]'
                  }`}
                >
                  {yppProgress.tier2Unlocked ? '已達開通資格' : '進階目標'}
                </span>
              </div>
              <p className="text-[11px] text-[#8E887C]">
                開通長片與直播重播廣告分潤（觀看次數越多、官方分潤越高）
              </p>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                    <span className="text-[#B8B2A6]">訂閱人數</span>
                    <span className="text-white">
                      {config.youtubeSubscribers.toLocaleString()} /{' '}
                      {yppProgress.tier2SubsTarget.toLocaleString()}（{yppProgress.tier2SubsPct}%）
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${yppProgress.tier2SubsPct}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-mono tabular-nums mb-1">
                    <span className="text-[#B8B2A6]">近 365 天觀看時數</span>
                    <span className="text-white">
                      {config.youtubeWatchHours365d.toLocaleString()} /{' '}
                      {yppProgress.tier2HoursTarget.toLocaleString()} 時（
                      {yppProgress.tier2HoursPct}%）
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${yppProgress.tier2HoursPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Inline Channel Progress Input */}
          <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">官方 YouTube 頻道名稱</span>
              <input
                type="text"
                value={ytChannelName}
                onChange={(e) => setYtChannelName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">目前訂閱人數（從 YT Studio 填寫）</span>
              <input
                type="number"
                min={0}
                value={ytSubs}
                onChange={(e) => setYtSubs(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">近 365 天公開觀看時數</span>
              <input
                type="number"
                min={0}
                value={ytHours}
                onChange={(e) => setYtHours(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
          </div>
        </div>

        {/* Right 5 cols: Platform Fee & Commission Policy + Interactive Simulator */}
        <div className="lg:col-span-5 rounded-2xl bg-[#16181D] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
              <SlidersHorizontal className="w-4 h-4 text-[#D4A553]" />
              <span>平台收費與分潤獎金設定</span>
            </div>
            <span className="text-[11px] text-[#8E887C]">每筆下單即時結算</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">平台抽成 (%)</span>
              <input
                type="number"
                min={0}
                max={40}
                step={0.5}
                value={platformFee}
                onChange={(e) => setPlatformFee(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">櫃長分潤 (%)</span>
              <input
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={hostComm}
                onChange={(e) => setHostComm(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">推薦獎金 (%)</span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={refBonus}
                onChange={(e) => setRefBonus(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">單櫃達標業績門檻 (NT$)</span>
              <input
                type="number"
                min={1000}
                step={5000}
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#A59F93]">達標加碼獎金 (NT$)</span>
              <input
                type="number"
                min={0}
                step={500}
                value={targetBonus}
                onChange={(e) => setTargetBonus(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#0E0F12] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
              />
            </label>
          </div>

          {/* Interactive Payout Simulator */}
          <div className="rounded-xl bg-[#0E0F12] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#D4A553]">直播業績試算器</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#8E887C]">假設成交額 NT$</span>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={simSalesInput}
                  onChange={(e) => setSimSalesInput(e.target.value)}
                  className="w-24 h-7 px-2 rounded bg-[#16181D] border border-white/15 text-xs font-mono tabular-nums text-white text-right focus:border-[#D4A553] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#A59F93]">平台服務費</span>
                <span className="text-[#D4A553]">NT$ {simPlatformNtd.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A59F93]">櫃長總獎金</span>
                <span className="text-emerald-400">NT$ {simHostTotalNtd.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A59F93]">推薦人獎金</span>
                <span className="text-white">NT$ {simRefNtd.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A59F93]">專櫃實拿淨額</span>
                <span className="text-white">NT$ {simNetBoothNtd.toLocaleString()}</span>
              </div>
            </div>
            {simMilestone > 0 && (
              <div className="text-[11px] text-emerald-400">
                已達單櫃門檻 NT$ {simTarget.toLocaleString()}，自動含達標加碼 NT${' '}
                {simMilestone.toLocaleString()}！
              </div>
            )}
          </div>

          {saveError && <div className="text-xs text-rose-400">{saveError}</div>}
          {saveMessage && (
            <div className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={savingPolicy}
            className="w-full h-10 rounded-lg bg-[#D4A553] hover:bg-[#C39341] disabled:opacity-50 text-[#0E0F12] text-xs font-extrabold cursor-pointer transition-colors"
          >
            {savingPolicy ? '儲存規則與進度中...' : '儲存分潤規則與 YouTube 進度'}
          </button>
        </div>
      </form>

      {/* Row 3: Per-Booth Live Performance & Commission Leaderboard */}
      <div className="rounded-2xl bg-[#16181D] border border-white/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F4F1EA]">各品牌專櫃直播業績與獎金明細</h3>
            <p className="text-xs text-[#8E887C] mt-0.5">
              單櫃業績達 NT$ {config.monthlyTargetNtd.toLocaleString()} 自動觸發 NT${' '}
              {config.targetBonusNtd.toLocaleString()} 達標獎金
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#A59F93]">
            共 {boothLeaderboard.length} 間專櫃
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8E887C] bg-[#121419]">
                <th className="py-3 px-4 font-semibold">專櫃 / 櫃長</th>
                <th className="py-3 px-4 font-semibold">直播通路</th>
                <th className="py-3 px-4 font-semibold text-right">成交單數</th>
                <th className="py-3 px-4 font-semibold text-right">累計業績</th>
                <th className="py-3 px-4 font-semibold text-right">櫃長分潤</th>
                <th className="py-3 px-4 font-semibold text-right">達標加碼</th>
                <th className="py-3 px-4 font-semibold text-right">平台收費</th>
                <th className="py-3 px-4 font-semibold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {boothLeaderboard.map((row) => (
                <tr key={row.boothId} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#F4F1EA]">
                      <span className="font-mono text-[#D4A553] mr-1.5">{row.boothId}</span>
                      {row.name}
                    </div>
                    <div className="text-[11px] text-[#8E887C] mt-0.5">
                      {row.floorId} · {row.hostName}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5 text-[11px]">
                      <span className={row.youtubeActive ? 'text-rose-400 font-semibold' : 'text-[#7E786E]'}>
                        {row.youtubeActive ? '● YouTube 直播已綁定' : '○ 未綁定 YouTube'}
                      </span>
                      {row.webrtcLive && (
                        <span className="text-emerald-400 font-semibold">● 1 對 1 視訊營業中</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#E5E0D5]">
                    {row.orderCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#F4F1EA]">
                    NT$ {row.totalSalesNtd.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                    NT$ {row.hostCommissionNtd.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#D4A553]">
                    {row.targetReached
                      ? `NT$ ${row.milestoneBonusNtd.toLocaleString()}`
                      : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A59F93]">
                    NT$ {row.platformFeeNtd.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectBooth(row.boothId)}
                      className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
                    >
                      開啟專櫃 / 綁定 YT
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 4: Recent Live Orders Ledger (Masked PII) */}
      <div className="rounded-2xl bg-[#16181D] border border-white/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F4F1EA]">近期直播成交入帳明細</h3>
            <p className="text-xs text-[#8E887C] mt-0.5">
              買家聯絡資訊已自動去識別化遮罩保護，所有訂單即時寫入專櫃分潤帳本
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#A59F93]">
            最新 {recentOrders.length} 筆
          </span>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <div className="text-sm font-semibold text-[#F4F1EA]">尚未有直播成交紀錄</div>
            <p className="text-xs text-[#8E887C]">
              您可點任一專櫃的「開啟專櫃 / 綁定 YT」貼上 YouTube 直播網址，或直接於專櫃劇院／詳情頁測試下單，即可即時看到業績與獎金入帳！
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8E887C] bg-[#121419]">
                  <th className="py-3 px-4 font-semibold">單號 / 時間</th>
                  <th className="py-3 px-4 font-semibold">專櫃與來源</th>
                  <th className="py-3 px-4 font-semibold">商品與數量</th>
                  <th className="py-3 px-4 font-semibold">訂購人</th>
                  <th className="py-3 px-4 font-semibold text-right">成交金額</th>
                  <th className="py-3 px-4 font-semibold text-right">櫃長分潤</th>
                  <th className="py-3 px-4 font-semibold text-right">推薦獎金</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentOrders.map((ord) => (
                  <tr key={ord.orderId} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums">
                      <div className="text-[#D4A553] font-semibold">{ord.orderId}</div>
                      <div className="text-[11px] text-[#8E887C]">{formatShortTime(ord.createdAt)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#F4F1EA] font-medium">{ord.boothName}</div>
                      <div className="text-[11px] text-[#8E887C]">{formatSourceLabel(ord.source)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#E5E0D5]">{ord.itemTitle}</div>
                      <div className="text-[11px] text-[#8E887C] font-mono tabular-nums">
                        NT$ {ord.unitPriceNtd.toLocaleString()} × {ord.quantity}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-[#E5E0D5]">{ord.customerName}</div>
                      <div className="text-[11px] text-[#8E887C] font-mono">
                        {ord.contactMasked}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#F4F1EA]">
                      NT$ {ord.amountNtd.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                      NT$ {ord.hostCommissionNtd.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#D4A553]">
                      {ord.referrerBonusNtd > 0 ? (
                        <span>
                          NT$ {ord.referrerBonusNtd.toLocaleString()}
                          <span className="block text-[10px] text-[#8E887C]">
                            {ord.referrerCode}
                          </span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
