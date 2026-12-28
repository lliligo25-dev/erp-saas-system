/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  Film,
  Radio,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';

export type PersonalBundlePlanId = 'personal_bundle_680' | 'personal_bundle_980';

interface BundleBoardroomSnap {
  companyKey: string;
  companyName: string;
  plan: string;
  planLabel: string;
  monthlyPriceNtd: number;
  maxParticipants: number;
  status: 'active' | 'expired' | 'suspended';
  canHostMeeting: boolean;
  daysRemaining: number;
  sfuQuotaGb: number;
  sfuUsedGb: number;
}

interface BundleLiveSnap {
  accountKey: string;
  displayName: string;
  plan: string;
  planLabel: string;
  monthlyPriceNtd: number;
  status: 'active' | 'expired' | 'suspended';
  canBroadcast: boolean;
  daysRemaining: number;
  sfuQuotaGb: number;
  sfuUsedGb: number;
}

interface BundleOrderRecord {
  requestId: string;
  companyKey: string;
  companyName: string;
  contactName: string;
  targetPlan: PersonalBundlePlanId;
  amountNtd: number;
  paymentMethod: 'bank_transfer' | 'corporate_invoice' | 'line_pay' | 'cash_agent';
  paymentRef: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

interface PersonalBundleResponse {
  ok: boolean;
  accountKey: string;
  displayName: string;
  boardroom: BundleBoardroomSnap;
  live: BundleLiveSnap;
  freeTrial30dClaimed?: boolean;
  canClaimFreeTrial30d?: boolean;
  myRequests: BundleOrderRecord[];
  isHqAdmin: boolean;
  adminPendingBundleRequests: BundleOrderRecord[];
}

export interface PersonalMonthlyBundleModalProps {
  open: boolean;
  onClose: () => void;
  accountKey?: string;
  displayName?: string;
  apiBaseUrl?: string;
  onActivatedOrOrdered?: () => void;
}

interface BundleTierSpec {
  id: PersonalBundlePlanId;
  title: string;
  audience: string;
  priceNtd: number;
  originalPriceNtd: number;
  recommended?: boolean;
  meetingSpec: string;
  liveSpec: string;
  recordingSpec: string;
  quotaSpec: string;
  highlights: string[];
}

const PERSONAL_BUNDLE_TIERS: BundleTierSpec[] = [
  {
    id: 'personal_bundle_680',
    title: '個人全能標準月租',
    audience: '適合個人主播、講師、家庭親友與微型商家',
    priceNtd: 680,
    originalPriceNtd: 1400,
    meetingSpec: '1～12 人雙向視訊會議＋長輩極簡大字雙向框',
    liveSpec: '單向活動／商品直播・2～4 人雙向連麥（P2P 1080p）',
    recordingSpec: '免費 1080p 全高清一鍵錄影存檔與跨裝置回放',
    quotaSpec: '會議雲端 60 GB／月＋直播 P2P 零流量費',
    highlights: [
      '一次開通「1～12 人雙向會議室」＋「單向活動／購物直播間」雙權限',
      '內建長輩桌機獨立可調雙向框、手機三條線選單與即時回春美顏',
      '支援「純單向廣播」一鍵鎖定觀眾連麥，開講與賣貨不受干擾',
      '手機、平板、筆電與桌機免費 1080p 錄影存檔、重播與下載',
    ],
  },
  {
    id: 'personal_bundle_980',
    title: '個人全能百人專業月租',
    audience: '適合百人活動直播、購物帶貨主與高階個人顧問',
    priceNtd: 980,
    originalPriceNtd: 1700,
    recommended: true,
    meetingSpec: '1～12 人雙向視訊會議＋AI 會議紀要＋防偷拍浮水印',
    liveSpec: '10～100 人單向活動直播（三引擎）＋4K 劇院單向轉播',
    recordingSpec: '免費 1080p 全高清一鍵錄影存檔與跨裝置回放',
    quotaSpec: '會議 120 GB／月＋百人直播三引擎 100 GB／月',
    highlights: [
      '同步解鎖 Cloudflare＋LiveKit＋P2P 三引擎，百人同時觀看穩不卡頓',
      '含 1～12 人多方商務／家族雙向會議＋分組討論＋Gemini AI 會議紀要',
      '支援 4K 劇院單向轉播（千人活動／典禮／比賽＋線上簽到留檔）',
      '手機、平板、筆電與桌機免費 1080p 錄影存檔、重播與下載',
    ],
  },
];

const PAYMENT_LABEL: Record<BundleOrderRecord['paymentMethod'], string> = {
  bank_transfer: '銀行轉帳',
  line_pay: 'LINE Pay',
  cash_agent: '現金／總部代收',
  corporate_invoice: '企業請款',
};

const PLAN_SHORT_NAME: Record<PersonalBundlePlanId, string> = {
  personal_bundle_680: '個人全能標準月租 (NT$ 680)',
  personal_bundle_980: '個人全能百人專業月租 (NT$ 980)',
};

export const PersonalMonthlyBundleModal: React.FC<PersonalMonthlyBundleModalProps> = ({
  open,
  onClose,
  accountKey,
  displayName,
  apiBaseUrl = '',
  onActivatedOrOrdered,
}) => {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<PersonalBundleResponse | null>(null);

  const [selectedPlan, setSelectedPlan] = useState<PersonalBundlePlanId>('personal_bundle_980');
  const [contactName, setContactName] = useState(displayName || '');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'line_pay' | 'cash_agent'>(
    'bank_transfer'
  );
  const [paymentRef, setPaymentRef] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimingTrial, setClaimingTrial] = useState(false);
  const [adminBusyKey, setAdminBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const normalizedBase = apiBaseUrl.replace(/\/+$/, '');

  const fetchBundleState = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (accountKey) params.set('accountKey', accountKey);
      if (displayName) params.set('displayName', displayName);
      const resp = await fetch(
        `${normalizedBase}/api/personal-bundle/me${params.toString() ? `?${params.toString()}` : ''}`,
        { credentials: 'include', cache: 'no-store' }
      );
      const json = (await resp.json()) as PersonalBundleResponse & { error?: string };
      if (!resp.ok || !json.ok) {
        setLoadError(json.error || '目前無法載入個人月租權益資料');
      } else {
        setData(json);
        if (!contactName && json.displayName) {
          setContactName(json.displayName);
        }
      }
    } catch {
      setLoadError('連線失敗，請確認網路後再重試');
    } finally {
      setLoading(false);
    }
  }, [accountKey, displayName, normalizedBase, contactName]);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    void fetchBundleState();
  }, [open, fetchBundleState]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeTier =
    PERSONAL_BUNDLE_TIERS.find((t) => t.id === selectedPlan) || PERSONAL_BUNDLE_TIERS[1];

  const handleClaimFreeTrial30d = async () => {
    if (claimingTrial) return;
    setClaimingTrial(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/personal-bundle/claim-trial`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountKey: accountKey || data?.accountKey,
          displayName: contactName.trim() || displayName || data?.displayName,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setFeedback({ kind: 'err', text: json.error || '無法開通會員 30 天免費體驗' });
      } else {
        setFeedback({
          kind: 'ok',
          text: '已成功為您開通「會員免費體驗 30 天」！1～12 人雙向視訊會議、單向活動／購物直播與 1080p 高清錄影回放現在即可免費使用。',
        });
        await fetchBundleState();
        onActivatedOrOrdered?.();
      }
    } catch {
      setFeedback({ kind: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setClaimingTrial(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (paymentMethod === 'bank_transfer' && paymentRef.trim().length < 4) {
      setFeedback({
        kind: 'err',
        text: '銀行轉帳請填寫帳號後 5 碼或匯款交易編號，方便總部快速對帳開通。',
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/personal-bundle/order`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountKey: accountKey || data?.accountKey,
          displayName: contactName.trim() || displayName || data?.displayName,
          contactName: contactName.trim() || displayName || data?.displayName,
          targetPlan: selectedPlan,
          paymentMethod,
          paymentRef: paymentRef.trim(),
          note:
            note.trim() ||
            `個人合購：${activeTier.title}（1～12 人雙向會議＋單向活動直播＋免費 1080p 錄影回放）`,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setFeedback({ kind: 'err', text: json.error || '送出月租合購申請失敗' });
      } else {
        setPaymentRef('');
        setNote('');
        setFeedback({
          kind: 'ok',
          text: `已送出「${activeTier.title}（NT$ ${activeTier.priceNtd}/月）」申請（單號 ${json.request?.requestId || ''}）！總部確認入帳後將一次同步開通您的雙向會議與單向直播權限。`,
        });
        await fetchBundleState();
        onActivatedOrOrdered?.();
      }
    } catch {
      setFeedback({ kind: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHqInstantActivate = async (planId: PersonalBundlePlanId) => {
    if (adminBusyKey) return;
    setAdminBusyKey(`instant-${planId}`);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/personal-bundle/admin/instant-activate`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountKey: accountKey || data?.accountKey,
          displayName: contactName.trim() || displayName || data?.displayName,
          targetPlan: planId,
          days: 30,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setFeedback({ kind: 'err', text: json.error || '總部一鍵開通失敗' });
      } else {
        setFeedback({
          kind: 'ok',
          text: `總部已立即開通「${PLAN_SHORT_NAME[planId]}」30 天！雙向會議室（1～12 人）與單向活動直播雙系統已同步啟用。`,
        });
        await fetchBundleState();
        onActivatedOrOrdered?.();
      }
    } catch {
      setFeedback({ kind: 'err', text: '總部開通連線失敗，請稍後重試' });
    } finally {
      setAdminBusyKey(null);
    }
  };

  const handleHqReviewRequest = async (requestId: string, action: 'approve' | 'reject') => {
    if (adminBusyKey) return;
    setAdminBusyKey(`${action}-${requestId}`);
    setFeedback(null);
    try {
      const resp = await fetch(`${normalizedBase}/api/boardroom/subscription/admin/review`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          action,
          reviewNote:
            action === 'approve'
              ? '總部核准個人合購月租，已同步開通 1～12 人雙向會議與單向直播 30 天'
              : '資料待補件',
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        setFeedback({ kind: 'err', text: json.error || '審核操作失敗' });
      } else {
        setFeedback({
          kind: 'ok',
          text:
            action === 'approve'
              ? `已核准申請單 ${requestId}，並同步開通雙向會議室＋單向活動直播 30 天！`
              : `已退回申請單 ${requestId}。`,
        });
        await fetchBundleState();
        onActivatedOrOrdered?.();
      }
    } catch {
      setFeedback({ kind: 'err', text: '審核連線失敗，請稍後重試' });
    } finally {
      setAdminBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="專屬個人月租合購中心"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#0C1018] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-[#101622]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-bold text-white tracking-tight">
              專屬個人月租合購中心
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              1～12 人雙向視訊會議 · 單向活動／購物直播 · 免費 1080p 全高清錄影存檔與回放，一次合購同步開通
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchBundleState()}
              disabled={loading}
              aria-label="重新整理權益狀態"
              className="h-10 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">更新狀態</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉個人月租合購中心"
              className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {/* Current Dual-System Entitlement Strip */}
          {loadError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void fetchBundleState()}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                重新載入
              </button>
            </div>
          ) : loading && !data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-20 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
              <div className="h-20 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
            </div>
          ) : data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#131924] border border-slate-800 px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>1～12 人雙向視訊會議權益</span>
                  </div>
                  <div className="text-sm font-bold text-white mt-1 truncate">
                    {data.boardroom.planLabel}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 tabular-nums">
                    帳號 {data.accountKey} ·{' '}
                    <span
                      className={
                        data.boardroom.canHostMeeting ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                      }
                    >
                      {data.boardroom.canHostMeeting
                        ? `使用中（剩 ${data.boardroom.daysRemaining} 天）`
                        : '已到期（續約即恢復）'}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-xs text-slate-400">本月會議額度</div>
                  <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                    {data.boardroom.sfuQuotaGb < 0
                      ? '不限'
                      : `${data.boardroom.sfuUsedGb}/${data.boardroom.sfuQuotaGb} GB`}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#131924] border border-slate-800 px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>單向活動／購物直播權益</span>
                  </div>
                  <div className="text-sm font-bold text-white mt-1 truncate">
                    {data.live.planLabel}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 tabular-nums">
                    錄影回放免費無限次 ·{' '}
                    <span
                      className={
                        data.live.canBroadcast ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                      }
                    >
                      {data.live.canBroadcast
                        ? `使用中（剩 ${data.live.daysRemaining} 天）`
                        : '已到期（續約即恢復）'}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-xs text-slate-400">直播雲端額度</div>
                  <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                    {data.live.sfuQuotaGb > 0
                      ? `${data.live.sfuUsedGb}/${data.live.sfuQuotaGb} GB`
                      : 'P2P 免流量費'}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Member Free 30-Day Trial Card */}
          <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-bold text-emerald-300">
                新會員專屬福利 · NT$ 0 免綁卡 · 到期不自動扣款
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                會員免費體驗 30 天（雙向會議＋單向直播＋1080p 錄影全開放）
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                立即開通完整 30 天體驗：含 <strong className="text-white">1～12 人雙向視訊會議（40 GB 雲端額度）</strong>、
                <strong className="text-white">單向活動／購物直播（P2P 1080p 直連）</strong>、長輩極簡大字雙向框與
                <strong className="text-emerald-300">免費 1080p 高清一鍵錄影存檔與跨裝置回放</strong>。
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-1.5">
              {data?.freeTrial30dClaimed ? (
                <div className="h-11 px-4 rounded-xl bg-emerald-900/50 border border-emerald-500/50 text-emerald-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    已開通 30 天免費體驗（剩 {data.boardroom.daysRemaining} 天）
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={claimingTrial || loading}
                  onClick={() => void handleClaimFreeTrial30d()}
                  className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0C0E] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-md transition-colors disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>{claimingTrial ? '正在開通 30 天體驗...' : '一鍵免費開通 30 天體驗'}</span>
                </button>
              )}
              <span className="text-[11px] text-slate-400 text-center sm:text-right">
                每組會員帳號限免費開通 1 次
              </span>
            </div>
          </div>

          {/* Two Personal All-in-One Plan Cards */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-white">01. 選擇專屬個人月租合購方案（每月 30 天）</h3>
              <span className="text-xs text-slate-400">
                一次付款同時啟用「雙向會議」與「單向直播」，皆附免費 1080p 錄影存檔
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PERSONAL_BUNDLE_TIERS.map((tier) => {
                const isSelected = selectedPlan === tier.id;
                const savedNtd = tier.originalPriceNtd - tier.priceNtd;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedPlan(tier.id)}
                    className={`text-left rounded-xl p-4 sm:p-5 border transition-colors cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#171E2C] border-[#E5A93B] ring-1 ring-[#E5A93B]/60'
                        : 'bg-[#121722] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-amber-300 font-semibold">
                            {tier.recommended ? '最多個人主播選用 · 百人單向＋12人雙向' : '輕量合購 · 單向直連＋12人雙向'}
                          </div>
                          <div className="text-lg font-bold text-white mt-0.5">{tier.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{tier.audience}</div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-xs text-slate-500 line-through">
                            原價 NT$ {tier.originalPriceNtd.toLocaleString()}
                          </div>
                          <div className="text-2xl font-mono font-extrabold text-[#E5A93B] leading-tight">
                            NT$ {tier.priceNtd}
                            <span className="text-xs font-sans font-medium text-slate-400"> / 月</span>
                          </div>
                          <div className="text-[11px] text-emerald-400 font-semibold">
                            合購現省 NT$ {savedNtd}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/90 space-y-2 text-xs text-slate-200">
                        {tier.highlights.map((line) => (
                          <div key={line} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span className="leading-relaxed">{line}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-mono tabular-nums">{tier.quotaSpec}</span>
                      <span
                        className={`font-bold ${
                          isSelected ? 'text-[#E5A93B]' : 'text-slate-400'
                        }`}
                      >
                        {isSelected ? '已選取此方案' : '點此選擇'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transparent Spec Comparison Table */}
          <div className="rounded-xl border border-slate-800 bg-[#111620] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 px-4 font-semibold">功能項目</th>
                  <th className="py-2.5 px-4 font-semibold text-slate-200">
                    個人全能標準（NT$ 680／月）
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-[#E5A93B]">
                    個人全能百人專業（NT$ 980／月）
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200 tabular-nums">
                <tr>
                  <td className="py-2.5 px-4 text-slate-400">雙向視訊會議</td>
                  <td className="py-2.5 px-4">1～12 人同步雙向＋長輩大字雙向框（60 GB）</td>
                  <td className="py-2.5 px-4">1～12 人同步雙向＋AI 紀要＋防偷拍浮水印（120 GB）</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-400">單向活動／購物直播</td>
                  <td className="py-2.5 px-4">P2P 1080p 直連・可一鍵切換純單向廣播</td>
                  <td className="py-2.5 px-4">三引擎 10～100 人單向活動（100 GB）＋4K 劇院轉播</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-400">一鍵錄影存檔與回放</td>
                  <td className="py-2.5 px-4 text-emerald-300">
                    免費 1080p Full HD 錄影・手機／平板／筆電／桌機高清重播下載
                  </td>
                  <td className="py-2.5 px-4 text-emerald-300">
                    免費 1080p Full HD 錄影・手機／平板／筆電／桌機高清重播下載
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 border text-xs sm:text-sm font-medium flex items-start gap-2.5 ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/50 text-rose-200'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* One-Click Checkout Form */}
          <form
            onSubmit={handleSubmitOrder}
            className="rounded-xl border border-slate-800 bg-[#131924] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#E5A93B]" />
                <span>02. 填寫開通資料並一鍵送出合購申請</span>
              </h3>
              <span className="text-xs font-mono font-bold text-[#E5A93B] tabular-nums">
                應付金額：NT$ {activeTier.priceNtd.toLocaleString()} ／ 30 天
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">購買人姓名／暱稱</span>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="例如：王小明"
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">付款方式</span>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as 'bank_transfer' | 'line_pay' | 'cash_agent')
                  }
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                >
                  <option value="bank_transfer">銀行轉帳（填後五碼）</option>
                  <option value="line_pay">LINE Pay 線上支付</option>
                  <option value="cash_agent">現金／總部服務人員代收</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">
                  {paymentMethod === 'bank_transfer' ? '轉帳帳號後五碼（必填）' : '交易編號／經手人（選填）'}
                </span>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder={paymentMethod === 'bank_transfer' ? '例如：54321' : '例如：LINE 交易序號'}
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-mono font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">備註（選填）</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：週末舉辦直播活動"
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>開通後進任何會議室或直播間，點「一鍵錄影」即可免費存 1080p 高清影片</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-6 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-sm font-extrabold cursor-pointer transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {submitting
                  ? '正在送出申請...'
                  : `一鍵申請「${activeTier.title}」NT$ ${activeTier.priceNtd}／月`}
              </button>
            </div>
          </form>

          {/* My Recent Bundle Orders */}
          {data && data.myRequests.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-300">我的個人月租合購申請紀錄</h3>
              <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#111620]">
                {data.myRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="text-slate-200">
                      <span className="font-mono text-slate-400 mr-2">{req.requestId}</span>
                      <span className="font-semibold">
                        {PLAN_SHORT_NAME[req.targetPlan] || req.targetPlan}
                      </span>
                      <span className="text-slate-400 ml-2">
                        {PAYMENT_LABEL[req.paymentMethod] || req.paymentMethod}
                        {req.paymentRef ? ` · ${req.paymentRef}` : ''}
                      </span>
                    </div>
                    <div className="tabular-nums font-semibold">
                      {req.status === 'approved' ? (
                        <span className="text-emerald-400">已核准開通（雙系統同步生效）</span>
                      ) : req.status === 'rejected' ? (
                        <span className="text-rose-400">已退回</span>
                      ) : (
                        <span className="text-amber-300">待總部對帳開通</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HQ Admin Quick Activation & Pending Bundle Approval */}
          {data?.isHqAdmin && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>總部專屬控制：一鍵立即開通目前帳號（同步啟用雙向會議＋單向直播）</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(adminBusyKey)}
                    onClick={() => void handleHqInstantActivate('personal_bundle_680')}
                    className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {adminBusyKey === 'instant-personal_bundle_680'
                      ? '開通中...'
                      : '立即開通 NT$ 680 標準合購 (30天)'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(adminBusyKey)}
                    onClick={() => void handleHqInstantActivate('personal_bundle_980')}
                    className="h-9 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {adminBusyKey === 'instant-personal_bundle_980'
                      ? '開通中...'
                      : '立即開通 NT$ 980 百人合購 (30天)'}
                  </button>
                </div>
              </div>

              {data.adminPendingBundleRequests.length > 0 && (
                <div className="pt-2 border-t border-emerald-500/20 space-y-2">
                  <div className="text-xs font-semibold text-emerald-200">
                    待審核個人月租合購申請（{data.adminPendingBundleRequests.length} 筆）
                  </div>
                  <div className="space-y-2">
                    {data.adminPendingBundleRequests.map((req) => (
                      <div
                        key={req.requestId}
                        className="rounded-lg bg-[#0E141E] border border-slate-800 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white">
                            {req.companyName} ({req.companyKey}) ·{' '}
                            <span className="text-[#E5A93B]">
                              {PLAN_SHORT_NAME[req.targetPlan]}
                            </span>
                          </div>
                          <div className="text-slate-400 mt-0.5 tabular-nums">
                            單號 {req.requestId} · {PAYMENT_LABEL[req.paymentMethod]} ·{' '}
                            {req.paymentRef || '無後五碼'} · {req.note}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={Boolean(adminBusyKey)}
                            onClick={() => void handleHqReviewRequest(req.requestId, 'approve')}
                            className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            {adminBusyKey === `approve-${req.requestId}`
                              ? '處理中...'
                              : '核准並同步開通'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(adminBusyKey)}
                            onClick={() => void handleHqReviewRequest(req.requestId, 'reject')}
                            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-200 font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            退回
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
