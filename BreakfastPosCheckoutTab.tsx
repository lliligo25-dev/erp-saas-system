/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Download,
  FileText,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  POS_PAYMENT_METHODS,
  PosOrderTicket,
  PosPaymentMethod,
  PosShiftClosureRecord,
  exportPosCsvDownload,
} from '../services/breakfastPosEngine';

interface BreakfastPosCheckoutTabProps {
  shopName: string;
  receiptSubtitle?: string;
  tickets: PosOrderTicket[];
  shiftClosures: PosShiftClosureRecord[];
  focusTicketId?: string | null;
  onSettleTicket: (params: {
    ticketId: string;
    paymentMethod: PosPaymentMethod;
    cashReceived: number;
    discountAmount: number;
    discountLabel: string;
    taxId?: string;
  }) => void;
  onVoidTicket: (ticketId: string) => void;
  onCloseShift: (payload: Omit<PosShiftClosureRecord, 'id' | 'closedAt'>) => void;
}

const CHECKOUT_DISCOUNTS = [
  { label: '原價', type: 'none' as const, value: 0 },
  { label: '折 $10', type: 'fixed' as const, value: 10 },
  { label: '折 $20', type: 'fixed' as const, value: 20 },
  { label: '95 折', type: 'percent' as const, value: 0.95 },
  { label: '9 折', type: 'percent' as const, value: 0.9 },
];

export const BreakfastPosCheckoutTab: React.FC<BreakfastPosCheckoutTabProps> = ({
  shopName,
  receiptSubtitle = '電子交易明細憑證',
  tickets,
  shiftClosures,
  focusTicketId,
  onSettleTicket,
  onVoidTicket,
  onCloseShift,
}) => {
  const unpaidTickets = useMemo(
    () => tickets.filter((t) => t.paymentStatus === 'UNPAID'),
    [tickets]
  );

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    focusTicketId || unpaidTickets[0]?.id || ''
  );
  const [payMethod, setPayMethod] = useState<PosPaymentMethod>('現金');
  const [cashInput, setCashInput] = useState<string>('');
  const [discountIdx, setDiscountIdx] = useState<number>(0);
  const [taxId, setTaxId] = useState<string>('');
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'PAID' | 'UNPAID' | 'VOIDED'>('ALL');
  const [historySearch, setHistorySearch] = useState<string>('');
  const [detailTicket, setDetailTicket] = useState<PosOrderTicket | null>(null);
  const [receiptTicket, setReceiptTicket] = useState<PosOrderTicket | null>(null);

  // Shift Z-Report Drawer Reconciliation State
  const [shiftLabel, setShiftLabel] = useState('早班全日清機（05:30 - 13:30）');
  const [openingFloatInput, setOpeningFloatInput] = useState<string>('3000');
  const [actualDrawerInput, setActualDrawerInput] = useState<string>('');
  const [shiftNote, setShiftNote] = useState<string>('');

  useEffect(() => {
    if (focusTicketId) {
      setSelectedTicketId(focusTicketId);
    }
  }, [focusTicketId]);

  const activeTicket = useMemo(
    () => unpaidTickets.find((t) => t.id === selectedTicketId) || unpaidTickets[0] || null,
    [unpaidTickets, selectedTicketId]
  );

  const discountPreset = CHECKOUT_DISCOUNTS[discountIdx] || CHECKOUT_DISCOUNTS[0];
  const calcDiscount = useMemo(() => {
    if (!activeTicket) return 0;
    const base = activeTicket.subtotal;
    if (discountPreset.type === 'fixed') return Math.min(base, discountPreset.value);
    if (discountPreset.type === 'percent') return Math.max(0, Math.round(base * (1 - discountPreset.value)));
    return activeTicket.discountAmount || 0;
  }, [activeTicket, discountPreset]);

  const payableAmount = activeTicket ? Math.max(0, activeTicket.subtotal - calcDiscount) : 0;
  const cashReceivedNum = Math.max(0, Number(cashInput) || 0);
  const cashChange = Math.max(0, cashReceivedNum - payableAmount);

  useEffect(() => {
    if (activeTicket) {
      setCashInput(String(payableAmount));
    }
  }, [activeTicket?.id, payableAmount]);

  // Real-time Daily Financial & Gross Profit Summary
  const todayStats = useMemo(() => {
    const paidList = tickets.filter((t) => t.paymentStatus === 'PAID');
    const voidList = tickets.filter((t) => t.paymentStatus === 'VOIDED');
    const cashSales = paidList
      .filter((t) => t.paymentMethod === '現金')
      .reduce((s, t) => s + t.totalAmount, 0);
    const linePaySales = paidList
      .filter((t) => t.paymentMethod === 'LINE Pay')
      .reduce((s, t) => s + t.totalAmount, 0);
    const jkoPaySales = paidList
      .filter((t) => t.paymentMethod === '街口支付')
      .reduce((s, t) => s + t.totalAmount, 0);
    const cardSales = paidList
      .filter((t) => t.paymentMethod === '台灣 Pay / 刷卡')
      .reduce((s, t) => s + t.totalAmount, 0);
    const totalRevenue = cashSales + linePaySales + jkoPaySales + cardSales;
    const totalFoodCost = paidList.reduce((s, t) => s + (t.estimatedFoodCost || 0), 0);
    const grossProfit = totalRevenue - totalFoodCost;
    const grossMarginPct = totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;
    const avgTicket = paidList.length > 0 ? Math.round(totalRevenue / paidList.length) : 0;
    return {
      paidCount: paidList.length,
      unpaidCount: unpaidTickets.length,
      unpaidTotal: unpaidTickets.reduce((s, t) => s + t.totalAmount, 0),
      voidCount: voidList.length,
      cashSales,
      linePaySales,
      jkoPaySales,
      cardSales,
      totalRevenue,
      totalFoodCost,
      grossProfit,
      grossMarginPct,
      avgTicket,
    };
  }, [tickets, unpaidTickets]);

  const openingFloat = Math.max(0, Number(openingFloatInput) || 0);
  const expectedDrawerCash = openingFloat + todayStats.cashSales;
  const actualDrawerCash =
    actualDrawerInput.trim() === '' ? expectedDrawerCash : Math.max(0, Number(actualDrawerInput) || 0);
  const cashVariance = actualDrawerCash - expectedDrawerCash;

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return tickets.filter((t) => {
      if (historyFilter !== 'ALL' && t.paymentStatus !== historyFilter) return false;
      if (!q) return true;
      const qNo = `#${String(t.queueNo).padStart(3, '0')}`;
      return (
        qNo.includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.tableLabel.toLowerCase().includes(q) ||
        (t.customerName || '').toLowerCase().includes(q) ||
        (t.customerPhone || '').toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q) ||
        t.lines.some((l) => l.name.toLowerCase().includes(q))
      );
    });
  }, [tickets, historyFilter, historySearch]);

  const handleConfirmSettle = () => {
    if (!activeTicket) return;
    if (payMethod === '現金' && cashReceivedNum < payableAmount) return;
    onSettleTicket({
      ticketId: activeTicket.id,
      paymentMethod: payMethod,
      cashReceived: payMethod === '現金' ? cashReceivedNum : payableAmount,
      discountAmount: calcDiscount,
      discountLabel: discountPreset.label,
      taxId: taxId.trim() || undefined,
    });
    setReceiptTicket({
      ...activeTicket,
      discountAmount: calcDiscount,
      discountLabel: discountPreset.label,
      totalAmount: payableAmount,
      paymentStatus: 'PAID',
      paymentMethod: payMethod,
      cashReceived: payMethod === '現金' ? cashReceivedNum : payableAmount,
      cashChange: payMethod === '現金' ? cashChange : 0,
      paidAt: new Date().toISOString(),
      taxId: taxId.trim() || undefined,
    });
    setDiscountIdx(0);
    setTaxId('');
  };

  const handleSubmitShiftClose = (e: React.FormEvent) => {
    e.preventDefault();
    onCloseShift({
      shiftLabel: shiftLabel.trim() || '早班日結',
      openingCashFloat: openingFloat,
      cashSales: todayStats.cashSales,
      linePaySales: todayStats.linePaySales,
      jkoPaySales: todayStats.jkoPaySales,
      cardSales: todayStats.cardSales,
      totalRevenue: todayStats.totalRevenue,
      totalFoodCost: todayStats.totalFoodCost,
      grossProfit: todayStats.grossProfit,
      grossMarginPct: todayStats.grossMarginPct,
      orderCount: todayStats.paidCount,
      voidCount: todayStats.voidCount,
      expectedDrawerCash,
      actualDrawerCash,
      cashVariance,
      note: shiftNote.trim(),
    });
    setShiftNote('');
  };

  const handleExportSalesCsv = () => {
    const rows: string[][] = [
      [
        '單號',
        '取餐號',
        '時間',
        '類型',
        '桌號/時段',
        '顧客姓名',
        '聯絡手機',
        '備註',
        '品項明細',
        '小計',
        '折扣',
        '實收金額',
        '食材成本',
        '毛利',
        '付款狀態',
        '付款方式',
        '統編/載具',
      ],
      ...tickets.map((t) => [
        t.id,
        `#${String(t.queueNo).padStart(3, '0')}`,
        new Date(t.createdAt).toLocaleString(),
        t.orderType === '外帶' ? '外用' : t.orderType,
        t.tableLabel,
        t.customerName || '',
        t.customerPhone || '',
        t.note || '',
        t.lines
          .map((l) => `${l.name}x${l.qty}${l.modifiers.length ? `(${l.modifiers.join('/')})` : ''}`)
          .join(' ; '),
        String(t.subtotal),
        String(t.discountAmount),
        String(t.totalAmount),
        String(t.estimatedFoodCost),
        String(t.totalAmount - t.estimatedFoodCost),
        t.paymentStatus === 'PAID' ? '已結帳' : t.paymentStatus === 'VOIDED' ? '已作廢' : '待結帳',
        t.paymentMethod || '-',
        t.taxId || '',
      ]),
    ];
    exportPosCsvDownload(
      `早餐店POS營業日結_${shopName}_${new Date().toISOString().slice(0, 10)}.csv`,
      rows
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Financial KPI Summary Strip */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>收銀結帳台 ＆ 每日交班日結（Z-Report 毛利分析）</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              自動彙總現金、LINE Pay、街口支付與刷卡營收，並依進銷存 BOM 成本即時計算當日估算毛利與錢箱找零核對。
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportSalesCsv}
            disabled={tickets.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>匯出營業日結 CSV</span>
          </button>
        </div>

        <div className="bf-pos-kpi-grid pt-4 border-t border-slate-800">
          <div>
            <div className="text-xs text-slate-400">今日已結實收營收</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
              NT$ {todayStats.totalRevenue.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
              {todayStats.paidCount} 筆 · 客單 NT$ {todayStats.avgTicket}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">餐後待結帳總額</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1">
              NT$ {todayStats.unpaidTotal.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
              {todayStats.unpaidCount} 筆待結桌單
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">現金 / 電子支付分流</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-100 mt-1.5">
              現金 ${todayStats.cashSales.toLocaleString()}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
              LINE ${todayStats.linePaySales} · 街口 ${todayStats.jkoPaySales} · 卡 ${todayStats.cardSales}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">BOM 食材成本估算</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1">
              NT$ {todayStats.totalFoodCost.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">當日估算毛利 / 毛利率</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-sky-400 mt-1">
              NT$ {todayStats.grossProfit.toLocaleString()}
              <span className="text-xs font-normal text-slate-400 ml-1.5">
                ({todayStats.grossMarginPct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Split: Pending Unpaid Bills Checkout Register + Daily Shift Close */}
      <div className="bf-pos-split-grid">
        {/* Left 7 cols: Unpaid Table Bills & Cash Register */}
        <div className="bf-pos-split-main-7 bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>餐後待結帳收銀台（{unpaidTickets.length} 筆未結）</span>
            </h3>
          </div>

          {unpaidTickets.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
              目前所有內用與外帶訂單皆已結清！若客人採「餐後結帳」，待結帳桌單會即時顯示於此。
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Unpaid Queue List */}
              <div className="md:col-span-5 space-y-2 max-h-96 overflow-y-auto bf-scroll-y pr-1">
                {unpaidTickets.map((t) => {
                  const selected = activeTicket?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicketId(t.id)}
                      className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-600/15 border-emerald-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-100">
                          {t.tableLabel} · #{String(t.queueNo).padStart(3, '0')}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-amber-300">
                          NT$ {t.totalAmount}
                        </span>
                      </div>
                      {(t.customerName || t.customerPhone) && (
                        <div className="text-[11px] text-sky-300 mt-0.5 truncate">
                          {t.customerName || '未填姓名'}
                          {t.customerPhone ? ` · ${t.customerPhone}` : ''}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 mt-1 truncate">
                        {t.lines.map((l) => `${l.name}×${l.qty}`).join('、')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Register Panel */}
              {activeTicket && (
                <div className="md:col-span-7 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                    <div>
                      <div className="text-sm font-bold text-slate-100">
                        {activeTicket.tableLabel}（#{String(activeTicket.queueNo).padStart(3, '0')}）
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">{activeTicket.id}</div>
                      {(activeTicket.customerName || activeTicket.customerPhone) && (
                        <div className="text-[11px] text-sky-300 mt-0.5">
                          顧客：{activeTicket.customerName || '未填姓名'}
                          {activeTicket.customerPhone ? ` · ${activeTicket.customerPhone}` : ''}
                        </div>
                      )}
                      {activeTicket.note && (
                        <div className="text-[11px] text-amber-300 mt-0.5">
                          備註：{activeTicket.note}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">應收總計</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                        NT$ {payableAmount.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-slate-800/80">
                      <span className="font-semibold text-slate-200">結帳訂單明細</span>
                      <span className="font-mono tabular-nums">
                        共 {activeTicket.lines.reduce((s, l) => s + l.qty, 0)} 份
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto bf-scroll-y pr-1">
                      {activeTicket.lines.map((l) => (
                        <div key={l.lineId} className="flex items-start justify-between gap-2 text-slate-300">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-100">
                              {l.name}{' '}
                              <span className="font-mono tabular-nums text-slate-400">
                                (${l.unitPrice + l.extraPrice} × {l.qty})
                              </span>
                            </div>
                            {l.modifiers.length > 0 && (
                              <div className="text-[10px] text-amber-300 truncate">
                                {l.modifiers.join(' · ')}
                              </div>
                            )}
                          </div>
                          <span className="font-mono tabular-nums font-semibold shrink-0">
                            ${((l.unitPrice + l.extraPrice) * l.qty).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-1.5 border-t border-slate-800/80 space-y-0.5 text-[11px] font-mono tabular-nums">
                      <div className="flex justify-between text-slate-400">
                        <span className="font-sans">商品小計</span>
                        <span>NT$ {activeTicket.subtotal.toLocaleString()}</span>
                      </div>
                      {calcDiscount > 0 && (
                        <div className="flex justify-between text-amber-300">
                          <span className="font-sans">優惠折扣（{discountPreset.label}）</span>
                          <span>-NT$ {calcDiscount.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {CHECKOUT_DISCOUNTS.map((d, i) => (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => setDiscountIdx(i)}
                        className={`py-1.5 rounded border text-[11px] cursor-pointer ${
                          discountIdx === i
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {POS_PAYMENT_METHODS.map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => {
                          setPayMethod(pm);
                          if (pm !== '現金') setCashInput(String(payableAmount));
                        }}
                        className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                          payMethod === pm
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {pm}
                      </button>
                    ))}
                  </div>

                  {payMethod === '現金' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-5 gap-1">
                        {[
                          { label: '剛好', val: payableAmount },
                          { label: '$50', val: 50 },
                          { label: '$100', val: 100 },
                          { label: '$500', val: 500 },
                          { label: '$1000', val: 1000 },
                        ].map((b) => (
                          <button
                            key={b.label}
                            type="button"
                            onClick={() => setCashInput(String(b.val))}
                            className="py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 font-mono tabular-nums text-slate-200 cursor-pointer"
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={cashInput}
                          onChange={(e) => setCashInput(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100"
                        />
                        <div className="text-right shrink-0">
                          <div className="text-[10px] text-slate-400">應找零</div>
                          <div className="text-base font-bold font-mono tabular-nums text-amber-300">
                            NT$ {cashChange.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    placeholder="統編 / 載具（選填）"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600"
                  />

                  <button
                    type="button"
                    disabled={payMethod === '現金' && cashReceivedNum < payableAmount}
                    onClick={handleConfirmSettle}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>確認收款結帳並開立收據</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 5 cols: Daily Shift Close (Z-Report) */}
        <form
          onSubmit={handleSubmitShiftClose}
          className="bf-pos-split-side-5 bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4 text-xs"
        >
          <div className="pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-400" />
              <span>每日交班清機（Z-Report 錢箱對帳）</span>
            </h3>
            <p className="text-slate-400 mt-0.5">
              打烊點算收銀機現金，自動比對「開班零用金＋現金營收」有無短溢。
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-slate-400 mb-1">班別名稱</label>
              <input
                type="text"
                value={shiftLabel}
                onChange={(e) => setShiftLabel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">開班零用金底金 (NTD)</label>
                <input
                  type="number"
                  min={0}
                  value={openingFloatInput}
                  onChange={(e) => setOpeningFloatInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">實點錢箱現金 (NTD)</label>
                <input
                  type="number"
                  min={0}
                  value={actualDrawerInput}
                  onChange={(e) => setActualDrawerInput(e.target.value)}
                  placeholder={String(expectedDrawerCash)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100 placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between text-slate-400">
                <span className="font-sans">應在錢箱現金（底金＋現金營收）</span>
                <span className="text-slate-100 font-semibold">
                  NT$ {expectedDrawerCash.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span className="font-sans">錢箱盤點差額（溢收/短少）</span>
                <span
                  className={
                    cashVariance === 0
                      ? 'text-emerald-400 font-bold'
                      : cashVariance > 0
                        ? 'text-sky-400 font-bold'
                        : 'text-rose-400 font-bold'
                  }
                >
                  {cashVariance === 0
                    ? 'NT$ 0（平帳）'
                    : `${cashVariance > 0 ? '+' : ''}NT$ ${cashVariance.toLocaleString()}`}
                </span>
              </div>
            </div>

            <input
              type="text"
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="交班備註（例：已叫明日雞蛋 2 箱、小鈔已補）"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600"
            />

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg cursor-pointer"
            >
              儲存當日交班清機紀錄（Z-Report）
            </button>
          </div>
        </form>
      </div>

      {/* Transaction Ledger Table (結帳訂單明細) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-100">
              結帳訂單明細（共 {filteredHistory.length} 筆）
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="搜尋單號 / 姓名 / 手機 / 品名..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto bf-scroll-x">
              {(
                [
                  { id: 'ALL', label: '全部' },
                  { id: 'PAID', label: '已結帳' },
                  { id: 'UNPAID', label: '待結帳' },
                  { id: 'VOIDED', label: '已作廢' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    historyFilter === f.id
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">尚無交易紀錄</div>
        ) : (
          <>
          {/* Responsive Mobile Card List (< 640px container) */}
          <div className="bf-pos-mobile-cards space-y-2.5 max-h-[460px] overflow-y-auto bf-scroll-y pr-1">
            {filteredHistory.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono tabular-nums font-bold text-emerald-400">
                      #{String(t.queueNo).padStart(3, '0')}
                    </span>
                    <span className="font-semibold text-slate-100 truncate">{t.tableLabel}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {t.orderType === '外帶' ? '外用' : t.orderType}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-400 shrink-0">
                    NT$ {t.totalAmount.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">
                    {t.customerName ? t.customerName : '現場顧客'}
                    {t.customerPhone ? ` · ${t.customerPhone}` : ''}
                  </span>
                  <span
                    className={
                      t.paymentStatus === 'PAID'
                        ? 'text-emerald-400 font-semibold shrink-0'
                        : t.paymentStatus === 'VOIDED'
                          ? 'text-rose-400 font-semibold shrink-0'
                          : 'text-amber-400 font-semibold shrink-0'
                    }
                  >
                    {t.paymentStatus === 'PAID'
                      ? `已結 · ${t.paymentMethod || '現金'}`
                      : t.paymentStatus === 'VOIDED'
                        ? '已作廢'
                        : '餐後待結'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-300 line-clamp-2">
                  {t.lines.map((l) => `${l.name}×${l.qty}`).join('、')}
                </div>
                {t.note && (
                  <div className="text-[11px] text-amber-300 truncate">備註：{t.note}</div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {new Date(t.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · 毛利 ${(t.totalAmount - t.estimatedFoodCost).toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDetailTicket(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600/20 border border-emerald-600/50 text-emerald-300 font-semibold rounded text-[11px] cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>明細</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiptTicket(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 text-slate-200 rounded text-[11px] cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      <span>收據</span>
                    </button>
                    {t.paymentStatus !== 'VOIDED' && (
                      <button
                        type="button"
                        onClick={() => onVoidTicket(t.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-slate-400 hover:text-rose-400 text-[11px] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>退單</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet Sticky-Header Table (>= 640px container) */}
          <div className="bf-pos-desktop-table max-h-[420px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
            <table className="w-full min-w-[680px] text-xs text-left">
              <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">取餐號 / 單號</th>
                  <th className="py-2.5 px-3 font-semibold">桌號 / 類型</th>
                  <th className="py-2.5 px-3 font-semibold">品項明細</th>
                  <th className="py-2.5 px-3 font-semibold text-right">實收金額</th>
                  <th className="py-2.5 px-3 font-semibold text-right">估算毛利</th>
                  <th className="py-2.5 px-3 font-semibold">狀態 / 付款</th>
                  <th className="py-2.5 px-3 font-semibold text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {filteredHistory.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-950/60">
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <div className="font-bold text-slate-100">
                        #{String(t.queueNo).padStart(3, '0')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(t.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-100">{t.tableLabel}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.orderType === '外帶' ? '外用' : t.orderType}
                        {t.customerName ? ` · ${t.customerName}` : ''}
                        {t.customerPhone ? ` (${t.customerPhone})` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <div className="truncate">
                        {t.lines.map((l) => `${l.name}×${l.qty}`).join('、')}
                      </div>
                      {t.note && (
                        <div className="text-[11px] text-amber-300 truncate mt-0.5">
                          備註：{t.note}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-400">
                      NT$ {t.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-400">
                      NT$ {(t.totalAmount - t.estimatedFoodCost).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          t.paymentStatus === 'PAID'
                            ? 'text-emerald-400 font-semibold'
                            : t.paymentStatus === 'VOIDED'
                              ? 'text-rose-400 font-semibold'
                              : 'text-amber-400 font-semibold'
                        }
                      >
                        {t.paymentStatus === 'PAID'
                          ? `已結 · ${t.paymentMethod || '現金'}`
                          : t.paymentStatus === 'VOIDED'
                            ? '已作廢回補'
                            : '餐後待結'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailTicket(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-600/50 text-emerald-300 font-semibold rounded text-[11px] cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>明細</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptTicket(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          <span>收據</span>
                        </button>
                        {t.paymentStatus !== 'VOIDED' && (
                          <button
                            type="button"
                            onClick={() => onVoidTicket(t.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-slate-400 hover:text-rose-400 text-[11px] cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>退單</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Historical Shift Closures */}
      {shiftClosures.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-100">歷史交班清機紀錄（Z-Report）</h3>
          <div className="max-h-[320px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">交班時間 / 班別</th>
                  <th className="py-2.5 px-3 font-semibold text-right">營業額</th>
                  <th className="py-2.5 px-3 font-semibold text-right">毛利 (毛利率)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">應在錢箱 / 實點</th>
                  <th className="py-2.5 px-3 font-semibold text-right">現金差額</th>
                  <th className="py-2.5 px-3 font-semibold">備註</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300 font-mono tabular-nums">
                {shiftClosures.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-semibold text-slate-100">{s.shiftLabel}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(s.closedAt).toLocaleString()} · {s.orderCount} 筆
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                      NT$ {s.totalRevenue.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-sky-400">
                      NT$ {s.grossProfit.toLocaleString()} ({s.grossMarginPct}%)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      ${s.expectedDrawerCash.toLocaleString()} / ${s.actualDrawerCash.toLocaleString()}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        s.cashVariance === 0
                          ? 'text-emerald-400'
                          : s.cashVariance > 0
                            ? 'text-sky-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {s.cashVariance === 0
                        ? '0（平帳）'
                        : `${s.cashVariance > 0 ? '+' : ''}${s.cashVariance}`}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-slate-400">{s.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Checkout Order Details Modal (結帳訂單明細視窗) */}
      {detailTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailTicket(null);
          }}
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bf-scroll-y bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-base font-bold text-slate-100">結帳訂單明細</h3>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    #{String(detailTicket.queueNo).padStart(3, '0')}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                  單號：{detailTicket.id} · 建立：{new Date(detailTicket.createdAt).toLocaleString()}
                  {detailTicket.paidAt
                    ? ` · 結帳：${new Date(detailTicket.paidAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTicket(null)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">用餐類型 / 桌號</div>
                <div className="font-semibold text-slate-100 mt-0.5">
                  {detailTicket.orderType === '外帶' ? '外用' : detailTicket.orderType} ·{' '}
                  {detailTicket.tableLabel}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">結帳狀態 / 付款方式</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    detailTicket.paymentStatus === 'PAID'
                      ? 'text-emerald-400'
                      : detailTicket.paymentStatus === 'VOIDED'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                  }`}
                >
                  {detailTicket.paymentStatus === 'PAID'
                    ? `已結帳 · ${detailTicket.paymentMethod || '現金'}`
                    : detailTicket.paymentStatus === 'VOIDED'
                      ? '已作廢退單'
                      : '餐後待結帳'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">顧客姓名 / 手機</div>
                <div className="text-sky-300 font-medium mt-0.5">
                  {detailTicket.customerName || '現場顧客'}
                  {detailTicket.customerPhone ? ` · ${detailTicket.customerPhone}` : ''}
                </div>
              </div>
              {detailTicket.note && (
                <div className="col-span-2 sm:col-span-3 pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] text-slate-500">訂單備註</div>
                  <div className="text-amber-300 mt-0.5">{detailTicket.note}</div>
                </div>
              )}
              {detailTicket.taxId && (
                <div className="col-span-2 sm:col-span-3">
                  <div className="text-[10px] text-slate-500">統一編號 / 載具</div>
                  <div className="font-mono text-slate-200 mt-0.5">{detailTicket.taxId}</div>
                </div>
              )}
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden">
              <div className="max-h-56 overflow-y-auto bf-scroll-y">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">品項 / 客製加料</th>
                      <th className="py-2.5 px-3 font-semibold">工作站</th>
                      <th className="py-2.5 px-3 font-semibold text-right">單價</th>
                      <th className="py-2.5 px-3 font-semibold text-right">數量</th>
                      <th className="py-2.5 px-3 font-semibold text-right">小計</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {detailTicket.lines.map((l) => (
                      <tr key={l.lineId}>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-100">{l.name}</div>
                          {l.modifiers.length > 0 && (
                            <div className="text-[11px] text-amber-300 mt-0.5">
                              {l.modifiers.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-400">
                          {l.station === 'DRINK' ? '飲品吧' : '煎台'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">
                          ${l.unitPrice + l.extraPrice}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{l.qty}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-400">
                          NT$ {((l.unitPrice + l.extraPrice) * l.qty).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between text-slate-400">
                <span className="font-sans">商品小計（共 {detailTicket.lines.reduce((s, l) => s + l.qty, 0)} 份）</span>
                <span>NT$ {detailTicket.subtotal.toLocaleString()}</span>
              </div>
              {detailTicket.discountAmount > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span className="font-sans">優惠折扣（{detailTicket.discountLabel}）</span>
                  <span>-NT$ {detailTicket.discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-emerald-400 pt-1.5 border-t border-slate-800">
                <span className="font-sans text-slate-100">結帳實收金額</span>
                <span>NT$ {detailTicket.totalAmount.toLocaleString()}</span>
              </div>
              {detailTicket.paymentStatus === 'PAID' && detailTicket.paymentMethod === '現金' && (
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span className="font-sans">實收現金 / 找零</span>
                  <span>
                    NT$ {(detailTicket.cashReceived ?? detailTicket.totalAmount).toLocaleString()} ／ 找零 NT${' '}
                    {(detailTicket.cashChange ?? 0).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[11px] text-sky-400 pt-1 border-t border-slate-800/80">
                <span className="font-sans">估算食材成本 / 本單毛利</span>
                <span>
                  成本 NT$ {detailTicket.estimatedFoodCost.toLocaleString()} ／ 毛利 NT${' '}
                  {(detailTicket.totalAmount - detailTicket.estimatedFoodCost).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = detailTicket;
                  setDetailTicket(null);
                  setReceiptTicket(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>開啟電子收據</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTicket(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg cursor-pointer"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Electronic Receipt Preview Modal */}
      {receiptTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto bf-scroll-y bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between border-b border-dashed border-slate-300 pb-3">
              <div>
                <div className="text-base font-bold">{shopName}</div>
                <div className="text-xs text-slate-500 mt-0.5">{receiptSubtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptTicket(null)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1 font-mono tabular-nums text-slate-700">
              <div className="flex justify-between">
                <span>取餐號碼</span>
                <span className="font-bold text-slate-900">
                  #{String(receiptTicket.queueNo).padStart(3, '0')} ({receiptTicket.orderType === '外帶' ? '外用' : receiptTicket.orderType} · {receiptTicket.tableLabel})
                </span>
              </div>
              {receiptTicket.customerName && (
                <div className="flex justify-between">
                  <span className="font-sans">顧客姓名</span>
                  <span className="font-sans font-semibold text-slate-900">{receiptTicket.customerName}</span>
                </div>
              )}
              {receiptTicket.customerPhone && (
                <div className="flex justify-between">
                  <span className="font-sans">聯絡手機</span>
                  <span>{receiptTicket.customerPhone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>單據編號</span>
                <span>{receiptTicket.id}</span>
              </div>
              <div className="flex justify-between">
                <span>時間</span>
                <span>{new Date(receiptTicket.createdAt).toLocaleString()}</span>
              </div>
              {receiptTicket.note && (
                <div className="flex justify-between gap-3">
                  <span className="font-sans shrink-0">備註</span>
                  <span className="font-sans text-right text-slate-900">{receiptTicket.note}</span>
                </div>
              )}
              {receiptTicket.taxId && (
                <div className="flex justify-between">
                  <span>統編 / 載具</span>
                  <span>{receiptTicket.taxId}</span>
                </div>
              )}
            </div>

            <div className="border-t border-b border-dashed border-slate-300 py-3 space-y-1.5 text-xs">
              {receiptTicket.lines.map((l) => (
                <div key={l.lineId} className="flex justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {l.name} × {l.qty}
                    </div>
                    {l.modifiers.length > 0 && (
                      <div className="text-[11px] text-slate-500">{l.modifiers.join(' / ')}</div>
                    )}
                  </div>
                  <span className="font-mono tabular-nums font-semibold">
                    ${((l.unitPrice + l.extraPrice) * l.qty).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs font-mono tabular-nums">
              {receiptTicket.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span className="font-sans">優惠折扣（{receiptTicket.discountLabel}）</span>
                  <span>-${receiptTicket.discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900">
                <span className="font-sans">總計金額</span>
                <span>NT$ {receiptTicket.totalAmount.toLocaleString()}</span>
              </div>
              {receiptTicket.paymentStatus === 'PAID' && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span className="font-sans">付款方式（{receiptTicket.paymentMethod}）</span>
                    <span>實收 NT$ {(receiptTicket.cashReceived ?? receiptTicket.totalAmount).toLocaleString()}</span>
                  </div>
                  {receiptTicket.paymentMethod === '現金' && (
                    <div className="flex justify-between text-slate-600">
                      <span className="font-sans">找零</span>
                      <span>NT$ {(receiptTicket.cashChange ?? 0).toLocaleString()}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setReceiptTicket(null)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              關閉收據預覽
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
