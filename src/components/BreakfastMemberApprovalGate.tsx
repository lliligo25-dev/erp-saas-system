/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { BreakfastPlanOrderCard } from './BreakfastPlanOrderCard';

interface BreakfastMemberApprovalGateProps {
  memberMid: string;
  memberName: string;
  onApprovedUnlocked: () => void;
  onExitToMain: () => void;
}

export const BreakfastMemberApprovalGate: React.FC<BreakfastMemberApprovalGateProps> = ({
  memberMid,
  memberName,
  onApprovedUnlocked,
  onExitToMain,
}) => {
  return (
    <div className="min-h-screen min-h-[100dvh] w-full flex-1 bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Accent Header */}
        <div className="px-5 sm:px-6 py-5 border-b border-slate-800 bg-slate-900/90 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-100">
                  專屬早餐店系統 · 月租 500 元訂購與核定開通
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-300">
                  {memberMid} · {memberName}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                請選擇月租 500 元、代打菜單或年繳方案並填寫付款對帳資訊送單，總部核定後即刻解鎖完整早餐店 POS 點餐、廚房出餐與進銷存系統。
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <BreakfastPlanOrderCard
            memberMid={memberMid}
            memberName={memberName}
            theme="dark"
            mode="gate"
            onApprovedUnlocked={onApprovedUnlocked}
          />

          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onExitToMain}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回管理工作台</span>
            </button>
            <span className="text-[11px] text-slate-500">
              亦可於「AI 軟體訂購中心」隨時查詢訂單進度或購買月租 500 元續約
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
