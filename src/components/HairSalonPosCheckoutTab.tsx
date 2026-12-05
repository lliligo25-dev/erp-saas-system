/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Download,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import {
  SALON_PAYMENT_LABELS,
  SalonClientProfile,
  SalonPaymentMethod,
  SalonServiceTicket,
  SalonStylist,
} from '../services/hairSalonPosEngine';

interface HairSalonPosCheckoutTabProps {
  isLightTheme: boolean;
  shopName: string;
  tickets: SalonServiceTicket[];
  stylists: SalonStylist[];
  clients: SalonClientProfile[];
  initialSelectedTicketId?: string | null;
  onCompletePayment: (params: {
    ticketId: string;
    paymentMethod: SalonPaymentMethod;
    discount: number;
    cashReceived?: number;
    formulaNote?: string;
  }) => { ok: boolean; message: string };
}

export const HairSalonPosCheckoutTab: React.FC<HairSalonPosCheckoutTabProps> = ({
  isLightTheme,
  shopName,
  tickets,
  stylists,
  clients,
  initialSelectedTicketId,
  onCompletePayment,
}) => {
  const unpaidTickets = useMemo(
    () => tickets.filter((t) => t.paymentStatus === 'UNPAID'),
    [tickets]
  );
  const paidTickets = useMemo(
    () => tickets.filter((t) => t.paymentStatus === 'PAID'),
    [tickets]
  );

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    initialSelectedTicketId || unpaidTickets[0]?.id || ''
  );
  const [paymentMethod, setPaymentMethod] = useState<SalonPaymentMethod>('CASH');
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [cashReceivedInput, setCashReceivedInput] = useState<number>(0);
  const [formulaNoteInput, setFormulaNoteInput] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const surfaceCard = isLightTheme
    ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-sm'
    : 'bg-slate-900/75 border-white/10 text-slate-100';
  const surfaceSubtle = isLightTheme
    ? 'bg-slate-100/90 border-slate-200 text-slate-800'
    : 'bg-white/[0.04] border-white/10 text-slate-200';
  const inputCls = isLightTheme
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-600'
    : 'bg-slate-950/70 border-white/15 text-white placeholder:text-slate-400 focus:border-amber-400';
  const mutedText = isLightTheme ? 'text-slate-600' : 'text-slate-400';
  const headingText = isLightTheme ? 'text-slate-900' : 'text-white';

  const activeTicket = useMemo(() => {
    const found = unpaidTickets.find((t) => t.id === selectedTicketId);
    return found || unpaidTickets[0] || null;
  }, [unpaidTickets, selectedTicketId]);

  const linkedClient = useMemo(() => {
    if (!activeTicket?.clientId) return null;
    return clients.find((c) => c.id === activeTicket.clientId) || null;
  }, [activeTicket, clients]);

  const finalPayable = activeTicket
    ? Math.max(0, activeTicket.subtotal - Math.max(0, discountInput))
    : 0;
  const cashChange = Math.max(0, cashReceivedInput - finalPayable);

  // Today's Revenue & Stylist Commission Summary
  const dailyStats = useMemo(() => {
    const totalRevenue = paidTickets.reduce((s, t) => s + t.total, 0);
    const ticketCount = paidTickets.length;
    const avgTicket = ticketCount > 0 ? Math.round(totalRevenue / ticketCount) : 0;
    const byPayment: Record<SalonPaymentMethod, number> = {
      CASH: 0,
      LINE_PAY: 0,
      CARD: 0,
      STORED_VALUE: 0,
    };
    const byStylist = new Map<
      string,
      {
        stylistId: string;
        stylistName: string;
        title: string;
        rate: number;
        serviceCount: number;
        grossSales: number;
        commission: number;
      }
    >();

    for (const s of stylists) {
      byStylist.set(s.id, {
        stylistId: s.id,
        stylistName: s.name,
        title: s.title,
        rate: s.commissionRate,
        serviceCount: 0,
        grossSales: 0,
        commission: 0,
      });
    }

    for (const t of paidTickets) {
      if (t.paymentMethod) {
        byPayment[t.paymentMethod] += t.total;
      }
      const discountRatio = t.subtotal > 0 ? t.total / t.subtotal : 1;
      for (const line of t.items) {
        const entry = byStylist.get(line.stylistId) || {
          stylistId: line.stylistId,
          stylistName: line.stylistName,
          title: '設計師',
          rate: 0.35,
          serviceCount: 0,
          grossSales: 0,
          commission: 0,
        };
        const netLine = Math.round(line.subtotal * discountRatio);
        entry.serviceCount += line.qty;
        entry.grossSales += netLine;
        entry.commission += Math.round(netLine * entry.rate);
        byStylist.set(line.stylistId, entry);
      }
    }

    return {
      totalRevenue,
      ticketCount,
      avgTicket,
      byPayment,
      stylistRows: Array.from(byStylist.values()).sort((a, b) => b.grossSales - a.grossSales),
    };
  }, [paidTickets, stylists]);

  const handleCheckoutSubmit = () => {
    if (!activeTicket) return;
    const res = onCompletePayment({
      ticketId: activeTicket.id,
      paymentMethod,
      discount: Math.max(0, discountInput),
      cashReceived: paymentMethod === 'CASH' ? Math.max(finalPayable, cashReceivedInput) : undefined,
      formulaNote: formulaNoteInput.trim() || undefined,
    });
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setDiscountInput(0);
      setCashReceivedInput(0);
      setFormulaNoteInput('');
    }
  };

  const handleExportCsv = () => {
    const header = [
      '工單編號',
      '結帳時間',
      '顧客姓名',
      '鏡台',
      '主責設計師',
      '服務明細',
      '付款方式',
      '實收金額',
    ];
    const rows = paidTickets.map((t) => [
      t.ticketNo,
      t.paidAt ? new Date(t.paidAt).toLocaleString('zh-TW') : '',
      t.clientName || '現場客',
      t.seatLabel,
      t.stylistName,
      t.items.map((i) => `${i.serviceName}(${i.stylistName})x${i.qty}`).join(' / '),
      t.paymentMethod ? SALON_PAYMENT_LABELS[t.paymentMethod] : '',
      String(t.total),
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${shopName}-美髮日結報表-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <div className={`text-xs font-medium ${mutedText}`}>今日實收營業額</div>
          <div className={`mt-1 text-2xl font-black tabular-nums ${headingText}`}>
            NT$ {dailyStats.totalRevenue.toLocaleString()}
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>
            已結 {dailyStats.ticketCount} 筆 · 待結 {unpaidTickets.length} 筆
          </div>
        </div>
        <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <div className={`text-xs font-medium ${mutedText}`}>平均客單價</div>
          <div className={`mt-1 text-2xl font-black tabular-nums ${headingText}`}>
            NT$ {dailyStats.avgTicket.toLocaleString()}
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>含加購與店販商品</div>
        </div>
        <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <div className={`text-xs font-medium ${mutedText}`}>現金／行動／刷卡</div>
          <div className={`mt-1 text-sm font-bold tabular-nums ${headingText}`}>
            現 ${dailyStats.byPayment.CASH.toLocaleString()} · LINE $
            {dailyStats.byPayment.LINE_PAY.toLocaleString()}
          </div>
          <div className={`mt-1 text-xs tabular-nums ${mutedText}`}>
            刷卡 ${dailyStats.byPayment.CARD.toLocaleString()}
          </div>
        </div>
        <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <div className={`text-xs font-medium ${mutedText}`}>會員儲值扣款</div>
          <div className="mt-1 text-2xl font-black tabular-nums text-amber-500">
            NT$ {dailyStats.byPayment.STORED_VALUE.toLocaleString()}
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>自動回寫顧客儲值餘額</div>
        </div>
      </div>

      {/* Counter Checkout Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Pending Unpaid Tickets */}
        <div className={`rounded-2xl border p-4 lg:col-span-5 ${surfaceCard}`}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className={`text-sm font-bold ${headingText}`}>
              待結帳工單（{unpaidTickets.length}）
            </h3>
            <span className={`text-xs ${mutedText}`}>點選工單進行收銀</span>
          </div>

          {unpaidTickets.length === 0 ? (
            <div className={`rounded-xl border border-dashed py-10 text-center text-xs ${mutedText} ${surfaceSubtle}`}>
              目前所有現場工單皆已結清
            </div>
          ) : (
            <div className="space-y-2.5">
              {unpaidTickets.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(t.id);
                      setDiscountInput(0);
                      setCashReceivedInput(t.subtotal);
                      setFeedback(null);
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-amber-500 bg-amber-600/15 ring-1 ring-amber-500'
                        : surfaceSubtle
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-bold ${headingText}`}>
                        {t.ticketNo} · {t.clientName || '現場客'}
                      </span>
                      <span className="text-sm font-black tabular-nums text-amber-500">
                        NT$ {t.subtotal.toLocaleString()}
                      </span>
                    </div>
                    <div className={`mt-1 text-xs ${mutedText}`}>
                      {t.seatLabel} · {t.stylistName} · {t.items.length} 項服務
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Ticket Counter Register */}
        <div className={`rounded-2xl border p-5 lg:col-span-7 ${surfaceCard}`}>
          {!activeTicket ? (
            <div className={`flex h-full min-h-[260px] flex-col items-center justify-center text-center ${mutedText}`}>
              <CheckCircle2 className="mb-2 h-9 w-9 text-emerald-500 opacity-70" />
              <p className={`text-sm font-semibold ${headingText}`}>尚無待結帳工單</p>
              <p className="mt-1 text-xs">請先於「服務點選」開單後即可在此快速結帳</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3">
                <div>
                  <h3 className={`text-lg font-black ${headingText}`}>
                    結帳收銀 · {activeTicket.ticketNo}（{activeTicket.clientName || '現場客'}）
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    {activeTicket.seatLabel} · 主責：{activeTicket.stylistName}
                  </p>
                </div>
                {linkedClient && (
                  <div className="text-right text-xs">
                    <div className={mutedText}>熟客儲值金餘額</div>
                    <div className="font-bold tabular-nums text-amber-500">
                      NT$ {linkedClient.storedValueBalance.toLocaleString()}
                    </div>
                  </div>
                )}
              </div>

              {/* Line Items */}
              <div className={`divide-y divide-current/10 rounded-xl border px-3.5 ${surfaceSubtle}`}>
                {activeTicket.items.map((line) => (
                  <div key={line.lineId} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <div className={`font-semibold ${headingText}`}>
                        {line.serviceName} ×{line.qty}
                      </div>
                      <div className={mutedText}>
                        {line.stylistName} · {line.hairLengthLabel}
                        {line.addons.length > 0
                          ? ` · ${line.addons.map((a) => a.label).join('、')}`
                          : ''}
                      </div>
                    </div>
                    <div className={`font-bold tabular-nums ${headingText}`}>
                      NT$ {line.subtotal.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Discount + Formula Note */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>
                    現場折讓金額（NT$）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={activeTicket.subtotal}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(Math.max(0, Number(e.target.value) || 0))}
                    className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>
                    本次染膏／藥水配方紀錄（自動存入履歷）
                  </label>
                  <input
                    type="text"
                    value={formulaNoteInput}
                    onChange={(e) => setFormulaNoteInput(e.target.value)}
                    placeholder="如：8-77 茶棕 60g + 6%雙氧 60ml"
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <div className={`mb-2 text-xs font-semibold ${mutedText}`}>選擇付款方式</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { key: 'CASH', label: '現金', icon: Banknote },
                      { key: 'LINE_PAY', label: 'LINE Pay', icon: Smartphone },
                      { key: 'CARD', label: '信用卡', icon: CreditCard },
                      { key: 'STORED_VALUE', label: '儲值扣款', icon: Wallet },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.key;
                    const disabled = m.key === 'STORED_VALUE' && !linkedClient;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(m.key)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition disabled:opacity-35 ${
                          active
                            ? 'border-amber-500 bg-amber-600 text-white'
                            : surfaceSubtle
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash Change Calculator */}
              {paymentMethod === 'CASH' && (
                <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-medium ${mutedText}`}>實收現金：</span>
                      <input
                        type="number"
                        min={0}
                        value={cashReceivedInput || ''}
                        onChange={(e) => setCashReceivedInput(Math.max(0, Number(e.target.value) || 0))}
                        placeholder={String(finalPayable)}
                        className={`w-28 rounded-lg border px-2.5 py-1.5 text-sm font-bold tabular-nums outline-none ${inputCls}`}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[finalPayable, 1000, 2000, 3000, 5000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCashReceivedInput(amt)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${surfaceCard}`}
                        >
                          ${amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className={mutedText}>應找零金額</span>
                    <span className="text-base font-black tabular-nums text-emerald-500">
                      NT$ {cashChange.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    feedback.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-current/10 pt-3">
                <div>
                  <div className={`text-xs ${mutedText}`}>應收總計（自動依 BOM 扣染膏庫存）</div>
                  <div className={`text-2xl font-black tabular-nums ${headingText}`}>
                    NT$ {finalPayable.toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCheckoutSubmit}
                  className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-500"
                >
                  確認結帳完單
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stylist Performance & Commission Table */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${surfaceCard}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className={`flex items-center gap-2 text-base font-bold ${headingText}`}>
              <Users className="h-4 w-4 text-amber-500" />
              今日設計師業績與抽成日結表
            </h3>
            <p className={`mt-0.5 text-xs ${mutedText}`}>
              系統依每項服務指定設計師與折讓後淨額自動即時拆帳
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={paidTickets.length === 0}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-40 ${surfaceSubtle}`}
          >
            <Download className="h-4 w-4" />
            匯出今日日結 CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className={`border-b border-current/10 ${mutedText}`}>
                <th className="py-2.5 font-semibold">設計師</th>
                <th className="py-2.5 font-semibold">職稱</th>
                <th className="py-2.5 text-right font-semibold">服務項次</th>
                <th className="py-2.5 text-right font-semibold">今日業績</th>
                <th className="py-2.5 text-right font-semibold">抽成比例</th>
                <th className="py-2.5 text-right font-semibold">預估抽成獎金</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/10">
              {dailyStats.stylistRows.map((row) => (
                <tr key={row.stylistId}>
                  <td className={`py-3 font-bold ${headingText}`}>{row.stylistName}</td>
                  <td className={`py-3 ${mutedText}`}>{row.title}</td>
                  <td className="py-3 text-right tabular-nums">{row.serviceCount} 項</td>
                  <td className={`py-3 text-right font-bold tabular-nums ${headingText}`}>
                    NT$ {row.grossSales.toLocaleString()}
                  </td>
                  <td className={`py-3 text-right tabular-nums ${mutedText}`}>
                    {Math.round(row.rate * 100)}%
                  </td>
                  <td className="py-3 text-right font-bold tabular-nums text-amber-500">
                    NT$ {row.commission.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
