/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Gauge,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { buildAuthHeaders } from '../../services/confidentialApiClient';

export type LightBoxPlanTier = 'trial_30d' | 'standard_200' | 'pro_500';
export type RenewalTargetPlan = 'standard_200' | 'pro_500' | 'addon_100gb';

export interface LightBoxRenewalRequestItem {
  requestId: string;
  accountKey: string;
  displayName: string;
  targetPlan: RenewalTargetPlan;
  amountNtd: number;
  paymentMethod: 'bank_transfer' | 'line_pay' | 'cash_agent';
  paymentLast5: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
}

export interface LightBoxSubscriptionSnapshot {
  accountKey: string;
  displayName: string;
  plan: LightBoxPlanTier;
  planLabel: string;
  monthlyPriceNtd: number;
  status: 'active' | 'expired' | 'suspended';
  canBroadcast: boolean;
  canUseCloudSfu: boolean;
  cloudSfuQuotaExhausted: boolean;
  daysRemaining: number;
  trialStartedAt: string;
  expiresAt: string;
  usageMonth: string;
  sfuQuotaGb: number;
  sfuUsedGb: number;
  sfuRemainingGb: number;
  sfuUsagePct: number;
  totalBroadcastMinutes: number;
  pendingRequests: LightBoxRenewalRequestItem[];
}

interface LightBoxSubscriptionCardProps {
  subscription: LightBoxSubscriptionSnapshot;
  isHqAdmin: boolean;
  apiBase?: string;
  onSubscriptionUpdated: (next: LightBoxSubscriptionSnapshot) => void;
  onOpenPersonalBundle?: () => void;
}

export const LightBoxSubscriptionCard: React.FC<LightBoxSubscriptionCardProps> = ({
  subscription,
  isHqAdmin,
  apiBase = '',
  onSubscriptionUpdated,
  onOpenPersonalBundle,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [targetPlan, setTargetPlan] = useState<RenewalTargetPlan>(
    subscription.plan === 'pro_500' && subscription.cloudSfuQuotaExhausted
      ? 'addon_100gb'
      : subscription.plan === 'pro_500'
      ? 'pro_500'
      : 'standard_200'
  );
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'line_pay' | 'cash_agent'>(
    'bank_transfer'
  );
  const [paymentLast5, setPaymentLast5] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [adminWorking, setAdminWorking] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const normalizedBase = apiBase.trim().replace(/\/+$/, '');

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/live/subscription/renewal-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildAuthHeaders(),
        },
        body: JSON.stringify({
          accountKey: subscription.accountKey,
          displayName: subscription.displayName,
          targetPlan,
          paymentMethod,
          paymentLast5,
          note,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        snapshot?: LightBoxSubscriptionSnapshot;
        request?: LightBoxRenewalRequestItem;
      };
      if (!resp.ok || !data.ok || !data.snapshot) {
        setFeedback({ kind: 'err', text: data.error || '提交續約／升級申請失敗' });
        return;
      }
      onSubscriptionUpdated(data.snapshot);
      setPaymentLast5('');
      setNote('');
      setFeedback({
        kind: 'ok',
        text: `已送出申請單 ${data.request?.requestId || ''}（NT$ ${data.request?.amountNtd || 0}），總部對帳確認後立即開通生效！`,
      });
    } catch {
      setFeedback({ kind: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHqQuickAction = async (payload: Record<string, unknown>, okLabel: string) => {
    setAdminWorking(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/live/subscription/admin/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...buildAuthHeaders(),
        },
        body: JSON.stringify({
          accountKey: subscription.accountKey,
          displayName: subscription.displayName,
          ...payload,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        snapshot?: LightBoxSubscriptionSnapshot;
      };
      if (!resp.ok || !data.ok || !data.snapshot) {
        setFeedback({ kind: 'err', text: data.error || '總部切換方案失敗' });
        return;
      }
      onSubscriptionUpdated(data.snapshot);
      setFeedback({ kind: 'ok', text: okLabel });
    } catch {
      setFeedback({ kind: 'err', text: '操作失敗，請稍後再試' });
    } finally {
      setAdminWorking(false);
    }
  };

  const expiryText = (() => {
    try {
      return new Date(subscription.expiresAt).toLocaleDateString('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    } catch {
      return subscription.expiresAt;
    }
  })();

  const statusTone = !subscription.canBroadcast
    ? 'border-rose-500/70 bg-rose-950/30'
    : subscription.plan === 'pro_500'
    ? 'border-[#E5A93B]/80 bg-[#E5A93B]/10'
    : 'border-emerald-500/50 bg-emerald-950/25';

  return (
    <section className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${statusTone}`}>
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0B0C0E] border border-[#E5A93B]/60 text-[11px] font-extrabold text-[#E5A93B]">
              {subscription.plan === 'pro_500' ? (
                <Crown className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{subscription.planLabel}</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                subscription.canBroadcast
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {subscription.status === 'suspended'
                ? '已暫停'
                : subscription.canBroadcast
                ? `剩餘 ${subscription.daysRemaining} 天（至 ${expiryText}）`
                : '方案已到期（開播已鎖定）'}
            </span>
          </div>
          <p className="text-[11px] text-[#D1D5DB] leading-relaxed">
            光匣自主獨立直播：免簽約、免培訓、不公開於百貨大廳，純靠您的專屬 QR Code 自主分享（會員編號{' '}
            <span className="font-mono text-[#E5A93B]">{subscription.accountKey}</span>）。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenPersonalBundle && (
            <button
              type="button"
              onClick={onOpenPersonalBundle}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>個人月租合購（1～12人會議＋單向直播）</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{drawerOpen ? '收合方案面板' : '續約 200 ／ 升級 500 三引擎'}</span>
          </button>
        </div>
      </div>

      {/* Pro-500 Monthly 100GB Cloud SFU Safety Cap Meter */}
      {subscription.plan === 'pro_500' ? (
        <div className="rounded-xl bg-[#0B0C0E]/85 border border-[#262B36] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-white inline-flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              <span>本月雲端 SFU 高速流量額度（{subscription.usageMonth}）</span>
            </span>
            <span className="font-mono tabular-nums text-emerald-300 font-bold">
              已用 {subscription.sfuUsedGb.toFixed(2)} / {subscription.sfuQuotaGb} GB
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#1F2430] overflow-hidden">
            <div
              className={`h-full transition-all ${
                subscription.sfuUsagePct >= 90
                  ? 'bg-rose-500'
                  : subscription.sfuUsagePct >= 70
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, subscription.sfuUsagePct)}%` }}
            />
          </div>
          <p className="text-[10px] text-[#9CA3AF]">
            {subscription.cloudSfuQuotaExhausted
              ? '本月雲端高速額度已滿，開播將自動安全回落至「內建 P2P 直連」不爆帳；可隨時加購 +100 GB 流量包。'
              : `剩餘 ${subscription.sfuRemainingGb.toFixed(2)} GB 可供 Cloudflare / LiveKit 百人流暢觀看，超額自動回落 P2P 零成本備援。`}
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B0C0E]/75 border border-[#262B36] px-3 py-2 text-[11px] text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              目前方案使用 <strong className="text-white">內建 P2P 極速直連</strong>（適合 2–4 人雙向視訊，零流量費）。升級{' '}
              <strong className="text-[#E5A93B]">NT$ 500／月</strong> 立即解鎖 Cloudflare ＋ LiveKit 百人三引擎（含每月 100 GB）。
            </span>
          </span>
        </div>
      )}

      {!subscription.canBroadcast && (
        <div className="rounded-xl bg-rose-950/70 border border-rose-500/70 px-3 py-2 text-xs text-rose-200 font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            您的 30 天免費體驗或月租方案已到期，開播已暫時鎖定（已拍攝作品均完整保留）；請點上方按鈕提交續約申請即可立即恢復！
          </span>
        </div>
      )}

      {subscription.pendingRequests.length > 0 && (
        <div className="rounded-xl bg-amber-950/45 border border-amber-500/50 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            您有 {subscription.pendingRequests.length} 筆待審核續約／升級申請（單號{' '}
            <span className="font-mono">{subscription.pendingRequests[0].requestId}</span> · NT${' '}
            {subscription.pendingRequests[0].amountNtd}），總部對帳核准後自動生效。
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-950/60 border border-emerald-500/60 text-emerald-200'
              : 'bg-rose-950/60 border border-rose-500/60 text-rose-200'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {drawerOpen && (
        <form
          onSubmit={handleSubmitRenewal}
          className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3.5 space-y-3"
        >
          <div className="text-xs font-extrabold text-white">選擇續約／升級方案（每月 30 天）</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'standard_200' as const,
                  title: '標準獨立版',
                  price: 'NT$ 200／月',
                  desc: '內建 P2P 1080p 直連・2–4人面對面雙向視訊／長輩關懷／看寶寶',
                  disabled: false,
                },
                {
                  id: 'pro_500' as const,
                  title: '三引擎專業版',
                  price: 'NT$ 500／月',
                  desc: '解鎖 Cloudflare＋LiveKit＋P2P・10–100 人穩定觀看・每月含 100 GB',
                  disabled: false,
                },
                {
                  id: 'addon_100gb' as const,
                  title: '流量加購包',
                  price: 'NT$ 250／+100 GB',
                  desc: '僅限專業版當月雲端額度用罄時加購，立即恢復百人高速推流',
                  disabled: subscription.plan !== 'pro_500',
                },
              ] as const
            ).map((opt) => {
              const active = targetPlan === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setTargetPlan(opt.id)}
                  className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                      : 'bg-[#15181F] border-[#262B36] text-[#9CA3AF] hover:border-[#4B5563]'
                  }`}
                >
                  <div className="text-xs font-extrabold text-white">{opt.title}</div>
                  <div className="text-xs font-mono font-extrabold text-[#E5A93B] mt-0.5">
                    {opt.price}
                  </div>
                  <p className="text-[10px] text-[#9CA3AF] leading-relaxed mt-1">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#9CA3AF]">付款方式</span>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as 'bank_transfer' | 'line_pay' | 'cash_agent')
                }
                className="w-full h-10 px-3 rounded-lg bg-[#15181F] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
              >
                <option value="bank_transfer">銀行轉帳／ATM</option>
                <option value="line_pay">LINE Pay 掃碼</option>
                <option value="cash_agent">業務專員／門市代收</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#9CA3AF]">
                帳號後五碼／交易單號
              </span>
              <input
                type="text"
                value={paymentLast5}
                onChange={(e) => setPaymentLast5(e.target.value)}
                placeholder="例如：83921"
                className="w-full h-10 px-3 rounded-lg bg-[#15181F] border border-[#262B36] text-xs font-mono text-white focus:border-[#E5A93B] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-[#9CA3AF]">備註（選填）</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：升級百人團購方案"
                className="w-full h-10 px-3 rounded-lg bg-[#15181F] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10px] text-[#9CA3AF]">
              提交後將即時送入總部訂閱審核台，確認收款後自動加值 30 天並解鎖對應引擎。
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {submitting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>送出續約／升級申請</span>
            </button>
          </div>

          {/* HQ Quick Switch Bar for Immediate Testing & Internal Operations */}
          {isHqAdmin && (
            <div className="pt-2.5 border-t border-[#262B36] flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-[#E5A93B] mr-1">總部快捷測試／開通：</span>
              <button
                type="button"
                disabled={adminWorking}
                onClick={() =>
                  void handleHqQuickAction(
                    { plan: 'standard_200', status: 'active', addDays: 30 },
                    '已由總部立即開通「標準獨立版 NT$ 200／月」（+30天）'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-sky-500/40 text-sky-300 text-[10px] font-bold cursor-pointer"
              >
                開通 200 標準版
              </button>
              <button
                type="button"
                disabled={adminWorking}
                onClick={() =>
                  void handleHqQuickAction(
                    { plan: 'pro_500', status: 'active', addDays: 30, resetSfuUsed: true },
                    '已由總部立即開通「三引擎專業版 NT$ 500／月」（含 100 GB）'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/50 text-[#E5A93B] text-[10px] font-bold cursor-pointer"
              >
                開通 500 三引擎專業版
              </button>
              <button
                type="button"
                disabled={adminWorking}
                onClick={() =>
                  void handleHqQuickAction(
                    { status: 'expired' },
                    '已切換為「方案到期」狀態，可測試開播鎖定防護'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-rose-500/40 text-rose-300 text-[10px] font-bold cursor-pointer"
              >
                模擬到期鎖定
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
};
