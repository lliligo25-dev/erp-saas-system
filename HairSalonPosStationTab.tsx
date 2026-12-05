/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Scissors,
  Sparkles,
  User,
} from 'lucide-react';
import {
  SALON_STAGE_META,
  SalonServiceStage,
  SalonServiceTicket,
  SalonWorkStation,
} from '../services/hairSalonPosEngine';

interface HairSalonPosStationTabProps {
  isLightTheme: boolean;
  tickets: SalonServiceTicket[];
  onAdvanceStage: (ticketId: string, nextStage: SalonServiceStage) => void;
  onGoToCheckout: (ticketId: string) => void;
}

const ACTIVE_STAGES: SalonServiceStage[] = [
  'CHECKED_IN',
  'WASHING',
  'SERVICING',
  'STYLING',
];

function formatElapsedMinutes(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} 分`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs} 小時 ${rem} 分`;
}

export const HairSalonPosStationTab: React.FC<HairSalonPosStationTabProps> = ({
  isLightTheme,
  tickets,
  onAdvanceStage,
  onGoToCheckout,
}) => {
  const [stationFilter, setStationFilter] = useState<'ALL' | SalonWorkStation>('ALL');
  const [showCompleted, setShowCompleted] = useState(false);

  const surfaceCard = isLightTheme
    ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-sm'
    : 'bg-slate-900/75 border-white/10 text-slate-100';
  const surfaceSubtle = isLightTheme
    ? 'bg-slate-100/90 border-slate-200 text-slate-800'
    : 'bg-white/[0.04] border-white/10 text-slate-200';
  const mutedText = isLightTheme ? 'text-slate-600' : 'text-slate-400';
  const headingText = isLightTheme ? 'text-slate-900' : 'text-white';

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (!showCompleted && t.stage === 'DONE') return false;
      if (stationFilter === 'ALL') return true;
      return t.items.some((line) => line.station === stationFilter);
    });
  }, [tickets, stationFilter, showCompleted]);

  const stageCounts = useMemo(() => {
    const counts: Record<SalonServiceStage, number> = {
      CHECKED_IN: 0,
      WASHING: 0,
      SERVICING: 0,
      STYLING: 0,
      DONE: 0,
    };
    for (const t of tickets) {
      counts[t.stage] = (counts[t.stage] || 0) + 1;
    }
    return counts;
  }, [tickets]);

  return (
    <div className="space-y-4">
      {/* Top Filter & Stage Summary Bar */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surfaceCard}`}>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: '全部工位' },
              { key: 'STYLIST', label: '設計師剪染燙區' },
              { key: 'ASSISTANT', label: '助理洗護／頭療區' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStationFilter(f.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                stationFilter === f.key
                  ? 'bg-amber-600 text-white'
                  : surfaceSubtle
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className={mutedText}>
            現場進行中：
            <strong className={`ml-1 tabular-nums ${headingText}`}>
              {stageCounts.CHECKED_IN +
                stageCounts.WASHING +
                stageCounts.SERVICING +
                stageCounts.STYLING}
            </strong>{' '}
            組 · 已完單{' '}
            <strong className={`tabular-nums ${headingText}`}>{stageCounts.DONE}</strong> 組
          </span>
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${surfaceSubtle}`}
          >
            {showCompleted ? '隱藏已完單' : '顯示今日已完單'}
          </button>
        </div>
      </div>

      {/* 4-Column Live Salon Floor Board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ACTIVE_STAGES.map((stage) => {
          const meta = SALON_STAGE_META[stage];
          const colTickets = filteredTickets.filter((t) => t.stage === stage);

          return (
            <div
              key={stage}
              className={`flex flex-col rounded-2xl border p-3.5 ${surfaceCard}`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-current/10 pb-2.5">
                <h3 className={`text-sm font-bold ${headingText}`}>{meta.label}</h3>
                <span className={`text-xs font-bold tabular-nums ${mutedText}`}>
                  {colTickets.length} 組
                </span>
              </div>

              <div className="space-y-3">
                {colTickets.length === 0 ? (
                  <div className={`rounded-xl border border-dashed py-8 text-center text-xs ${mutedText} ${surfaceSubtle}`}>
                    目前無等候顧客
                  </div>
                ) : (
                  colTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className={`rounded-xl border p-3.5 transition ${surfaceSubtle}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black tabular-nums text-amber-500">
                              {ticket.ticketNo}
                            </span>
                            <span className={`text-sm font-bold ${headingText}`}>
                              {ticket.clientName || '現場貴賓'}
                            </span>
                          </div>
                          <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                            {ticket.seatLabel} ·{' '}
                            {ticket.visitType === 'APPOINTMENT' ? '預約客' : '現場客'} ·{' '}
                            {ticket.stylistName}
                          </div>
                        </div>
                        <div className={`flex items-center gap-1 text-[11px] tabular-nums ${mutedText}`}>
                          <Clock className="h-3 w-3" />
                          {formatElapsedMinutes(ticket.createdAt)}
                        </div>
                      </div>

                      {/* Service lines */}
                      <div className="mt-2.5 space-y-1.5 border-t border-current/10 pt-2.5">
                        {ticket.items.map((line) => (
                          <div key={line.lineId} className="text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`font-semibold ${headingText}`}>
                                {line.serviceName} ×{line.qty}
                              </span>
                              <span className={`text-[11px] ${mutedText}`}>
                                {line.station === 'STYLIST' ? '設計師' : '助理'}
                              </span>
                            </div>
                            <div className={`text-[11px] ${mutedText}`}>
                              {line.stylistName} · {line.hairLengthLabel}
                              {line.addons.length > 0
                                ? ` · 加購：${line.addons.map((a) => a.label).join('、')}`
                                : ''}
                            </div>
                          </div>
                        ))}
                      </div>

                      {ticket.note && (
                        <div className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-600 dark:text-amber-300">
                          備註：{ticket.note}
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                        <div className={`text-xs font-bold tabular-nums ${headingText}`}>
                          NT$ {ticket.total.toLocaleString()}
                          <span className={`ml-1.5 font-normal ${
                            ticket.paymentStatus === 'PAID' ? 'text-emerald-500' : 'text-amber-500'
                          }`}>
                            {ticket.paymentStatus === 'PAID' ? '已結帳' : '待結帳'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        {meta.nextStage && (
                          <button
                            type="button"
                            onClick={() => onAdvanceStage(ticket.id, meta.nextStage!)}
                            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-500"
                          >
                            {meta.nextLabel}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {ticket.paymentStatus === 'UNPAID' && (
                          <button
                            type="button"
                            onClick={() => onGoToCheckout(ticket.id)}
                            className={`flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${surfaceCard}`}
                            title="前往櫃檯結帳"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            結帳
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Completed Tickets Section (Optional Toggle) */}
      {showCompleted && (
        <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
          <h3 className={`mb-3 flex items-center gap-2 text-sm font-bold ${headingText}`}>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            今日已完單紀錄（{tickets.filter((t) => t.stage === 'DONE').length}）
          </h3>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {tickets
              .filter((t) => t.stage === 'DONE')
              .map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between rounded-xl border p-3 text-xs ${surfaceSubtle}`}
                >
                  <div>
                    <div className={`font-bold ${headingText}`}>
                      {t.ticketNo} · {t.clientName || '現場客'}（{t.stylistName}）
                    </div>
                    <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                      {t.items.map((l) => l.serviceName).join('、')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-bold tabular-nums ${headingText}`}>
                      NT$ {t.total.toLocaleString()}
                    </div>
                    {t.paymentStatus === 'UNPAID' ? (
                      <button
                        type="button"
                        onClick={() => onGoToCheckout(t.id)}
                        className="mt-1 text-[11px] font-semibold text-amber-500 hover:underline"
                      >
                        尚未結帳 →
                      </button>
                    ) : (
                      <div className="text-[11px] text-emerald-500">已結清</div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
