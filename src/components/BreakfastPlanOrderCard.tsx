/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  BreakfastPaymentMethod,
  BreakfastPlanCode,
  BreakfastSystemApprovalStatus,
  Member,
} from '../types/erp';
import { erpEngine } from '../services/erpEngine';
import {
  apiHqSetMemberBreakfastApproval,
  apiMemberApplyBreakfastSystem,
  apiMemberRefreshBreakfastStatus,
} from '../services/confidentialApiClient';

export interface BreakfastPlanOption {
  code: BreakfastPlanCode;
  title: string;
  shortTitle: string;
  priceNtd: number;
  periodLabel: string;
  days: number;
  summary: string;
  highlight?: string;
}

export const BREAKFAST_PLAN_OPTIONS: BreakfastPlanOption[] = [
  {
    code: 'MONTHLY_500',
    title: '標準月租方案',
    shortTitle: '月租 500 元',
    priceNtd: 500,
    periodLabel: '/ 30 天',
    days: 30,
    summary: '含標準早餐店菜單範本（自行打字改菜單）＋掃碼點餐＋廚房出餐＋進銷存，完整計入 1×5 閉環分紅。',
    highlight: '最熱門',
  },
  {
    code: 'SETUP_PLUS_MONTHLY',
    title: '專人代打菜單＋首月月租',
    shortTitle: '代打菜單＋首月 2,000 元',
    priceNtd: 2000,
    periodLabel: '首期 30 天',
    days: 30,
    summary: '含一次性菜單建置代辦費 NT$ 1,500（專人代建全套品項與加料）＋首月月租 NT$ 500。',
  },
  {
    code: 'ANNUAL_6000',
    title: '年繳 12 期旗艦方案',
    shortTitle: '年繳 6,000 元',
    priceNtd: 6000,
    periodLabel: '/ 365 天',
    days: 365,
    summary: '一次繳清 12 個月（NT$ 500 × 12），贈送 10 組壓克力掃碼桌貼立牌，全年 1×5 閉環分紅。',
    highlight: '贈立牌',
  },
];

export const BREAKFAST_PAYMENT_METHOD_OPTIONS: Array<{
  code: BreakfastPaymentMethod;
  label: string;
  refPlaceholder: string;
  refLabel: string;
}> = [
  {
    code: 'BANK_TRANSFER',
    label: '銀行轉帳 / ATM 匯款',
    refLabel: '匯款帳號後五碼',
    refPlaceholder: '請輸入轉帳帳號後 5 碼（例：12345）',
  },
  {
    code: 'LINE_PAY',
    label: 'LINE Pay / 行動支付',
    refLabel: '交易末五碼 / LINE 名稱',
    refPlaceholder: '例：LINE Pay 末五碼或付款人暱稱',
  },
  {
    code: 'CASH_AT_STORE',
    label: '經營店 / 教育中心繳費',
    refLabel: '收款門市 / 經手人',
    refPlaceholder: '例：台北旗艦店 / 王店長代收',
  },
  {
    code: 'ONLINE_LEDGER',
    label: '總部線上記帳對帳',
    refLabel: '記帳備註 / 聯絡電話',
    refPlaceholder: '例：先送單對帳，請總部聯繫確認',
  },
];

export function getBreakfastPlanOption(code?: BreakfastPlanCode | null): BreakfastPlanOption {
  return (
    BREAKFAST_PLAN_OPTIONS.find((p) => p.code === code) || BREAKFAST_PLAN_OPTIONS[0]
  );
}

export function getBreakfastPaymentMethodLabel(method?: BreakfastPaymentMethod | null): string {
  return (
    BREAKFAST_PAYMENT_METHOD_OPTIONS.find((m) => m.code === method)?.label ||
    '銀行轉帳 / ATM 匯款'
  );
}

function formatTwTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function getExpiryRemainingLabel(expiresAt?: string | null): { days: number; label: string } {
  if (!expiresAt) return { days: 30, label: '已核定啟用中' };
  const diff = new Date(expiresAt).getTime() - Date.now();
  const days = Math.ceil(diff / 86_400_000);
  if (days <= 0) return { days: 0, label: '授權已到期（建議續約）' };
  return { days, label: `剩餘 ${days} 天` };
}

interface BreakfastPlanOrderCardProps {
  memberMid: string;
  memberName: string;
  theme?: 'dark' | 'light';
  mode?: 'order-center' | 'gate';
  isHqAdminView?: boolean;
  onStatusSynced?: () => void;
  onApprovedUnlocked?: () => void;
  onOpenBreakfastSystem?: () => void;
}

export const BreakfastPlanOrderCard: React.FC<BreakfastPlanOrderCardProps> = ({
  memberMid,
  memberName,
  theme = 'dark',
  mode = 'order-center',
  isHqAdminView = false,
  onStatusSynced,
  onApprovedUnlocked,
  onOpenBreakfastSystem,
}) => {
  const initialMember: Member | undefined = erpEngine.getMemberById(memberMid);

  const [status, setStatus] = useState<BreakfastSystemApprovalStatus>(
    initialMember?.breakfastSystemStatus || 'NONE'
  );
  const [shopName, setShopName] = useState<string>(initialMember?.breakfastShopName || '');
  const [planCode, setPlanCode] = useState<BreakfastPlanCode>(
    initialMember?.breakfastPlanCode || 'MONTHLY_500'
  );
  const [paymentMethod, setPaymentMethod] = useState<BreakfastPaymentMethod>(
    initialMember?.breakfastPaymentMethod || 'BANK_TRANSFER'
  );
  const [paymentRef, setPaymentRef] = useState<string>(initialMember?.breakfastPaymentRef || '');
  const [note, setNote] = useState<string>(initialMember?.breakfastApprovalNote || '');
  const [orderId, setOrderId] = useState<string | null>(initialMember?.breakfastOrderId || null);
  const [expiresAt, setExpiresAt] = useState<string | null>(
    initialMember?.breakfastExpiresAt || null
  );
  const [renewalPending, setRenewalPending] = useState<boolean>(
    Boolean(initialMember?.breakfastRenewalPending)
  );
  const [appliedAt, setAppliedAt] = useState<string | null>(
    initialMember?.breakfastAppliedAt || null
  );
  const [approvedAt, setApprovedAt] = useState<string | null>(
    initialMember?.breakfastApprovedAt || null
  );
  const [approvedBy, setApprovedBy] = useState<string | null>(
    initialMember?.breakfastApprovedBy || null
  );
  const [showRenewalForm, setShowRenewalForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const syncFromMemberRecord = (m?: Member) => {
    setStatus(m?.breakfastSystemStatus || 'NONE');
    setShopName(m?.breakfastShopName || '');
    setPlanCode(m?.breakfastPlanCode || 'MONTHLY_500');
    setPaymentMethod(m?.breakfastPaymentMethod || 'BANK_TRANSFER');
    setPaymentRef(m?.breakfastPaymentRef || '');
    setNote(m?.breakfastApprovalNote || '');
    setOrderId(m?.breakfastOrderId || null);
    setExpiresAt(m?.breakfastExpiresAt || null);
    setRenewalPending(Boolean(m?.breakfastRenewalPending));
    setAppliedAt(m?.breakfastAppliedAt || null);
    setApprovedAt(m?.breakfastApprovedAt || null);
    setApprovedBy(m?.breakfastApprovedBy || null);
  };

  useEffect(() => {
    syncFromMemberRecord(erpEngine.getMemberById(memberMid));
    setShowRenewalForm(false);
    setFeedback(null);
  }, [memberMid]);

  const handleRefreshStatus = async (silent = false) => {
    if (isHqAdminView) {
      syncFromMemberRecord(erpEngine.getMemberById(memberMid));
      return;
    }
    setChecking(true);
    if (!silent) setFeedback(null);
    const res = await apiMemberRefreshBreakfastStatus();
    setChecking(false);
    if (!res.ok) {
      if (!silent) {
        setFeedback({ ok: false, text: res.error || '無法查詢核定狀態' });
      }
      return;
    }
    if (res.bootstrap) {
      erpEngine.hydrateFromServer(res.bootstrap);
      onStatusSynced?.();
    }
    const nextStatus: BreakfastSystemApprovalStatus = res.status || 'NONE';
    setStatus(nextStatus);
    if (res.shopName) setShopName(res.shopName);
    if (res.planCode) setPlanCode(res.planCode);
    if (res.paymentMethod) setPaymentMethod(res.paymentMethod);
    if (res.paymentRef !== undefined) setPaymentRef(res.paymentRef || '');
    if (res.orderId !== undefined) setOrderId(res.orderId || null);
    if (res.expiresAt !== undefined) setExpiresAt(res.expiresAt || null);
    if (res.renewalPending !== undefined) setRenewalPending(Boolean(res.renewalPending));
    if (res.appliedAt !== undefined) setAppliedAt(res.appliedAt || null);
    if (res.approvedAt !== undefined) setApprovedAt(res.approvedAt || null);
    if (res.approvedBy !== undefined) setApprovedBy(res.approvedBy || null);
    if (res.note !== undefined) setNote(res.note || '');

    if (nextStatus === 'APPROVED') {
      onApprovedUnlocked?.();
      if (!silent) {
        setFeedback({
          ok: true,
          text: res.renewalPending
            ? '系統已開通使用中，您的續約付款單正待總部確認延長授權天數。'
            : '總部已完成核定開通！您現在可以直接進入專屬早餐店 POS 系統。',
        });
      }
    } else if (!silent) {
      setFeedback({
        ok: true,
        text:
          nextStatus === 'PENDING'
            ? '您的購買／核定訂單已送達總部，請待總部確認收款並於「早餐店核定」一鍵開通。'
            : nextStatus === 'REJECTED'
              ? '本次申請未通過，您可以修改方案或付款對帳碼後重新送出訂單。'
              : '尚未購買開通早餐店月租 500 元系統，請選擇下方方案並送出訂單。',
      });
    }
  };

  useEffect(() => {
    if (!isHqAdminView) {
      void handleRefreshStatus(true);
    }
  }, [memberMid, isHqAdminView]);

  const selectedPlan = getBreakfastPlanOption(planCode);
  const selectedPayOption =
    BREAKFAST_PAYMENT_METHOD_OPTIONS.find((m) => m.code === paymentMethod) ||
    BREAKFAST_PAYMENT_METHOD_OPTIONS[0];

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const isRenewal = status === 'APPROVED';

    if (paymentMethod === 'BANK_TRANSFER' && !paymentRef.trim()) {
      setFeedback({
        ok: false,
        text: '選擇「銀行轉帳 / ATM 匯款」時，請填寫匯款帳號後五碼（若尚未匯款可改選「總部線上記帳對帳」）。',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    if (isHqAdminView) {
      const res = await apiHqSetMemberBreakfastApproval(memberMid, {
        status: 'APPROVED',
        shopName: shopName.trim() || `${memberName}早餐店`,
        planCode,
        paymentRef: paymentRef.trim(),
        note: note.trim(),
      });
      setSubmitting(false);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || '總部代為核定失敗' });
        return;
      }
      if (res.bootstrap) {
        erpEngine.hydrateFromServer(res.bootstrap);
        onStatusSynced?.();
      }
      syncFromMemberRecord(erpEngine.getMemberById(memberMid));
      setShowRenewalForm(false);
      setFeedback({
        ok: true,
        text: `總部已直接為會員 ${memberMid} 核定開通「${selectedPlan.shortTitle}」（+${selectedPlan.days} 天）。`,
      });
      return;
    }

    const res = await apiMemberApplyBreakfastSystem({
      shopName: shopName.trim() || `${memberName}早餐店`,
      planCode,
      paymentMethod,
      paymentRef: paymentRef.trim(),
      note: note.trim(),
      isRenewal,
    });
    setSubmitting(false);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || '送出購買／核定申請失敗，請稍後再試' });
      return;
    }
    if (res.bootstrap) {
      erpEngine.hydrateFromServer(res.bootstrap);
      onStatusSynced?.();
    }
    if (res.member) {
      syncFromMemberRecord(res.member);
    }

    if (res.renewalSubmitted) {
      setShowRenewalForm(false);
      setFeedback({
        ok: true,
        text: `已送出續約訂單 ${res.member?.breakfastOrderId || ''}（${selectedPlan.shortTitle} · NT$ ${selectedPlan.priceNtd.toLocaleString()}），待總部確認收款後即自動延長 +${selectedPlan.days} 天授權！`,
      });
      return;
    }

    if (res.alreadyApproved || res.status === 'APPROVED') {
      onApprovedUnlocked?.();
      return;
    }

    setFeedback({
      ok: true,
      text: `已建立購買申請單 ${res.member?.breakfastOrderId || ''}（${selectedPlan.shortTitle} · NT$ ${selectedPlan.priceNtd.toLocaleString()}）並送交總部核定，核定開通後即可立即進入早餐店 POS 系統！`,
    });
  };

  const isLight = theme === 'light';
  const isGate = mode === 'gate';
  const showForm = status !== 'APPROVED' || showRenewalForm;
  const expiryInfo = getExpiryRemainingLabel(expiresAt);

  const containerCls = isGate
    ? 'space-y-5'
    : isLight
      ? 'rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-5 sm:p-6 shadow-sm space-y-5'
      : 'rounded-2xl border-2 border-amber-500/50 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/25 p-5 sm:p-6 shadow-lg space-y-5';

  const inputCls = isLight
    ? 'w-full bg-white border border-slate-300 focus:border-amber-500 rounded-xl px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none text-xs'
    : 'w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2.5 text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs';

  const labelCls = isLight
    ? 'block text-xs font-semibold text-slate-700 mb-1.5'
    : 'block text-xs font-semibold text-slate-300 mb-1.5';

  return (
    <div className={containerCls}>
      {/* Header Strip (Only in order-center mode; gate mode has its own outer header) */}
      {!isGate && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-amber-500/20">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-400 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-base sm:text-lg font-bold ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  專屬早餐店 POS 智慧系統 · 月租 500 元購買／續約專區
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-400 text-[11px] font-bold whitespace-nowrap">
                  獨立POS · 1×5 閉環分紅
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                支援手機掃碼點餐、老闆自建菜單、廚房出餐看板、結帳日結與進銷存。選擇方案填寫付款資訊送單後，由總部確認收款即刻核定開通。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {status === 'APPROVED' && onOpenBreakfastSystem && (
              <button
                type="button"
                onClick={onOpenBreakfastSystem}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>進入早餐店 POS 系統</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => setShowRenewalForm((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-200'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{showRenewalForm ? '收合續約下單' : '月租 500 元續約'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Current Order / Approval Status Banner */}
      {status === 'APPROVED' ? (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isLight
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-emerald-950/35 border-emerald-600/50 text-emerald-100'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs min-w-0">
              <div className="font-bold text-sm flex flex-wrap items-center gap-2">
                <span>已核定開通專屬早餐店 POS 系統</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-mono">
                  {expiryInfo.label}
                </span>
                {renewalPending && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px]">
                    續約訂單待總部對帳中
                  </span>
                )}
              </div>
              <div className={isLight ? 'text-slate-700' : 'text-slate-300'}>
                核定門市：<span className="font-semibold">{shopName || `${memberName}早餐店`}</span>
                {' · '}方案：<span className="font-semibold">{selectedPlan.shortTitle}</span>
                {expiresAt && (
                  <>
                    {' · '}授權到期：<span className="font-mono">{formatTwTime(expiresAt)}</span>
                  </>
                )}
              </div>
              {renewalPending && orderId && (
                <div className="text-amber-300 text-[11px] font-mono">
                  最新續約單號：{orderId} · {getBreakfastPaymentMethodLabel(paymentMethod)}
                  {paymentRef ? ` · 對帳碼：${paymentRef}` : ''}
                </div>
              )}
            </div>
          </div>

          {!isHqAdminView && (
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleRefreshStatus(false)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer ${
                isLight
                  ? 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>同步最新效期</span>
            </button>
          )}
        </div>
      ) : status === 'PENDING' ? (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            isLight
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-amber-950/35 border-amber-600/60 text-amber-100'
          }`}
        >
          <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs min-w-0 flex-1">
            <div className="font-bold text-sm flex flex-wrap items-center gap-2">
              <span>購買核定單已送出 · 等待總部對帳核定中</span>
              {orderId && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  {orderId}
                </span>
              )}
            </div>
            <div className={isLight ? 'text-slate-700' : 'text-slate-300'}>
              門市：<span className="font-semibold">{shopName || `${memberName}早餐店`}</span>
              {' · '}方案：<span className="font-semibold">{selectedPlan.shortTitle}</span>（NT${' '}
              {selectedPlan.priceNtd.toLocaleString()}）
            </div>
            <div className={`text-[11px] font-mono ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              付款方式：{getBreakfastPaymentMethodLabel(paymentMethod)}
              {paymentRef ? ` · 對帳碼：${paymentRef}` : ''}
              {' · '}送單時間：{formatTwTime(appliedAt)}
            </div>
            {note && (
              <div className={isLight ? 'text-slate-700 pt-0.5' : 'text-slate-300 pt-0.5'}>
                備註：{note}
              </div>
            )}
          </div>
        </div>
      ) : status === 'REJECTED' ? (
        <div className="p-4 rounded-xl bg-rose-950/35 border border-rose-600/60 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs min-w-0">
            <div className="font-bold text-rose-200 text-sm">
              本次早餐店系統購買／核定未通過
            </div>
            {note && <div className="text-rose-100/90">總部說明：{note}</div>}
            {approvedAt && (
              <div className="text-slate-400 font-mono tabular-nums text-[11px]">
                審核時間：{formatTwTime(approvedAt)}
                {approvedBy ? ` · ${approvedBy}` : ''}
              </div>
            )}
            <div className="text-slate-300 pt-0.5">
              請確認方案與匯款後五碼／備註後重新送單即可。
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`p-3.5 rounded-xl border flex items-start gap-3 ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-800'
              : 'bg-slate-950/90 border-slate-800 text-slate-200'
          }`}
        >
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-bold">尚未購買開通：</span>
            請在下方選擇「月租 500 元」或年繳／代打菜單方案並填寫付款資訊送出，總部對帳核定後即刻開通完整早餐店 POS 系統。
          </div>
        </div>
      )}

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            feedback.ok
              ? 'bg-emerald-950/40 border-emerald-600/60 text-emerald-200'
              : 'bg-rose-950/40 border-rose-600/60 text-rose-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Plan Selection + Order / Renewal Form */}
      {showForm && (
        <form onSubmit={handleSubmitOrder} className="space-y-4">
          {/* 3 Official Plans */}
          <div>
            <div className={labelCls}>
              1. 選擇早餐店系統方案（全方案均享 500 元 / 1×5 閉環分紅）
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {BREAKFAST_PLAN_OPTIONS.map((plan) => {
                const active = planCode === plan.code;
                return (
                  <button
                    key={plan.code}
                    type="button"
                    onClick={() => setPlanCode(plan.code)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? isLight
                          ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-400 text-slate-900'
                          : 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 hover:border-amber-300 text-slate-800'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600 text-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{plan.title}</span>
                        {plan.highlight && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold whitespace-nowrap">
                            {plan.highlight}
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-extrabold font-mono tabular-nums text-amber-400">
                          NT$ {plan.priceNtd.toLocaleString()}
                        </span>
                        <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {plan.periodLabel}
                        </span>
                      </div>
                    </div>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {plan.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shop Name + Payment Method + Payment Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={labelCls}>2. 早餐店門市名稱</label>
              <div className="relative">
                <Store className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={60}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={`例：${memberName}晨光手作早餐店`}
                  className={`${inputCls} pl-9`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>3. 付款方式</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as BreakfastPaymentMethod)}
                className={inputCls}
              >
                {BREAKFAST_PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>
                4. {selectedPayOption.refLabel}
                {paymentMethod === 'BANK_TRANSFER' ? ' *' : '（選填）'}
              </label>
              <input
                type="text"
                maxLength={40}
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder={selectedPayOption.refPlaceholder}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>5. 備註說明（選填）</label>
              <input
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例：桌數、預計開業日期或聯絡時段"
                className={inputCls}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {submitting
                  ? '送出訂單中...'
                  : isHqAdminView
                    ? `總部直接核定開通（${selectedPlan.shortTitle} · +${selectedPlan.days}天）`
                    : status === 'APPROVED'
                      ? `送出續約訂單 NT$ ${selectedPlan.priceNtd.toLocaleString()}（+${selectedPlan.days}天）`
                      : status === 'PENDING'
                        ? `更新訂單資料（NT$ ${selectedPlan.priceNtd.toLocaleString()}）`
                        : `立即下單 NT$ ${selectedPlan.priceNtd.toLocaleString()} 並送總部核定`}
              </span>
            </button>

            {!isHqAdminView && (
              <button
                type="button"
                disabled={checking}
                onClick={() => void handleRefreshStatus(false)}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? '查詢中...' : '重新檢查核定狀態'}</span>
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
