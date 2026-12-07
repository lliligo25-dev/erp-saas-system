/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Radio,
  ShoppingBag,
  Tv,
  Video,
  X,
} from 'lucide-react';

export interface YouTubeTheaterBooth {
  boothId: string;
  roomId: string;
  floorId: string;
  name: string;
  hostName: string;
  businessHours: string;
  isLive: boolean;
  totalOrders: number;
  totalSalesNtd: number;
  signatureItem: {
    title: string;
    priceNtd: number;
    unitLabel: string;
    note: string;
  };
  youtubeLive: {
    videoId: string;
    streamTitle: string;
    channelLabel: string;
    enabled: boolean;
  } | null;
}

export interface OrderReceiptInfo {
  orderId: string;
  boothName: string;
  itemTitle: string;
  quantity: number;
  amountNtd: number;
  hostCommissionNtd: number;
  referrerBonusNtd: number;
  platformFeeNtd: number;
}

interface MallYouTubeTheaterModalProps {
  booth: YouTubeTheaterBooth;
  defaultDisplayName?: string;
  defaultReferrerCode?: string;
  hostCommissionRatePct: number;
  referrerBonusRatePct: number;
  onClose: () => void;
  onSwitchToWebRtc: () => void;
  onOrderRecorded: (payload: {
    order: OrderReceiptInfo;
    booths?: unknown[];
    analytics?: unknown;
  }) => void;
}

const SAFE_YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export const MallYouTubeTheaterModal: React.FC<MallYouTubeTheaterModalProps> = ({
  booth,
  defaultDisplayName = '',
  defaultReferrerCode = '',
  hostCommissionRatePct,
  referrerBonusRatePct,
  onClose,
  onSwitchToWebRtc,
  onOrderRecorded,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState(defaultDisplayName);
  const [contactInfo, setContactInfo] = useState('');
  const [referrerCode, setReferrerCode] = useState(defaultReferrerCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceiptInfo | null>(null);

  const safeVideoId = useMemo(() => {
    const raw = booth.youtubeLive?.videoId || '';
    return SAFE_YT_ID_REGEX.test(raw) ? raw : null;
  }, [booth.youtubeLive?.videoId]);

  const embedSrc = safeVideoId
    ? `https://www.youtube-nocookie.com/embed/${safeVideoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    : '';

  const totalAmountNtd = booth.signatureItem.priceNtd * quantity;
  const estHostCommission = Math.round((totalAmountNtd * hostCommissionRatePct) / 100);
  const estReferrerBonus = referrerCode.trim()
    ? Math.round((totalAmountNtd * referrerBonusRatePct) / 100)
    : 0;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/mall/booths/${encodeURIComponent(booth.boothId)}/orders`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'youtube_live',
            itemTitle: booth.signatureItem.title,
            unitPriceNtd: booth.signatureItem.priceNtd,
            quantity,
            customerName: customerName.trim(),
            contactInfo: contactInfo.trim(),
            referrerCode: referrerCode.trim().toUpperCase(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setError(data?.error || '下單失敗，請檢查欄位');
        return;
      }
      const orderReceipt: OrderReceiptInfo = {
        orderId: data.order.orderId,
        boothName: data.order.boothName,
        itemTitle: data.order.itemTitle,
        quantity: data.order.quantity,
        amountNtd: data.order.amountNtd,
        hostCommissionNtd: data.order.hostCommissionNtd,
        referrerBonusNtd: data.order.referrerBonusNtd,
        platformFeeNtd: data.order.platformFeeNtd,
      };
      setReceipt(orderReceipt);
      setContactInfo('');
      onOrderRecorded({
        order: orderReceipt,
        booths: Array.isArray(data.booths) ? data.booths : undefined,
        analytics: data.analytics,
      });
    } catch {
      setError('網路連線異常，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${booth.name} YouTube 專櫃直播劇院`}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-6xl rounded-2xl bg-[#16181D] border border-white/15 shadow-2xl overflow-hidden my-auto max-h-[94dvh] flex flex-col">
        {/* Theater Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#121419]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A59F93]">
              <span className="inline-flex items-center gap-1.5 text-rose-400 font-bold">
                <Tv className="w-3.5 h-3.5" />
                <span>YouTube 公開直播</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#D4A553] font-bold">
                {booth.floorId} · {booth.boothId}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{booth.youtubeLive?.channelLabel || booth.hostName}</span>
            </div>
            <h2 className="font-serif text-base sm:text-xl font-bold text-[#F4F1EA] truncate mt-0.5">
              {booth.youtubeLive?.streamTitle || `${booth.name} 公開直播劇院`}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToWebRtc}
              className="h-9 px-3.5 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {booth.isLive ? <Radio className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
              <span>{booth.isLive ? '切進 1 對 1 視訊看貨' : '開啟 1 對 1 視訊間'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉 YouTube 直播劇院"
              className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 text-[#F4F1EA] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Theater Body: 7-col Video Stage + 5-col Live Order & Commission Panel */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 cols: Safe YouTube-nocookie 16:9 Live Embed */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10 shadow-xl">
              {embedSrc ? (
                <iframe
                  src={embedSrc}
                  title={booth.youtubeLive?.streamTitle || booth.name}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-[#A59F93] p-6 text-center">
                  <Tv className="w-8 h-8 text-[#D4A553]" />
                  <span>此專櫃尚未設定有效的 YouTube 影片代碼</span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#0E0F12] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F4F1EA]">
                  無上限公域引流 ＋ 0.2 秒私域 1 對 1 視訊成交
                </div>
                <p className="text-xs text-[#A59F93] leading-relaxed">
                  透過 YouTube 免費承載千人以上觀看；若想看商品近拍細節，點右上「切進 1 對 1 視訊看貨」立即與櫃長面對面對話。
                </p>
              </div>
              <div className="flex items-center gap-5 shrink-0 text-right">
                <div>
                  <div className="text-[11px] text-[#8E887C]">本櫃累計訂單</div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#F4F1EA]">
                    {booth.totalOrders} 筆
                  </div>
                </div>
                <div className="pl-5 border-l border-white/10">
                  <div className="text-[11px] text-[#8E887C]">本櫃累計業績</div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#D4A553]">
                    NT$ {booth.totalSalesNtd.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Live Order Checkout & Automatic Commission Attribution */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="rounded-xl bg-[#0E0F12] border border-white/10 p-4 sm:p-5 space-y-4 flex-1">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="text-sm font-bold text-[#F4F1EA] inline-flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#D4A553]" />
                  <span>直播專櫃即時下單</span>
                </div>
                <span className="text-[11px] text-[#A59F93]">自動歸戶業績與分潤</span>
              </div>

              {/* Signature Product Info */}
              <div className="space-y-1.5">
                <div className="text-xs text-[#A59F93]">{booth.name}</div>
                <div className="text-base font-semibold text-[#F4F1EA] leading-snug">
                  {booth.signatureItem.title}
                </div>
                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <span className="font-mono tabular-nums text-lg font-bold text-[#D4A553]">
                    NT$ {booth.signatureItem.priceNtd.toLocaleString()}
                    <span className="text-xs font-normal text-[#A59F93] ml-1">
                      / {booth.signatureItem.unitLabel}
                    </span>
                  </span>
                  <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#16181D]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="減少數量"
                      className="w-8 h-8 flex items-center justify-center text-[#E5E0D5] hover:bg-white/10 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center font-mono tabular-nums text-sm font-bold text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      aria-label="增加數量"
                      className="w-8 h-8 flex items-center justify-center text-[#E5E0D5] hover:bg-white/10 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#8E887C] leading-relaxed">
                  {booth.signatureItem.note}
                </p>
              </div>

              {receipt ? (
                <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>下單成功 · 單號 {receipt.orderId}</span>
                  </div>
                  <div className="text-xs text-emerald-100/90 space-y-1 font-mono tabular-nums">
                    <div>
                      商品：{receipt.itemTitle} × {receipt.quantity}
                    </div>
                    <div>成交總額：NT$ {receipt.amountNtd.toLocaleString()}</div>
                    <div>
                      已計入櫃長分潤：NT$ {receipt.hostCommissionNtd.toLocaleString()}
                      {receipt.referrerBonusNtd > 0
                        ? ` · 推薦獎金：NT$ ${receipt.referrerBonusNtd.toLocaleString()}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    繼續加購下一筆
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitOrder} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#A59F93]">訂購人姓名（必填）</span>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="您的姓名或稱呼"
                        className="w-full h-10 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#A59F93]">手機或 LINE ID（必填）</span>
                      <input
                        type="text"
                        required
                        value={contactInfo}
                        onChange={(e) => setContactInfo(e.target.value)}
                        placeholder="核單通知與出貨聯繫"
                        className="w-full h-10 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#A59F93]">
                      推薦人會員編號（選填，填寫即自動計算 {referrerBonusRatePct}% 推薦獎金）
                    </span>
                    <input
                      type="text"
                      value={referrerCode}
                      onChange={(e) => setReferrerCode(e.target.value.toUpperCase())}
                      placeholder="例如 A-00008"
                      className="w-full h-10 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono text-white"
                    />
                  </label>

                  {/* Transparent Live Split Preview */}
                  <div className="rounded-lg bg-[#16181D] border border-white/10 px-3.5 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#A59F93]">本次應付總額</span>
                      <span className="font-mono tabular-nums text-base font-extrabold text-[#D4A553]">
                        NT$ {totalAmountNtd.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#8E887C] font-mono tabular-nums">
                      <span>預估計入櫃長分潤 ({hostCommissionRatePct}%)</span>
                      <span>NT$ {estHostCommission.toLocaleString()}</span>
                    </div>
                    {estReferrerBonus > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-emerald-400/90 font-mono tabular-nums">
                        <span>預估推薦人獎金 ({referrerBonusRatePct}%)</span>
                        <span>NT$ {estReferrerBonus.toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {error && <div className="text-xs text-rose-400 font-medium">{error}</div>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-[#D4A553] hover:bg-[#C39341] disabled:opacity-50 text-[#0E0F12] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {submitting
                        ? '正在計入業績並建立訂單...'
                        : `立即下單 NT$ ${totalAmountNtd.toLocaleString()}`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
