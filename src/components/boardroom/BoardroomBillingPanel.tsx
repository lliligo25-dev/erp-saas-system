/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';

export type BoardroomPlanId =
  | 'trial_14d'
  | 'personal_bundle_680'
  | 'personal_bundle_980'
  | 'sme_1200'
  | 'flagship_2900'
  | 'private_8800';
export type BoardroomRequestTarget =
  | 'personal_bundle_680'
  | 'personal_bundle_980'
  | 'sme_1200'
  | 'flagship_2900'
  | 'private_8800'
  | 'addon_200gb';

export interface BoardroomSubscriptionSnapshot {
  companyKey: string;
  companyName: string;
  plan: BoardroomPlanId;
  planLabel: string;
  monthlyPriceNtd: number;
  maxParticipants: number;
  status: 'active' | 'expired' | 'suspended';
  canHostMeeting: boolean;
  canUseCloudSfu: boolean;
  cloudSfuQuotaExhausted: boolean;
  daysRemaining: number;
  expiresAt: string;
  usageMonth: string;
  sfuQuotaGb: number;
  sfuUsedGb: number;
  sfuRemainingGb: number;
  sfuUsagePct: number;
  totalMeetingMinutes: number;
  totalMeetingsHosted: number;
}

interface BillingRequestRecord {
  requestId: string;
  companyKey: string;
  companyName: string;
  contactName: string;
  targetPlan: BoardroomRequestTarget;
  amountNtd: number;
  paymentMethod: 'bank_transfer' | 'corporate_invoice' | 'line_pay';
  paymentRef: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
}

interface ActiveBoardroomSummary {
  roomId: string;
  companyKey: string;
  title: string;
  hostName: string;
  participantCount: number;
  maxParticipants: number;
  sfuEngine: string;
  breakoutActive: boolean;
  transcriptCount: number;
  createdAt: string;
}

interface AdminOverviewPayload {
  subscriptions: BoardroomSubscriptionSnapshot[];
  requests: BillingRequestRecord[];
  activeRooms: ActiveBoardroomSummary[];
  stats: {
    totalCompanies: number;
    activeCompanies: number;
    pendingRequests: number;
    monthlyRecurringRevenueNtd: number;
    totalArchives: number;
  };
}

interface BoardroomBillingPanelProps {
  companyKey: string;
  companyName: string;
  snapshot: BoardroomSubscriptionSnapshot | null;
  isHqAdmin: boolean;
  onRefreshSubscription: () => Promise<void>;
}

const PLAN_CARDS: Array<{
  id: Exclude<BoardroomRequestTarget, 'addon_200gb'>;
  name: string;
  priceNtd: number;
  seats: string;
  breakouts: string;
  cloudGb: string;
  highlight?: boolean;
  features: string[];
}> = [
  {
    id: 'sme_1200',
    name: '中小企業全公司包月',
    priceNtd: 1200,
    seats: '單場嚴格 1～12 人同步高畫質（超出 12 人無法進入）',
    breakouts: '最多 4 間分組討論室',
    cloudGb: '每月 150 GB 雲端 SFU（超額自動降 P2P）',
    features: [
      '適用商務會議／家族聚會／高管 AI 會議（全公司不限帳號）',
      '多人簡報共享 + 即時語音轉逐字稿',
      'Gemini AI 高管會議紀要 + 寫入 ERP 代辦',
      '防外洩動態浮水印 + 等候室鎖門',
    ],
  },
  {
    id: 'flagship_2900',
    name: '高管旗艦 AI 會議版',
    priceNtd: 2900,
    seats: '單場嚴格 1～12 人同步高畫質（超出 12 人無法進入）',
    breakouts: '最多 8 間分組討論室',
    cloudGb: '每月 400 GB 雲端三引擎 SFU',
    highlight: true,
    features: [
      'LiveKit Cloud / Cloudflare Realtime 雙雲端 SFU',
      '分組倒數計時、跨組廣播、一鍵召回全員',
      'AI 自動分組彙整亮點 + 一鍵批量寫入 ERP TODO_T',
      '完整歷史會議紀要雲端檔案庫與 Markdown 匯出',
    ],
  },
  {
    id: 'private_8800',
    name: '大型企業私有部署版',
    priceNtd: 8800,
    seats: '單場嚴格 1～12 人同步高畫質（超出 12 人無法進入）',
    breakouts: '最多 16 間分組討論室',
    cloudGb: '不限雲端流量（支援自架 LiveKit 節點）',
    features: [
      '最高機密隔離：自有網域、獨立資料庫與專線節點',
      '董事會等級動態浮水印與稽核軌跡',
      '客製 ERP 流程與 Google Sheets 試算表雙向同步',
      '總部專屬顧問協助導入與教育訓練',
    ],
  },
];

const TARGET_LABEL: Record<BoardroomRequestTarget, string> = {
  personal_bundle_680: '個人全能標準月租合購・會議＋單向直播 (NT$ 680)',
  personal_bundle_980: '個人全能百人專業月租合購・會議＋單向直播 (NT$ 980)',
  sme_1200: '中小企業包月 (NT$ 1,200)',
  flagship_2900: '高管旗艦 AI 版 (NT$ 2,900)',
  private_8800: '大型企業私有版 (NT$ 8,800)',
  addon_200gb: '雲端流量加購 +200 GB (NT$ 400)',
};

export const BoardroomBillingPanel: React.FC<BoardroomBillingPanelProps> = ({
  companyKey,
  companyName,
  snapshot,
  isHqAdmin,
  onRefreshSubscription,
}) => {
  const [subTab, setSubTab] = useState<'plans' | 'hq_admin'>('plans');
  const [selectedTarget, setSelectedTarget] = useState<BoardroomRequestTarget>('flagship_2900');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'corporate_invoice' | 'line_pay'>('bank_transfer');
  const [paymentLast5, setPaymentLast5] = useState('');
  const [contactName, setContactName] = useState(companyName || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [adminData, setAdminData] = useState<AdminOverviewPayload | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);

  const loadAdminOverview = useCallback(async () => {
    if (!isHqAdmin) return;
    setLoadingAdmin(true);
    try {
      const resp = await fetch('/api/boardroom/subscription/admin/list', {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        const totals = data.totals || {};
        setAdminData({
          subscriptions: data.subscriptions || [],
          requests: data.recentRequests || data.pendingRequests || [],
          activeRooms: data.activeRooms || [],
          stats: {
            totalCompanies: totals.totalCompanies || 0,
            activeCompanies: totals.activePaidCompanies || 0,
            pendingRequests: totals.pendingRequests || 0,
            monthlyRecurringRevenueNtd: totals.estimatedMrrNtd || 0,
            totalArchives: totals.totalArchives || 0,
          },
        });
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingAdmin(false);
    }
  }, [isHqAdmin]);

  useEffect(() => {
    if (subTab === 'hq_admin' && isHqAdmin) {
      void loadAdminOverview();
    }
  }, [subTab, isHqAdmin, loadAdminOverview]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/boardroom/subscription/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          companyKey,
          companyName,
          targetPlan: selectedTarget,
          paymentMethod,
          paymentRef: paymentLast5.trim(),
          contactName: contactName.trim() || companyName,
          note: note.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ type: 'err', text: data.error || '送出申請失敗，請確認欄位' });
      } else {
        setFeedback({
          type: 'ok',
          text: `已送出「${TARGET_LABEL[selectedTarget]}」申請單（${data.request?.requestId || ''}），總部核准後將即時自動開通。`,
        });
        setPaymentLast5('');
        setNote('');
        await onRefreshSubscription();
        if (isHqAdmin) {
          void loadAdminOverview();
        }
      }
    } catch {
      setFeedback({ type: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHqReview = async (requestId: string, action: 'approve' | 'reject') => {
    setAdminBusyId(requestId);
    setFeedback(null);
    try {
      const resp = await fetch('/api/boardroom/subscription/admin/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          requestId,
          action,
          reviewNote: action === 'approve' ? '總部財務確認入帳並自動開通' : '請補齊匯款後五碼或聯繫總部',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ type: 'err', text: data.error || '審核操作失敗' });
      } else {
        setFeedback({
          type: 'ok',
          text: action === 'approve' ? `申請單 ${requestId} 已核准並即時延長方案效期` : `申請單 ${requestId} 已駁回`,
        });
        await onRefreshSubscription();
        await loadAdminOverview();
      }
    } catch {
      setFeedback({ type: 'err', text: '審核連線失敗' });
    } finally {
      setAdminBusyId(null);
    }
  };

  const handleHqQuickSwitch = async (
    targetCompanyKey: string,
    targetCompanyName: string,
    plan: BoardroomPlanId
  ) => {
    setAdminBusyId(`${targetCompanyKey}-${plan}`);
    setFeedback(null);
    try {
      const resp = await fetch('/api/boardroom/subscription/admin/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          companyKey: targetCompanyKey,
          companyName: targetCompanyName,
          plan,
          status: 'active',
          addDays: 30,
          resetCloudUsed: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ type: 'err', text: data.error || '調整企業方案失敗' });
      } else {
        setFeedback({ type: 'ok', text: `已將 ${targetCompanyKey} 即時切換為 ${plan} 並重置流量` });
        await onRefreshSubscription();
        await loadAdminOverview();
      }
    } catch {
      setFeedback({ type: 'err', text: '操作失敗' });
    } finally {
      setAdminBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top strip: sub-tabs if HQ admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">企業全公司包月方案與總部收費管理</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            不同於 Zoom／Teams 按高管人頭計費，本系統採「全公司定額包月」，直接連動企業 ERP 代辦派工與三引擎 SFU 流量保護。
          </p>
        </div>
        {isHqAdmin && (
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-900 p-1 text-xs">
            <button
              type="button"
              onClick={() => setSubTab('plans')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                subTab === 'plans'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              企業方案與續約
            </button>
            <button
              type="button"
              onClick={() => setSubTab('hq_admin')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                subTab === 'hq_admin'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              總部收費審核後台
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
              : 'bg-rose-950/40 border-rose-700/60 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            關閉
          </button>
        </div>
      )}

      {subTab === 'plans' ? (
        <>
          {/* Current Subscription KPI Row */}
          {snapshot && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>目前授權方案</span>
                  <Building2 className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="mt-2 text-base font-semibold text-slate-100">{snapshot.planLabel}</div>
                <div className="mt-1 text-xs text-slate-400 font-mono">{snapshot.companyKey}</div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>方案效期</span>
                  <Clock className="w-4 h-4 text-sky-400" />
                </div>
                <div className="mt-2 text-xl font-semibold text-slate-100 tabular-nums">
                  {snapshot.daysRemaining} <span className="text-xs font-normal text-slate-400">天剩餘</span>
                </div>
                <div className="mt-1 text-xs text-slate-400 tabular-nums">
                  到期日：{snapshot.expiresAt.slice(0, 10)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>單場席次與累積場次</span>
                  <Users className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-2 text-xl font-semibold text-slate-100 tabular-nums">
                  {Math.min(12, snapshot.maxParticipants || 12)}{' '}
                  <span className="text-xs font-normal text-slate-400">人上限（第 13 人無法進入）</span>
                </div>
                <div className="mt-1 text-xs text-slate-400 tabular-nums">
                  已召開 {snapshot.totalMeetingsHosted} 場 · 累積 {snapshot.totalMeetingMinutes} 分鐘
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>本月雲端 SFU 流量</span>
                  <HardDrive className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-2 text-base font-semibold text-slate-100 tabular-nums">
                  {snapshot.sfuQuotaGb < 0
                    ? '不限流量（私有節點）'
                    : `${snapshot.sfuUsedGb.toFixed(2)} / ${snapshot.sfuQuotaGb} GB`}
                </div>
                {snapshot.sfuQuotaGb >= 0 && (
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        snapshot.sfuUsagePct >= 90
                          ? 'bg-rose-500'
                          : snapshot.sfuUsagePct >= 70
                          ? 'bg-amber-500'
                          : 'bg-indigo-500'
                      }`}
                      style={{ width: `${Math.min(100, snapshot.sfuUsagePct)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Plan Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {PLAN_CARDS.map((plan) => {
              const isCurrent = snapshot?.plan === plan.id;
              const isSelected = selectedTarget === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                    plan.highlight
                      ? 'bg-slate-900 border-indigo-500/70'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-100">{plan.name}</h3>
                      {isCurrent && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300">
                          目前使用中
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-white tabular-nums">
                        NT$ {plan.priceNtd.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-400">/ 月（全公司不限帳號）</span>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs text-slate-300">
                      <div>{plan.seats}</div>
                      <div>{plan.breakouts}</div>
                      <div className="text-indigo-300">{plan.cloudGb}</div>
                    </div>
                    <ul className="mt-4 space-y-2 text-xs text-slate-300">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTarget(plan.id)}
                    className={`mt-5 w-full py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {isSelected ? '已選擇此方案（請於下方送出申請）' : '選擇此方案升級／續約'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Comparison vs Zoom / Teams + Billing Request Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/80 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 mb-3">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>為何能直接勝過 Zoom／Teams？（30 位主管團隊月費實算）</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">比較項目</th>
                      <th className="py-2 px-3 font-medium">Zoom / Teams 商用版</th>
                      <th className="py-2 pl-3 font-medium text-indigo-300">本系統高管 AI 會議室</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-slate-300">
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-400">計費模式</td>
                      <td className="py-2.5 px-3 tabular-nums">按人頭 NT$ 500–800/人/月（30 人約 NT$ 18,000）</td>
                      <td className="py-2.5 pl-3 font-semibold text-emerald-300 tabular-nums">
                        全公司定額包月 NT$ 1,200 – 2,900（省 85%）
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-400">AI 會議紀要與派工</td>
                      <td className="py-2.5 px-3">僅純文字摘要，仍須人工複製進 ERP</td>
                      <td className="py-2.5 pl-3 text-slate-100">
                        Gemini 繁中結構化決議，一鍵寫入 ERP TODO_T＋雲端試算表
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-400">分組討論彙整</td>
                      <td className="py-2.5 px-3">分組結束後須靠各組口頭回報</td>
                      <td className="py-2.5 pl-3 text-slate-100">
                        逐字稿自動標註組別，AI 一次彙整 A/B/C 各組核心亮點
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-400">企業防外洩</td>
                      <td className="py-2.5 px-3">高階企業版才開放浮水印</td>
                      <td className="py-2.5 pl-3 text-slate-100">
                        全方案內建動態帳號浮水印、等候室審核與一鍵鎖門
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <form
              onSubmit={handleSubmitRequest}
              className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <CreditCard className="w-4 h-4 text-amber-400" />
                  <span>送出月租開通／流量加購申請</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTarget('addon_200gb')}
                  className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer"
                >
                  單獨加購 +200GB (NT$400)
                </button>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">申請項目</label>
                <select
                  value={selectedTarget}
                  onChange={(e) => setSelectedTarget(e.target.value as BoardroomRequestTarget)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="sme_1200">中小企業全公司包月 — NT$ 1,200 / 月（1～12人 · 150GB）</option>
                  <option value="flagship_2900">高管旗艦 AI 會議版 — NT$ 2,900 / 月（1～12人 · 400GB）</option>
                  <option value="private_8800">大型企業私有部署版 — NT$ 8,800 / 月（1～12人 · 不限流量）</option>
                  <option value="addon_200gb">雲端三引擎流量加購包 +200 GB — NT$ 400</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">付款方式</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as 'bank_transfer' | 'corporate_invoice' | 'line_pay'
                      )
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="bank_transfer">銀行匯款 / 企業轉帳</option>
                    <option value="corporate_invoice">公司統編開立發票請款</option>
                    <option value="line_pay">LINE Pay 商務收款</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">帳號後五碼 / 統編</label>
                  <input
                    type="text"
                    value={paymentLast5}
                    onChange={(e) => setPaymentLast5(e.target.value)}
                    placeholder="例：88219"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">聯絡窗口姓名</label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="例：陳總經理特助"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">備註說明</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="選填（如發票抬頭）"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                <span>{submitting ? '送出申請中...' : `送出「${TARGET_LABEL[selectedTarget]}」申請`}</span>
              </button>
            </form>
          </div>
        </>
      ) : (
        /* HQ Admin Panel */
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-400">
              總部專屬收費審核與即時監控面板（核准後自動延期 30 天或即時加發雲端流量）
            </div>
            <button
              type="button"
              onClick={() => void loadAdminOverview()}
              disabled={loadingAdmin}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
              <span>重新整理</span>
            </button>
          </div>

          {adminData && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs text-slate-400">簽約／試用企業</div>
                  <div className="mt-1 text-xl font-bold text-white tabular-nums">
                    {adminData.stats.activeCompanies} / {adminData.stats.totalCompanies}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs text-slate-400">待審核月租申請</div>
                  <div className="mt-1 text-xl font-bold text-amber-300 tabular-nums">
                    {adminData.stats.pendingRequests}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs text-slate-400">預估月經常性收入 (MRR)</div>
                  <div className="mt-1 text-xl font-bold text-emerald-300 tabular-nums">
                    NT$ {adminData.stats.monthlyRecurringRevenueNtd.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs text-slate-400">進行中高管會議</div>
                  <div className="mt-1 text-xl font-bold text-sky-300 tabular-nums">
                    {adminData.activeRooms.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-xs text-slate-400">累積 AI 會議紀要</div>
                  <div className="mt-1 text-xl font-bold text-indigo-300 tabular-nums">
                    {adminData.stats.totalArchives}
                  </div>
                </div>
              </div>

              {/* Pending & Recent Requests */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">企業月租與流量加購申請單</h3>
                {adminData.requests.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4">目前尚無申請紀錄。</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-3">申請單號 / 企業</th>
                          <th className="py-2 px-3">申請方案與金額</th>
                          <th className="py-2 px-3">付款資訊</th>
                          <th className="py-2 px-3">狀態</th>
                          <th className="py-2 pl-3 text-right">總部核銷</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-slate-300">
                        {adminData.requests.map((reqItem) => (
                          <tr key={reqItem.requestId}>
                            <td className="py-2.5 pr-3">
                              <div className="font-mono text-slate-200">{reqItem.requestId}</div>
                              <div className="text-slate-400">
                                {reqItem.companyName} ({reqItem.companyKey})
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="text-slate-100 font-medium">
                                {TARGET_LABEL[reqItem.targetPlan] || reqItem.targetPlan}
                              </div>
                              <div className="text-emerald-300 tabular-nums">
                                NT$ {reqItem.amountNtd.toLocaleString()}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div>
                                {reqItem.paymentMethod === 'corporate_invoice'
                                  ? '公司統編請款'
                                  : reqItem.paymentMethod === 'line_pay'
                                  ? 'LINE Pay'
                                  : '銀行匯款'}{' '}
                                · {reqItem.paymentRef || '未填後五碼'}
                              </div>
                              <div className="text-slate-400">
                                {reqItem.contactName} {reqItem.note ? `· ${reqItem.note}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {reqItem.status === 'pending' && (
                                <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-700/60 text-amber-300">
                                  待總部審核
                                </span>
                              )}
                              {reqItem.status === 'approved' && (
                                <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-300">
                                  已核准開通
                                </span>
                              )}
                              {reqItem.status === 'rejected' && (
                                <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-700/60 text-rose-300">
                                  已駁回
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              {reqItem.status === 'pending' ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={adminBusyId === reqItem.requestId}
                                    onClick={() => void handleHqReview(reqItem.requestId, 'approve')}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    核准開通
                                  </button>
                                  <button
                                    type="button"
                                    disabled={adminBusyId === reqItem.requestId}
                                    onClick={() => void handleHqReview(reqItem.requestId, 'reject')}
                                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-900/60 text-rose-300 border border-slate-700 cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    駁回
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-500">{reqItem.reviewedBy || '—'}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Subscribed Companies Quick Control */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">所有企業高管會議室授權總覽</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3">企業代碼 / 名稱</th>
                        <th className="py-2 px-3">目前方案</th>
                        <th className="py-2 px-3">剩餘天數</th>
                        <th className="py-2 px-3">雲端流量</th>
                        <th className="py-2 pl-3 text-right">快速切換方案</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-300">
                      {adminData.subscriptions.map((sub) => (
                        <tr key={sub.companyKey}>
                          <td className="py-2.5 pr-3">
                            <div className="font-mono text-slate-100">{sub.companyKey}</div>
                            <div className="text-slate-400">{sub.companyName}</div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-200">{sub.planLabel}</td>
                          <td className="py-2.5 px-3 tabular-nums">{sub.daysRemaining} 天</td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {sub.sfuQuotaGb < 0
                              ? '不限流量'
                              : `${sub.sfuUsedGb.toFixed(2)} / ${sub.sfuQuotaGb} GB`}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {(['sme_1200', 'flagship_2900', 'private_8800'] as BoardroomPlanId[]).map(
                                (p) => (
                                  <button
                                    key={p}
                                    type="button"
                                    disabled={adminBusyId === `${sub.companyKey}-${p}`}
                                    onClick={() =>
                                      void handleHqQuickSwitch(sub.companyKey, sub.companyName, p)
                                    }
                                    className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                                      sub.plan === p
                                        ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                                    }`}
                                  >
                                    {p === 'sme_1200' ? '1200版' : p === 'flagship_2900' ? '2900版' : '8800版'}
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
