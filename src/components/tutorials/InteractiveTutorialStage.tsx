/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  CheckCircle2,
  Cpu,
  FileSignature,
  Globe,
  Layers,
  Mic,
  MonitorUp,
  MousePointer2,
  QrCode,
  Radio,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type { TutorialStepSpec } from './tutorialCurriculum';

interface InteractiveTutorialStageProps {
  step: TutorialStepSpec;
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  stepProgressPct: number;
  showCaptions: boolean;
}

/**
 * Pure client-side interactive animated simulation stage (16:9).
 * Uses GPU-composited transforms and opacity only; zero external media dependencies.
 */
export const InteractiveTutorialStage: React.FC<InteractiveTutorialStageProps> = ({
  step,
  stepIndex,
  totalSteps,
  isPlaying,
  stepProgressPct,
  showCaptions,
}) => {
  const renderScene = () => {
    switch (step.sceneKey) {
      /* ---------------- Lesson 1: Tri-Engine ---------------- */
      case 'tri_host_domain':
        return (
          <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[#0B0E14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-white">
                <Radio className="w-4 h-4 text-rose-400" />
                <span>光匣直播・雙向視訊大廳</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">公開正式主機檢查</span>
            </div>

            <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 space-y-3">
              <div className="text-xs sm:text-sm font-bold text-amber-200">
                手機掃碼防 403 切換開關
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-xs text-slate-400">
                  <div className="font-semibold">目前預覽網域</div>
                  <div className="text-[11px] font-mono mt-1 truncate">ais-dev-...run.app</div>
                </div>
                <div className="rounded-lg border-2 border-emerald-400 bg-emerald-950/50 p-3 text-xs text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.22)]">
                  <div className="font-bold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-emerald-300" />
                    <span>公開正式主機（不 403）</span>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-300/90 mt-1 truncate">
                    ais-pre-...run.app
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>掃碼連結已自動指向公開站點</span>
              <span className="text-emerald-300 font-semibold">狀態：外部手機免登入可直連</span>
            </div>
          </div>
        );

      case 'tri_engine_pick':
        return (
          <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[#0B0E14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-xs sm:text-sm font-semibold text-white">
                選擇視訊傳輸引擎（三引擎 SFU 架構）
              </div>
              <span className="text-[11px] font-mono text-amber-300">自動備援切換</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-slate-200">內建 P2P 直連</div>
                <div className="text-[11px] text-slate-400">200 元月租預設</div>
                <div className="text-[11px] font-mono text-emerald-300 pt-1">流量成本 NT$ 0</div>
              </div>
              <div className="rounded-xl border-2 border-amber-400 bg-amber-950/35 p-3.5 space-y-1.5 shadow-[0_0_24px_rgba(245,158,11,0.2)]">
                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Cloudflare SFU</span>
                </div>
                <div className="text-[11px] text-amber-100/80">500 元專業版啟用</div>
                <div className="text-[11px] font-mono text-amber-300 pt-1">全球邊緣低延遲</div>
              </div>
              <div className="rounded-xl border border-sky-500/45 bg-sky-950/25 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-sky-200">LiveKit Cloud</div>
                <div className="text-[11px] text-sky-200/75">企業大型多方</div>
                <div className="text-[11px] font-mono text-sky-300 pt-1">多人同步穩定</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>單路推流即可同時分發給 30～50 位觀眾</span>
              <span className="font-mono text-amber-300">引擎：Cloudflare Realtime</span>
            </div>
          </div>
        );

      case 'tri_quota_guard':
        return (
          <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[#0B0E14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-xs sm:text-sm font-semibold text-white">
                光匣會員月租與 100GB 雲端防爆帳安全閥
              </div>
              <span className="text-[11px] font-mono text-emerald-300">NT$ 500 專業版</span>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">本月雲端 SFU 流量使用量</span>
                <span className="font-mono tabular-nums text-amber-300 font-bold">
                  68.4 GB / 100.0 GB
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 transition-transform duration-700 origin-left"
                  style={{ transform: 'scaleX(0.684)' }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5 text-[11px] text-slate-300">
                  達 100GB 上限後：<strong className="text-emerald-300">自動回切免費 P2P</strong>
                </div>
                <div className="rounded-lg bg-amber-950/40 border border-amber-500/50 p-2.5 text-[11px] text-amber-200 font-semibold">
                  隨時可申請加購 +100GB（NT$ 250）
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>自主獨立開播 · 免簽約 · 零超額欠費風險</span>
              <span className="text-emerald-300 font-semibold">安全閥運作中</span>
            </div>
          </div>
        );

      case 'tri_go_live':
        return (
          <div className="w-full h-full p-5 sm:p-7 flex flex-col justify-between bg-[#0B0E14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-xs sm:text-sm font-semibold text-white">開播前最後確認</div>
              <span className="text-[11px] font-mono text-slate-400">專屬獨立房號</span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-700 bg-slate-900 p-3">
                  <div className="text-[10px] text-slate-400">直播間標題</div>
                  <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                    新品實拍鑑賞・限時 VIP 專場
                  </div>
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-900 p-3">
                  <div className="text-[10px] text-slate-400">自動生成獨立房號</div>
                  <div className="text-xs sm:text-sm font-mono font-bold text-amber-300 mt-0.5">
                    LIVE-8492
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-amber-400 text-slate-950 py-3 px-5 text-center text-sm font-extrabold shadow-[0_0_28px_rgba(251,191,36,0.3)]">
                立即開啟雙向視訊直播間（1080p HD）
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex justify-between">
              <span>不會公開列於百貨大廳</span>
              <span className="text-emerald-300">攝影機與麥克風就緒</span>
            </div>
          </div>
        );

      /* ---------------- Lesson 2: 1080p Quality & Screen Share ---------------- */
      case 'q_default_1080p':
      case 'q_hot_switch':
      case 'q_screen_share':
      case 'q_live_meter': {
        const isScreen = step.sceneKey === 'q_screen_share';
        const isHot = step.sceneKey === 'q_hot_switch';
        const isMeter = step.sceneKey === 'q_live_meter';
        return (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col justify-between bg-[#090D16]">
            {/* Top Status Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Video className="w-4 h-4 text-sky-400" />
                <span>{isScreen ? '1080p 細節銳利簡報共享中' : '桌機 1080p 超清視訊舞台'}</span>
              </div>
              <div
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] tabular-nums transition-opacity ${
                  isMeter
                    ? 'bg-emerald-500/20 border-2 border-emerald-400 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                    : 'bg-slate-900 border border-slate-700 text-emerald-300'
                }`}
              >
                實測輸出：1920×1080 · 30fps · {isHot || isScreen ? '6.0M' : '4.2M'}
              </div>
            </div>

            {/* Main Viewport */}
            <div className="grid grid-cols-12 gap-3 flex-1 py-3 min-h-0">
              <div className="col-span-8 rounded-xl border border-slate-700 bg-slate-900/90 p-3.5 flex flex-col justify-between">
                {isScreen ? (
                  <>
                    <div className="flex items-center justify-between text-[11px] text-sky-300 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <MonitorUp className="w-3.5 h-3.5" />
                        Q4 營運財報與業績分潤試算表.xlsx
                      </span>
                      <span className="font-mono">contentHint: detail</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 my-2 font-mono text-[11px] tabular-nums">
                      <div className="rounded bg-slate-950 border border-slate-800 p-2">
                        <div className="text-slate-400 text-[10px]">本月毛利</div>
                        <div className="text-emerald-300 font-bold mt-0.5">NT$ 2,480,000</div>
                      </div>
                      <div className="rounded bg-slate-950 border border-slate-800 p-2">
                        <div className="text-slate-400 text-[10px]">達成率</div>
                        <div className="text-amber-300 font-bold mt-0.5">118.4%</div>
                      </div>
                      <div className="rounded bg-slate-950 border border-slate-800 p-2">
                        <div className="text-slate-400 text-[10px]">文字銳利度</div>
                        <div className="text-sky-300 font-bold mt-0.5">1080p 無壓縮</div>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      鎖定解析度優先（maintain-resolution），小字與數字零模糊
                    </div>
                  </>
                ) : (
                  <div className="h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>主講人鏡頭畫面</span>
                      <span className="font-mono text-emerald-300">adaptiveStream: OFF</span>
                    </div>
                    <div className="flex items-center justify-center py-3">
                      <div className="text-center space-y-1">
                        <div className="text-lg sm:text-xl font-bold text-white font-mono tabular-nums">
                          1920 × 1080 FHD
                        </div>
                        <div className="text-[11px] text-slate-400">
                          強制高畫質回傳 · 不再被自動壓成 360p 糊畫面
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span>LiveKit / Cloudflare / P2P 同步生效</span>
                      <span>Bitrate: {isHot ? '6.0 Mbps' : '4.2 Mbps'}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="col-span-4 rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-col justify-between">
                <div className="text-[11px] font-semibold text-slate-300">四段即時畫質檔位</div>
                <div className="space-y-1.5 text-[11px] font-mono">
                  {[
                    { k: '540p 省流', br: '1.2M', active: false },
                    { k: '720p 高清', br: '2.5M', active: false },
                    { k: '1080p 超清', br: '4.2M', active: step.sceneKey === 'q_default_1080p' },
                    { k: '1080p+ 銳利', br: '6.0M', active: isHot || isScreen || isMeter },
                  ].map((tier) => (
                    <div
                      key={tier.k}
                      className={`px-2.5 py-1.5 rounded-md flex items-center justify-between ${
                        tier.active
                          ? 'bg-sky-500/20 border border-sky-400 text-sky-200 font-bold'
                          : 'bg-slate-950/70 border border-slate-800 text-slate-400'
                      }`}
                    >
                      <span>{tier.k}</span>
                      <span>{tier.br}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Control Dock */}
            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-800 text-[11px]">
              <span className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300">
                麥克風
              </span>
              <span
                className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                  isScreen
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                簡報共享
              </span>
              <span
                className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                  isHot
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                畫質：{isHot || isScreen ? '1080p+ 6M' : '1080p 4.2M'}
              </span>
            </div>
          </div>
        );
      }

      /* ---------------- Lesson 3: Cohost & Camera Flip ---------------- */
      case 'co_viewer_request':
      case 'co_host_approve':
      case 'co_flip_cam':
      case 'co_remove_guest': {
        const isOnStage = step.sceneKey !== 'co_viewer_request';
        const isRearCam = step.sceneKey === 'co_flip_cam';
        return (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col justify-between bg-[#0B0E14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>雙向視訊互動舞台（主播＋連麥嘉賓）</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {isRearCam ? '後鏡頭：商品特寫中' : '低延遲雙向音視訊'}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-3 flex-1 py-3 min-h-0">
              <div className="col-span-8 grid grid-cols-2 gap-2.5">
                <div
                  className={`rounded-xl border p-3 flex flex-col justify-between ${
                    isRearCam
                      ? 'border-amber-400 bg-amber-950/30'
                      : 'border-slate-700 bg-slate-900/90'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-amber-300">
                    主播畫面 · {isRearCam ? '後鏡頭實拍' : '前鏡頭自拍'}
                  </div>
                  <div className="text-center text-xs text-slate-200 py-3">
                    {isRearCam ? '正在近距離展示商品質感細節' : '主播面對面講解中'}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">不斷線熱切換鏡頭</div>
                </div>

                <div
                  className={`rounded-xl border p-3 flex flex-col justify-between ${
                    isOnStage
                      ? 'border-emerald-400/70 bg-emerald-950/25'
                      : 'border-dashed border-slate-700 bg-slate-900/40'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-emerald-300">
                    {isOnStage ? '嘉賓：林小姐（在麥中）' : '等待嘉賓上台位'}
                  </div>
                  <div className="text-center text-xs text-slate-200 py-3">
                    {isOnStage ? '雙向視訊即時對話中' : '觀眾點選「視訊連麥」即可舉手'}
                  </div>
                  <div className="text-[10px] font-mono text-emerald-300/80">
                    {isOnStage ? '通話延遲 < 180ms' : '免安裝 App'}
                  </div>
                </div>
              </div>

              <div className="col-span-4 rounded-xl border border-slate-800 bg-slate-900/80 p-3 flex flex-col justify-between">
                <div className="text-[11px] font-semibold text-slate-200">連麥麥序管理</div>
                <div className="space-y-2">
                  <div className="rounded-lg border border-slate-700 bg-slate-950 p-2 space-y-1.5">
                    <div className="text-[11px] font-bold text-white">林小姐（VIP 觀眾）</div>
                    {step.sceneKey === 'co_host_approve' ? (
                      <div className="py-1 px-2 rounded bg-emerald-500 text-slate-950 text-[11px] font-bold text-center">
                        同意上麥
                      </div>
                    ) : step.sceneKey === 'co_remove_guest' ? (
                      <div className="py-1 px-2 rounded bg-rose-500/25 border border-rose-400 text-rose-200 text-[11px] font-bold text-center">
                        請下台（切回觀眾）
                      </div>
                    ) : (
                      <div className="text-[10px] text-emerald-300">
                        {isOnStage ? '雙向視訊連線中' : '已舉手申請視訊上台'}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400">可設定「自動同意上麥」</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-800 text-[11px]">
              <span
                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                  step.sceneKey === 'co_viewer_request'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                申請視訊連麥
              </span>
              <span
                className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 ${
                  isRearCam
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>翻轉前後鏡頭</span>
              </span>
            </div>
          </div>
        );
      }

      /* ---------------- Lesson 4: QR Code & Mall Compliance ---------------- */
      case 'qr_share_card':
      case 'qr_cart_order':
      case 'qr_mall_3gates':
      case 'qr_hq_supervise':
        return (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col justify-between bg-[#0E0F12]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
                {step.sceneKey === 'qr_share_card' && <QrCode className="w-4 h-4 text-[#D4A553]" />}
                {step.sceneKey === 'qr_cart_order' && (
                  <ShoppingBag className="w-4 h-4 text-[#D4A553]" />
                )}
                {step.sceneKey === 'qr_mall_3gates' && (
                  <FileSignature className="w-4 h-4 text-[#D4A553]" />
                )}
                {step.sceneKey === 'qr_hq_supervise' && (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                )}
                <span>
                  {step.sceneKey === 'qr_share_card'
                    ? '專屬 QR Code 分享（免安裝掃碼入座）'
                    : step.sceneKey === 'qr_cart_order'
                    ? '直播間購物袋喊單與自動分潤記帳'
                    : step.sceneKey === 'qr_mall_3gates'
                    ? '雲端星光百貨專櫃｜三關合規認證'
                    : '總部督導台｜即時巡房與合規控管'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#D4A553]">光匣自主 vs 百貨督導</span>
            </div>

            {step.sceneKey === 'qr_share_card' && (
              <div className="grid grid-cols-12 gap-4 items-center flex-1 py-2">
                <div className="col-span-5 flex flex-col items-center justify-center rounded-xl bg-white p-3 text-slate-900">
                  <QrCode className="w-20 h-20 text-slate-900" />
                  <div className="text-[10px] font-mono font-bold mt-1">ROOM: LIVE-8492</div>
                </div>
                <div className="col-span-7 space-y-2.5 text-xs">
                  <div className="font-bold text-white">私域直達・免下載 App</div>
                  <div className="text-slate-300 leading-relaxed">
                    觀眾用手機相機或 LINE 掃碼即刻進入直播間。光匣獨立會員房號不顯示於百貨大廳，客戶資源完全歸您所有。
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[#D4A553]/20 border border-[#D4A553] text-[#F4D08A] font-semibold">
                    一鍵複製邀請連結 / 儲存桌面立牌圖檔
                  </div>
                </div>
              </div>
            )}

            {step.sceneKey === 'qr_cart_order' && (
              <div className="grid grid-cols-12 gap-3 flex-1 py-3 items-center">
                <div className="col-span-7 rounded-xl border border-[#D4A553]/50 bg-[#16181D] p-3.5 space-y-2">
                  <div className="text-xs font-bold text-white">主推：頂級手作禮盒組</div>
                  <div className="text-base font-mono font-bold text-[#D4A553] tabular-nums">
                    NT$ 1,680 / 組
                  </div>
                  <div className="text-[11px] text-emerald-300">
                    觀眾點選「+1 立即下單」→ 自動寫入業績看板
                  </div>
                </div>
                <div className="col-span-5 rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-1.5 text-[11px] font-mono tabular-nums">
                  <div className="text-slate-400">自動分潤拆分</div>
                  <div className="flex justify-between text-emerald-300">
                    <span>櫃長分潤</span>
                    <span>+NT$ 252</span>
                  </div>
                  <div className="flex justify-between text-sky-300">
                    <span>推薦獎金</span>
                    <span>+NT$ 84</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>平台管理</span>
                    <span>NT$ 134</span>
                  </div>
                </div>
              </div>
            )}

            {step.sceneKey === 'qr_mall_3gates' && (
              <div className="grid grid-cols-3 gap-3 flex-1 py-3 items-stretch">
                {[
                  { n: '第 1 關', t: '電子簽署合約', d: '遵守百貨真實實拍與退換貨規範', ok: true },
                  { n: '第 2 關', t: '教育培訓測驗', d: '完成教學影片與 80 分線上認證', ok: true },
                  { n: '第 3 關', t: '總部審核上架', d: '核發正式開播授權進入百貨樓層', ok: false },
                ].map((g) => (
                  <div
                    key={g.n}
                    className={`rounded-xl border p-3 flex flex-col justify-between ${
                      g.ok
                        ? 'border-emerald-500/50 bg-emerald-950/20'
                        : 'border-[#D4A553]/60 bg-[#D4A553]/10'
                    }`}
                  >
                    <div className="text-[11px] font-mono text-[#D4A553] font-bold">{g.n}</div>
                    <div className="text-xs font-bold text-white mt-1">{g.t}</div>
                    <div className="text-[10px] text-slate-300 mt-1 leading-relaxed">{g.d}</div>
                  </div>
                ))}
              </div>
            )}

            {step.sceneKey === 'qr_hq_supervise' && (
              <div className="rounded-xl border border-slate-800 bg-[#15181F] p-4 my-auto space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">1F 奢華珠寶專櫃 · 直播中</span>
                  <span className="font-mono text-emerald-300">合規分數 100 分</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold">
                  <div className="rounded-lg bg-slate-900 border border-slate-700 py-2 text-center text-sky-300">
                    靜默巡房檢視
                  </div>
                  <div className="rounded-lg bg-amber-950/40 border border-amber-500/50 py-2 text-center text-amber-300">
                    發送黃牌警告
                  </div>
                  <div className="rounded-lg bg-rose-950/40 border border-rose-500/50 py-2 text-center text-rose-300">
                    違規強制下播
                  </div>
                </div>
              </div>
            )}

            <div className="text-[11px] text-[#A59F93] flex justify-between border-t border-white/10 pt-2">
              <span>獨立私域與百貨公域雙軌並進</span>
              <span className="text-[#D4A553]">成交帳本即時稽核</span>
            </div>
          </div>
        );

      /* ---------------- Lesson 5: Executive Boardroom AI ---------------- */
      case 'br_create_room':
      case 'br_breakout':
      case 'br_transcript':
      case 'br_ai_erp':
      default:
        return (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col justify-between bg-[#090C14]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                {step.sceneKey === 'br_breakout' ? (
                  <Layers className="w-4 h-4 text-indigo-400" />
                ) : step.sceneKey === 'br_transcript' ? (
                  <Mic className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                )}
                <span>企業高管 AI 會議室 · Q4 董事會策略例會</span>
              </div>
              <span className="text-[11px] font-mono text-indigo-300">動態浮水印保護中</span>
            </div>

            {step.sceneKey === 'br_create_room' && (
              <div className="grid grid-cols-2 gap-3 my-auto">
                <div className="rounded-xl border border-indigo-500/50 bg-indigo-950/25 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-white">安全治理開關</div>
                  <div className="space-y-1.5 text-[11px] text-slate-200">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>防翻拍動態姓名浮水印</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>等候室審核＋會議室密碼</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>桌機 1080p 超清簡報預設</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-3.5 flex flex-col justify-between">
                  <div className="text-xs font-bold text-white">企業專屬授權容量</div>
                  <div className="text-sm font-mono font-bold text-indigo-300">
                    最多 60 位高管同時入座
                  </div>
                  <div className="py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold text-center">
                    立即開啟高管會議室
                  </div>
                </div>
              </div>
            )}

            {step.sceneKey === 'br_breakout' && (
              <div className="grid grid-cols-3 gap-2.5 my-auto">
                {[
                  { g: '行銷成長組', m: '8 位主管討論中', active: true },
                  { g: '財務審計組', m: '6 位主管討論中', active: true },
                  { g: '研發技術組', m: '10 位主管討論中', active: true },
                ].map((b) => (
                  <div
                    key={b.g}
                    className="rounded-xl border border-indigo-500/45 bg-indigo-950/25 p-3 space-y-1.5"
                  >
                    <div className="text-xs font-bold text-white">{b.g}</div>
                    <div className="text-[11px] text-indigo-200">{b.m}</div>
                    <div className="text-[10px] font-mono text-emerald-300">音視訊獨立隔離</div>
                  </div>
                ))}
                <div className="col-span-3 rounded-lg bg-indigo-600 text-white py-2 px-4 text-xs font-bold text-center">
                  主持人指令：發送全體廣播並「一鍵召回主會場」
                </div>
              </div>
            )}

            {step.sceneKey === 'br_transcript' && (
              <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3.5 my-auto space-y-2 text-xs">
                <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                  <span>即時中文語音辨識錄製中（zh-TW）</span>
                  <span className="font-mono">已記錄 42 則發言</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-slate-200">
                    <span className="text-indigo-300 font-semibold">[14:12 營運長]</span>{' '}
                    下週五前完成北中南門市新版 POS 導入與店員培訓。
                  </div>
                  <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-slate-200">
                    <span className="text-amber-300 font-semibold">[14:14 財務長]</span>{' '}
                    同意編列 120 萬季度行銷預算，請行銷部週三提交分配表。
                  </div>
                </div>
              </div>
            )}

            {step.sceneKey === 'br_ai_erp' && (
              <div className="grid grid-cols-12 gap-3 my-auto">
                <div className="col-span-7 rounded-xl border border-indigo-500/50 bg-indigo-950/30 p-3 space-y-1.5 text-[11px]">
                  <div className="font-bold text-indigo-200">Gemini AI 決議紀要（自動彙整）</div>
                  <div className="text-slate-200">• 核准 Q4 預算 120 萬並啟動全台門市導入</div>
                  <div className="text-slate-200">• 行動 1：營運部週五前完成 POS 上線</div>
                  <div className="text-slate-200">• 行動 2：行銷部週三前呈交預算分配表</div>
                </div>
                <div className="col-span-5 rounded-xl border border-emerald-500/60 bg-emerald-950/30 p-3 flex flex-col justify-between text-[11px]">
                  <div className="font-bold text-emerald-200">ERP 閉環寫入</div>
                  <div className="text-emerald-100/90">
                    已自動寫入 2 筆高管代辦事項至 ERP 系統
                  </div>
                  <div className="py-1.5 px-2 rounded bg-emerald-500 text-slate-950 font-bold text-center">
                    同步派發完成
                  </div>
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-400 flex justify-between border-t border-slate-800 pt-2">
              <span>會議紀錄自動永久歸檔於 AI 紀要檔案庫</span>
              <span className="text-indigo-300 font-mono">三引擎 SFU + ERP 閉環</span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-700/90 bg-[#090C14] select-none">
      {/* Main Animated Scene */}
      {renderScene()}

      {/* Guided Virtual Cursor & Target Pulse (compositor-only transform/opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-20 transition-transform duration-700 ease-out"
        style={{
          left: '0%',
          top: '0%',
          transform: `translate3d(${step.pointerX}%, ${step.pointerY}%, 0)`,
          width: '100%',
          height: '100%',
        }}
      >
        <div className="relative -translate-x-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center">
          <div
            className={`absolute inset-0 rounded-full border-2 border-amber-400/90 transition-opacity duration-300 ${
              isPlaying ? 'opacity-90 scale-110' : 'opacity-50 scale-100'
            }`}
          />
          <MousePointer2 className="w-5 h-5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] fill-amber-400 translate-x-2 translate-y-2" />
        </div>
      </div>

      {/* Measured Scrim Caption Bar */}
      {showCaptions && (
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 sm:px-6 pt-8 pb-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-medium mb-1">
            <span>
              {step.stepLabel} · {step.title}
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              {stepIndex + 1} / {totalSteps}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white font-medium leading-relaxed">
            {step.caption}
          </p>
        </div>
      )}

      {/* Smooth Bottom Step Progress Bar */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-800/90 z-30 overflow-hidden">
        <div
          className="h-full bg-amber-400 origin-left transition-transform duration-150"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, stepProgressPct / 100))})` }}
        />
      </div>
    </div>
  );
};
