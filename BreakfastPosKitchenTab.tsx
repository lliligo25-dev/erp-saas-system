/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChefHat,
  Coffee,
  Flame,
  RotateCcw,
} from 'lucide-react';
import { KitchenStation, PosOrderTicket } from '../services/breakfastPosEngine';

interface BreakfastPosKitchenTabProps {
  tickets: PosOrderTicket[];
  onAdvanceKitchenStatus: (ticketId: string) => void;
  onToggleLineCooked: (ticketId: string, lineId: string) => void;
  onVoidTicket: (ticketId: string) => void;
  onGoToCheckout: (ticketId: string) => void;
}

export const BreakfastPosKitchenTab: React.FC<BreakfastPosKitchenTabProps> = ({
  tickets,
  onAdvanceKitchenStatus,
  onToggleLineCooked,
  onVoidTicket,
  onGoToCheckout,
}) => {
  const [stationFilter, setStationFilter] = useState<'ALL' | KitchenStation>('ALL');
  const [compactCol, setCompactCol] = useState<'ALL' | 'PENDING' | 'COOKING' | 'DONE'>('ALL');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [calledQueueNo, setCalledQueueNo] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const activeTickets = useMemo(
    () =>
      tickets.filter((t) => {
        if (t.kitchenStatus === 'VOIDED') return false;
        if (stationFilter === 'ALL') return true;
        return t.lines.some((l) => l.station === stationFilter);
      }),
    [tickets, stationFilter]
  );

  // Real-time batch prep summary for griddle & drink bar (待製作 + 製作中彙總)
  const batchPrepSummary = useMemo(() => {
    const map = new Map<string, { name: string; station: KitchenStation; qty: number }>();
    for (const t of activeTickets) {
      if (t.kitchenStatus !== 'PENDING' && t.kitchenStatus !== 'COOKING') continue;
      for (const l of t.lines) {
        if (l.cookedDone) continue;
        if (stationFilter !== 'ALL' && l.station !== stationFilter) continue;
        const cur = map.get(l.name) || { name: l.name, station: l.station, qty: 0 };
        cur.qty += l.qty;
        map.set(l.name, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [activeTickets, stationFilter]);

  const pendingCount = activeTickets.filter((t) => t.kitchenStatus === 'PENDING').length;
  const cookingCount = activeTickets.filter((t) => t.kitchenStatus === 'COOKING').length;
  const readyDoneCount = activeTickets.filter(
    (t) => t.kitchenStatus === 'READY' || t.kitchenStatus === 'DONE'
  ).length;

  const getElapsedMinutes = (iso: string) =>
    Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* KDS Station Control Header & Batch Prep Summary */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <ChefHat className="w-4 h-4 text-emerald-400" />
              <span>廚房即時出餐看板（KDS 分站控單）</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              煎台與飲品吧可獨立檢視待做品項、逐項點擊劃單、一鍵叫號取餐；超過 8 分鐘自動醒目提醒。
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setStationFilter('ALL')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                stationFilter === 'ALL'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              全部工作站
            </button>
            <button
              type="button"
              onClick={() => setStationFilter('GRILL')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                stationFilter === 'GRILL'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>煎台熱食</span>
            </button>
            <button
              type="button"
              onClick={() => setStationFilter('DRINK')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                stationFilter === 'DRINK'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>飲品吧台</span>
            </button>
          </div>
        </div>

        {/* Live Batch Prep Summary (煎台一次煎彙總) */}
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">
              現場待做品項總計（方便煎台／飲料一次備料）
            </span>
            {calledQueueNo !== null && (
              <span className="text-emerald-400 font-semibold font-mono tabular-nums">
                目前叫號取餐：#{String(calledQueueNo).padStart(3, '0')} 號
              </span>
            )}
          </div>
          {batchPrepSummary.length === 0 ? (
            <div className="text-xs text-slate-500">目前無待製作餐點，煎台與飲品吧已清空。</div>
          ) : (
            <div className="flex flex-nowrap items-center gap-x-5 gap-y-1.5 text-xs overflow-x-auto bf-scroll-x pb-1">
              {batchPrepSummary.map((item) => (
                <div key={item.name} className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <span className={item.station === 'DRINK' ? 'text-sky-300' : 'text-amber-300'}>
                    {item.name}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-100">
                    × {item.qty}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Responsive KDS Column Switcher (Phone & Tablet < 1024px) */}
      <div className="bf-pos-mobile-panel-bar items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto bf-scroll-x">
        {(
          [
            { id: 'ALL', label: `全部 (${activeTickets.length})` },
            { id: 'PENDING', label: `待製作 (${pendingCount})` },
            { id: 'COOKING', label: `製作中 (${cookingCount})` },
            { id: 'DONE', label: `已完成 (${readyDoneCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCompactCol(tab.id)}
            className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              compactCol === tab.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Responsive 3-Column KDS Kanban */}
      <div className="bf-pos-kds-grid">
        {(
          [
            {
              key: 'PENDING',
              title: '待製作新單',
              count: pendingCount,
              accent: 'text-amber-400',
              actionLabel: '接單開始製作',
              filter: (t: PosOrderTicket) => t.kitchenStatus === 'PENDING',
            },
            {
              key: 'COOKING',
              title: '煎台／吧台製作中',
              count: cookingCount,
              accent: 'text-sky-400',
              actionLabel: '完成出餐叫號',
              filter: (t: PosOrderTicket) => t.kitchenStatus === 'COOKING',
            },
            {
              key: 'DONE',
              title: '已完成出餐',
              count: readyDoneCount,
              accent: 'text-emerald-400',
              actionLabel: '',
              filter: (t: PosOrderTicket) =>
                t.kitchenStatus === 'READY' || t.kitchenStatus === 'DONE',
            },
          ] as const
        ).map((col) => {
          const list = activeTickets.filter(col.filter);
          return (
            <div
              key={col.key}
              className={`bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3 ${
                compactCol !== 'ALL' && compactCol !== col.key ? 'bf-pos-panel-hidden-compact' : ''
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className={`text-sm font-bold ${col.accent}`}>{col.title}</h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {col.count} 單
                </span>
              </div>

              {list.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">目前無此狀態訂單</div>
              ) : (
                <div className="space-y-3 max-h-[62vh] overflow-y-auto bf-scroll-y pr-1">
                  {list.map((ticket) => {
                    const mins = getElapsedMinutes(ticket.createdAt);
                    const isOverdue = col.key !== 'DONE' && mins >= 8;
                    const visibleLines =
                      stationFilter === 'ALL'
                        ? ticket.lines
                        : ticket.lines.filter((l) => l.station === stationFilter);

                    return (
                      <div
                        key={ticket.id}
                        className={`p-4 rounded-xl bg-slate-950 border space-y-3 text-xs ${
                          isOverdue ? 'border-rose-600/80' : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-100 flex items-center gap-2">
                              <span className="font-mono tabular-nums text-emerald-400">
                                #{String(ticket.queueNo).padStart(3, '0')}
                              </span>
                              <span>{ticket.tableLabel}</span>
                              <span className="text-slate-500 font-normal">
                                · {ticket.orderType === '外帶' ? '外用' : ticket.orderType}
                              </span>
                            </div>
                            {(ticket.customerName || ticket.customerPhone) && (
                              <div className="text-[11px] text-sky-300 mt-0.5 font-medium">
                                顧客：{ticket.customerName || '未填姓名'}
                                {ticket.customerPhone ? (
                                  <span className="font-mono tabular-nums text-slate-300 ml-1.5">
                                    {ticket.customerPhone}
                                  </span>
                                ) : null}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 font-mono tabular-nums">
                              <span>
                                {new Date(ticket.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {col.key !== 'DONE' && (
                                <span className={isOverdue ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                                  · 已等 {mins} 分鐘{isOverdue ? '（逾時）' : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums font-bold text-slate-100">
                              NT$ {ticket.totalAmount.toLocaleString()}
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 ${
                                ticket.paymentStatus === 'PAID'
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {ticket.paymentStatus === 'PAID'
                                ? `已結 (${ticket.paymentMethod || '現金'})`
                                : '餐後待結'}
                            </div>
                          </div>
                        </div>

                        {/* Clickable Line Checkoff */}
                        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                          {visibleLines.map((line) => (
                            <button
                              key={line.lineId}
                              type="button"
                              onClick={() => onToggleLineCooked(ticket.id, line.lineId)}
                              className={`w-full text-left flex items-start justify-between gap-2 py-1 px-1.5 rounded hover:bg-slate-900 cursor-pointer ${
                                line.cookedDone ? 'opacity-45 line-through' : ''
                              }`}
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                <span
                                  className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                    line.cookedDone
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-700'
                                  }`}
                                >
                                  {line.cookedDone && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <div className="min-w-0">
                                  <span className="font-semibold text-slate-100">
                                    {line.name} × {line.qty}
                                  </span>
                                  {line.modifiers.length > 0 && (
                                    <div className="text-[11px] text-amber-300">
                                      {line.modifiers.join(' / ')}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <span className="text-[10px] text-slate-500 shrink-0">
                                {line.station === 'DRINK' ? '飲品' : '煎台'}
                              </span>
                            </button>
                          ))}
                        </div>

                        {ticket.note && (
                          <div className="px-2.5 py-1.5 rounded bg-amber-950/40 border border-amber-800/50 text-[11px] text-amber-200">
                            備註：{ticket.note}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {ticket.paymentStatus === 'UNPAID' && (
                              <button
                                type="button"
                                onClick={() => onGoToCheckout(ticket.id)}
                                className="px-2.5 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-600/50 text-amber-200 rounded-md text-[11px] font-semibold cursor-pointer"
                              >
                                前往結帳
                              </button>
                            )}
                            {col.key !== 'DONE' && (
                              <button
                                type="button"
                                onClick={() => onVoidTicket(ticket.id)}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                                title="作廢退單並自動回補庫存"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>退單</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {col.key === 'DONE' && (
                              <button
                                type="button"
                                onClick={() => setCalledQueueNo(ticket.queueNo)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md text-[11px] font-semibold cursor-pointer"
                              >
                                <Bell className="w-3 h-3 text-emerald-400" />
                                <span>叫號 #{String(ticket.queueNo).padStart(3, '0')}</span>
                              </button>
                            )}
                            {col.actionLabel && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (col.key === 'COOKING') setCalledQueueNo(ticket.queueNo);
                                  onAdvanceKitchenStatus(ticket.id);
                                }}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-md whitespace-nowrap cursor-pointer"
                              >
                                {col.actionLabel}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
