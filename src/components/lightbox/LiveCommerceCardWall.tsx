/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  Maximize2,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Tag,
  VideoOff,
  X,
} from 'lucide-react';

export interface LiveCardStageParticipant {
  peerId: string;
  displayName: string;
  role: 'host' | 'cohost' | 'viewer';
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  cameraLabel?: string;
  featuredItemTitle?: string;
  featuredItemPrice?: number;
  featuredItemStock?: string;
  referralCode?: string;
  cardOrderCount?: number;
}

export interface LiveCardPinnedProduct {
  id: string;
  title: string;
  price: number;
  note: string;
  imageUrl?: string;
  orderCount: number;
}

export interface StageCardUpdatePayload {
  targetPeerId: string;
  cameraLabel: string;
  featuredItemTitle: string;
  featuredItemPrice: number;
  featuredItemStock: string;
  referralCode: string;
}

export interface StageCardOrderPayload {
  targetPeerId: string;
  quantity: number;
  specNote: string;
  buyerName: string;
  buyerContact?: string;
  itemTitle: string;
  unitPrice: number;
  referralCode?: string;
}

interface LiveCommerceCardWallProps {
  participants: LiveCardStageParticipant[];
  myPeerId: string;
  myRole: 'host' | 'cohost' | 'viewer';
  localStream: MediaStream | null;
  localMirrored: boolean;
  beautyVideoFilter?: string;
  remoteStreams: Record<string, MediaStream>;
  speakerMuted: boolean;
  pinnedProduct: LiveCardPinnedProduct | null;
  defaultBuyerName: string;
  mallBoothId?: string;
  mallOwnerCode?: string;
  onFocusCameraInStage: (peerId: string) => void;
  onUpdateStageCard: (payload: StageCardUpdatePayload) => void;
  onSubmitCardOrder: (payload: StageCardOrderPayload) => Promise<{ ok: boolean; message: string }>;
  onRevokeCohost?: (peerId: string) => void;
}

type CardFilterTab = 'all' | 'host' | 'cohost' | 'has_product';

const CAMERA_LABEL_PRESETS = [
  '主講舞台',
  '商品特寫鏡頭',
  '試穿實測機位',
  '團媽分銷連麥',
  '後台打包現場',
];

const StageCardVideoPreview: React.FC<{
  stream: MediaStream | null;
  muted: boolean;
  mirrored?: boolean;
  camOff: boolean;
  displayName: string;
  cameraLabel: string;
  videoFilter?: string;
  large?: boolean;
}> = ({ stream, muted, mirrored, camOff, displayName, cameraLabel, videoFilter, large }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState<boolean>(() =>
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled))
  );

  useEffect(() => {
    const checkTracks = () => {
      if (!stream) {
        setHasLiveVideo(false);
        return;
      }
      const tracks = stream.getVideoTracks();
      setHasLiveVideo(tracks.some((t) => t.readyState === 'live' && t.enabled));
    };
    checkTracks();
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    tracks.forEach((t) => {
      t.addEventListener('unmute', checkTracks);
      t.addEventListener('mute', checkTracks);
      t.addEventListener('ended', checkTracks);
    });
    stream.addEventListener('addtrack', checkTracks);
    stream.addEventListener('removetrack', checkTracks);
    const pollId = window.setInterval(checkTracks, 800);
    return () => {
      window.clearInterval(pollId);
      tracks.forEach((t) => {
        t.removeEventListener('unmute', checkTracks);
        t.removeEventListener('mute', checkTracks);
        t.removeEventListener('ended', checkTracks);
      });
      stream.removeEventListener('addtrack', checkTracks);
      stream.removeEventListener('removetrack', checkTracks);
    };
  }, [stream, camOff]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;
    el.muted = muted;

    if (!stream) {
      el.srcObject = null;
      return;
    }

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    const tryPlay = () => {
      if (cancelled) return;
      el.muted = muted;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (cancelled) return;
          if (!el.muted) {
            el.muted = true;
            el.play().catch(() => {});
          }
        });
      }
    };

    const onReady = () => {
      if (el.videoWidth > 0 && !camOff) {
        setHasLiveVideo(true);
      }
      tryPlay();
    };

    el.addEventListener('loadedmetadata', onReady);
    el.addEventListener('canplay', onReady);
    el.addEventListener('loadeddata', onReady);

    tryPlay();
    const rafId = window.requestAnimationFrame(tryPlay);
    const retryId = window.setTimeout(tryPlay, 180);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryId);
      el.removeEventListener('loadedmetadata', onReady);
      el.removeEventListener('canplay', onReady);
      el.removeEventListener('loadeddata', onReady);
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream, muted, camOff]);

  const showFallback = camOff || !hasLiveVideo;

  return (
    <div className="relative w-full aspect-video bg-black overflow-hidden select-none">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        style={videoFilter && videoFilter !== 'none' ? { filter: videoFilter } : undefined}
        className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${
          showFallback ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {showFallback && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#101218] px-4 text-center">
          <div
            className={`${
              large ? 'w-14 h-14 text-lg' : 'w-11 h-11 text-sm'
            } rounded-xl bg-[#1C2029] border border-white/10 text-[#E5A93B] font-bold flex items-center justify-center`}
          >
            {(displayName || '主').slice(0, 2)}
          </div>
          <div className="mt-2 text-xs font-semibold text-white truncate max-w-full">
            {displayName}
          </div>
          <div className="text-[11px] text-[#9CA3AF] inline-flex items-center gap-1 mt-0.5">
            <VideoOff className="w-3 h-3" />
            <span>{camOff ? '已關閉鏡頭' : cameraLabel || '等待畫面載入'}</span>
          </div>
        </div>
      )}
    </div>
  );
};

const HiddenCardAudioBridge: React.FC<{ stream: MediaStream; muted: boolean }> = ({
  stream,
  muted,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = muted;
    el.play().catch(() => {});
    return () => {
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream, muted]);
  return <audio ref={audioRef} autoPlay playsInline muted={muted} className="hidden" />;
};

export const LiveCommerceCardWall: React.FC<LiveCommerceCardWallProps> = ({
  participants,
  myPeerId,
  myRole,
  localStream,
  localMirrored,
  beautyVideoFilter,
  remoteStreams,
  speakerMuted,
  pinnedProduct,
  defaultBuyerName,
  mallBoothId,
  mallOwnerCode,
  onFocusCameraInStage,
  onUpdateStageCard,
  onSubmitCardOrder,
  onRevokeCohost,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<CardFilterTab>('all');
  const [focusedPeerId, setFocusedPeerId] = useState<string | null>(null);

  // Order drawer form state
  const [orderQty, setOrderQty] = useState(1);
  const [specNote, setSpecNote] = useState('');
  const [buyerName, setBuyerName] = useState(defaultBuyerName || '');
  const [buyerContact, setBuyerContact] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Broadcaster/Host card editor state
  const [editingCard, setEditingCard] = useState(false);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftStock, setDraftStock] = useState('');
  const [draftRefCode, setDraftRefCode] = useState('');

  const onStagePeers = useMemo(
    () =>
      participants
        .filter((p) => p.role === 'host' || p.role === 'cohost')
        .sort((a, b) => {
          if (a.role === 'host' && b.role !== 'host') return -1;
          if (a.role !== 'host' && b.role === 'host') return 1;
          return a.joinedAt.localeCompare(b.joinedAt);
        }),
    [participants]
  );

  const resolveCardItem = (p: LiveCardStageParticipant) => {
    const isHostPeer = p.role === 'host';
    const title =
      p.featuredItemTitle?.trim() ||
      (isHostPeer && pinnedProduct?.title ? pinnedProduct.title : '');
    const price =
      (p.featuredItemPrice || 0) > 0
        ? p.featuredItemPrice || 0
        : isHostPeer && pinnedProduct
        ? pinnedProduct.price
        : 0;
    const stock =
      p.featuredItemStock?.trim() ||
      (isHostPeer && pinnedProduct?.note ? pinnedProduct.note : '現貨搶購中');
    const orders = Math.max(
      p.cardOrderCount || 0,
      isHostPeer && pinnedProduct ? pinnedProduct.orderCount : 0
    );
    const label = p.cameraLabel?.trim() || (isHostPeer ? '主講舞台' : '連麥分銷／特寫機位');
    const refCode = p.referralCode?.trim() || (isHostPeer ? mallOwnerCode || '' : '');
    return { title, price, stock, orders, label, refCode };
  };

  const tabCounts = useMemo(() => {
    let hostCount = 0;
    let cohostCount = 0;
    let hasProduct = 0;
    let totalOrders = 0;
    for (const p of onStagePeers) {
      if (p.role === 'host') hostCount += 1;
      if (p.role === 'cohost') cohostCount += 1;
      const meta = resolveCardItem(p);
      if (meta.title) hasProduct += 1;
      totalOrders += meta.orders;
    }
    return {
      all: onStagePeers.length,
      host: hostCount,
      cohost: cohostCount,
      has_product: hasProduct,
      totalOrders,
    };
  }, [onStagePeers, pinnedProduct, mallOwnerCode]);

  const filteredPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return onStagePeers.filter((p) => {
      const meta = resolveCardItem(p);
      if (filterTab === 'host' && p.role !== 'host') return false;
      if (filterTab === 'cohost' && p.role !== 'cohost') return false;
      if (filterTab === 'has_product' && !meta.title) return false;
      if (q) {
        const hay = `${p.displayName} ${meta.label} ${meta.title} ${meta.stock} ${meta.refCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [onStagePeers, filterTab, searchQuery, pinnedProduct, mallOwnerCode]);

  // Keep remote audio alive even when a broadcaster is temporarily filtered out
  const hiddenRemoteAudio = useMemo(() => {
    const shown = new Set(filteredPeers.map((p) => p.peerId));
    return onStagePeers
      .filter((p) => p.peerId !== myPeerId && !shown.has(p.peerId) && remoteStreams[p.peerId])
      .map((p) => ({ peerId: p.peerId, stream: remoteStreams[p.peerId] }));
  }, [filteredPeers, onStagePeers, myPeerId, remoteStreams]);

  const focusedPeer = useMemo(
    () => onStagePeers.find((p) => p.peerId === focusedPeerId) || null,
    [onStagePeers, focusedPeerId]
  );

  const canEditFocused = Boolean(
    focusedPeer && (myRole === 'host' || (myRole === 'cohost' && focusedPeer.peerId === myPeerId))
  );

  useEffect(() => {
    if (!focusedPeer) {
      setEditingCard(false);
      setOrderFeedback(null);
      return;
    }
    const meta = resolveCardItem(focusedPeer);
    setOrderQty(1);
    setSpecNote('');
    setBuyerName(defaultBuyerName || '');
    setOrderFeedback(null);
    setEditingCard(false);
    setDraftLabel(meta.label);
    setDraftTitle(meta.title);
    setDraftPrice(meta.price > 0 ? String(meta.price) : '');
    setDraftStock(meta.stock);
    setDraftRefCode(meta.refCode);
  }, [focusedPeer?.peerId]);

  const handleSaveCardEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedPeer) return;
    onUpdateStageCard({
      targetPeerId: focusedPeer.peerId,
      cameraLabel: draftLabel.trim() || (focusedPeer.role === 'host' ? '主講舞台' : '連麥機位'),
      featuredItemTitle: draftTitle.trim(),
      featuredItemPrice: Math.max(0, Math.round(Number(draftPrice) || 0)),
      featuredItemStock: draftStock.trim() || '現貨搶購中',
      referralCode: draftRefCode.trim().toUpperCase(),
    });
    setEditingCard(false);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedPeer || submittingOrder) return;
    const meta = resolveCardItem(focusedPeer);
    const finalTitle = meta.title || `${focusedPeer.displayName} 直播嚴選商品`;
    setSubmittingOrder(true);
    setOrderFeedback(null);
    try {
      const res = await onSubmitCardOrder({
        targetPeerId: focusedPeer.peerId,
        quantity: orderQty,
        specNote: specNote.trim(),
        buyerName: buyerName.trim() || defaultBuyerName || '直播貴賓',
        buyerContact: buyerContact.trim() || undefined,
        itemTitle: finalTitle,
        unitPrice: meta.price,
        referralCode: meta.refCode || undefined,
      });
      setOrderFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setSpecNote('');
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {hiddenRemoteAudio.map(({ peerId, stream }) => (
        <HiddenCardAudioBridge key={peerId} stream={stream} muted={speakerMuted} />
      ))}

      {/* Top Multi-Angle / Co-Host Filter Toolbar */}
      <div className="rounded-xl border border-[#262B36] bg-[#15181F] p-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋機位、主播／團媽姓名、商品名稱或歸屬碼..."
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-xs text-white placeholder:text-[#6B7280]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#262B36] bg-[#0B0C0E] p-0.5 text-xs overflow-x-auto">
            {(
              [
                { id: 'all', label: '全部機位', count: tabCounts.all },
                { id: 'host', label: '主講舞台', count: tabCounts.host },
                { id: 'cohost', label: '特寫／連麥', count: tabCounts.cohost },
                { id: 'has_product', label: '已掛商品', count: tabCounts.has_product },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`h-8 px-2.5 rounded-md font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#E5A93B] text-[#0B0C0E]'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-85">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono tabular-nums text-[#E5A93B] whitespace-nowrap">
            本場櫥窗搶購 {tabCounts.totalOrders} 份
          </span>
        </div>
      </div>

      {/* Multi-Angle / Co-Host Live Product Cards */}
      {filteredPeers.length === 0 ? (
        <div className="flex-1 rounded-xl border border-[#262B36] bg-[#15181F] p-8 flex flex-col items-center justify-center text-center">
          <Camera className="w-8 h-8 text-[#E5A93B] mb-2.5" />
          <div className="text-sm font-bold text-white">目前查無符合條件的開播機位或連麥卡片</div>
          <p className="text-xs text-[#9CA3AF] mt-1">
            邀請特寫手機機位或團媽連麥上台後，每個鏡頭都會自動變成一張可點選下單的直播商品卡。
          </p>
          {(searchQuery || filterTab !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilterTab('all');
              }}
              className="mt-3 h-8 px-3 rounded-lg bg-[#E5A93B] text-[#0B0C0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重設篩選</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 flex-1 content-start overflow-y-auto pr-0.5">
          {filteredPeers.map((p) => {
            const isLocal = p.peerId === myPeerId;
            const stream = isLocal ? localStream : remoteStreams[p.peerId] || null;
            const meta = resolveCardItem(p);

            return (
              <article
                key={p.peerId}
                className={`rounded-xl border bg-[#15181F] overflow-hidden flex flex-col transition-colors ${
                  p.role === 'host'
                    ? 'border-[#E5A93B]/60'
                    : 'border-[#262B36] hover:border-[#E5A93B]/50'
                }`}
              >
                {/* Live 16:9 Video Top */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocusedPeerId(p.peerId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setFocusedPeerId(p.peerId);
                    }
                  }}
                  className="relative cursor-pointer group"
                >
                  <StageCardVideoPreview
                    stream={stream}
                    muted={isLocal || speakerMuted}
                    mirrored={isLocal && localMirrored}
                    camOff={p.camOff}
                    displayName={p.displayName}
                    cameraLabel={meta.label}
                    videoFilter={isLocal ? beautyVideoFilter : undefined}
                  />

                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 border border-[#E5A93B]/60 text-[11px] font-bold text-[#E5A93B]">
                    {meta.label}
                  </div>

                  <div
                    className={`absolute top-2 right-2 w-7 h-7 rounded-md flex items-center justify-center border ${
                      p.micMuted
                        ? 'bg-rose-950/85 border-rose-500/60 text-rose-300'
                        : 'bg-black/75 border-white/15 text-emerald-400'
                    }`}
                  >
                    {p.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-3 pt-5 pb-2 flex items-center justify-between text-[11px]">
                    <span className="text-white font-semibold truncate">
                      {p.displayName}
                      {isLocal ? '（本機）' : ''}
                    </span>
                    <span className="text-[#E5A93B] font-semibold opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-2">
                      點卡下單／設定
                    </span>
                  </div>
                </div>

                {/* Product-Card Metadata Body */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                      <span className="truncate">{meta.stock}</span>
                      <span className="font-mono tabular-nums text-emerald-400 font-semibold shrink-0">
                        已搶購 {meta.orders} 份
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setFocusedPeerId(p.peerId)}
                      className="text-left text-sm font-bold text-white hover:text-[#E5A93B] transition-colors line-clamp-2 leading-snug cursor-pointer"
                    >
                      {meta.title || '尚未掛載本機位商品（點選即可設定）'}
                    </button>

                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <span className="font-mono tabular-nums text-base font-extrabold text-[#E5A93B]">
                        {meta.price > 0 ? `NT$ ${meta.price.toLocaleString()}` : '現場報價'}
                      </span>
                      {meta.refCode && (
                        <span className="text-[11px] font-mono text-[#9CA3AF]">
                          歸屬碼 {meta.refCode}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[#262B36]">
                    <button
                      type="button"
                      onClick={() => onFocusCameraInStage(p.peerId)}
                      className="h-8 px-2.5 rounded-lg bg-[#0B0C0E] hover:bg-white/10 border border-[#262B36] text-[#E5E7EB] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-[#E5A93B]" />
                      <span>切大畫面</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFocusedPeerId(p.peerId)}
                      className="h-8 px-2.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {myRole === 'host' || (myRole === 'cohost' && isLocal)
                          ? '商品／下單'
                          : '立即搶購'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-Over Camera Focus, Quick Order & Broadcaster Card Editor Drawer */}
      {focusedPeer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[2px]"
          onClick={() => setFocusedPeerId(null)}
        >
          <div
            className="w-full max-w-lg h-full bg-[#12141A] border-l border-[#262B36] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const meta = resolveCardItem(focusedPeer);
              const isLocal = focusedPeer.peerId === myPeerId;
              const subtotal = meta.price * orderQty;

              return (
                <>
                  <div className="px-5 py-3.5 border-b border-[#262B36] bg-[#15181F] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#E5A93B]">{meta.label}</div>
                      <h3 className="text-base font-bold text-white truncate">
                        {focusedPeer.displayName}
                        {meta.refCode ? ` · 歸屬碼 ${meta.refCode}` : ''}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFocusedPeerId(null)}
                      aria-label="關閉抽屜"
                      className="w-8 h-8 rounded-lg border border-[#262B36] bg-[#0B0C0E] hover:bg-white/10 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    {/* Focused 16:9 Video Preview (muted here to prevent double audio with card grid) */}
                    <div className="rounded-xl overflow-hidden border border-[#262B36] bg-black">
                      <StageCardVideoPreview
                        stream={isLocal ? localStream : remoteStreams[focusedPeer.peerId] || null}
                        muted={true}
                        mirrored={isLocal && localMirrored}
                        camOff={focusedPeer.camOff}
                        displayName={focusedPeer.displayName}
                        cameraLabel={meta.label}
                        videoFilter={isLocal ? beautyVideoFilter : undefined}
                        large
                      />
                      <div className="px-3.5 py-2.5 bg-[#15181F] border-t border-[#262B36] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[#9CA3AF] font-mono tabular-nums">
                          本機位累計搶購 <strong className="text-emerald-400">{meta.orders}</strong> 份
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onFocusCameraInStage(focusedPeer.peerId);
                              setFocusedPeerId(null);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-[#0B0C0E] hover:bg-white/10 border border-[#262B36] text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5 text-[#E5A93B]" />
                            <span>切至全螢幕大舞台</span>
                          </button>
                          {myRole === 'host' &&
                            focusedPeer.role === 'cohost' &&
                            onRevokeCohost && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRevokeCohost(focusedPeer.peerId);
                                  setFocusedPeerId(null);
                                }}
                                className="h-8 px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/60 text-xs font-bold text-rose-200 cursor-pointer"
                              >
                                請下麥
                              </button>
                            )}
                        </div>
                      </div>
                    </div>

                    {/* Broadcaster / Host Live Card Metadata Editor */}
                    {canEditFocused && (
                      <div className="rounded-xl border border-[#262B36] bg-[#15181F] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-[#E5A93B]" />
                            <span>設定本機位／團媽商品卡資訊</span>
                          </div>
                          {!editingCard && (
                            <button
                              type="button"
                              onClick={() => setEditingCard(true)}
                              className="text-xs text-[#E5A93B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>編輯卡片</span>
                            </button>
                          )}
                        </div>

                        {editingCard ? (
                          <form onSubmit={handleSaveCardEdit} className="space-y-2.5 text-xs">
                            <div className="flex flex-wrap gap-1.5">
                              {CAMERA_LABEL_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setDraftLabel(preset)}
                                  className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                                    draftLabel === preset
                                      ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B] font-bold'
                                      : 'bg-[#0B0C0E] text-[#D1D5DB] border-[#262B36] hover:border-[#E5A93B]/60'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[#9CA3AF] mb-1">機位／攤位名稱</label>
                                <input
                                  type="text"
                                  maxLength={24}
                                  value={draftLabel}
                                  onChange={(e) => setDraftLabel(e.target.value)}
                                  className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[#9CA3AF] mb-1">
                                  團媽／分銷歸屬碼
                                </label>
                                <input
                                  type="text"
                                  maxLength={24}
                                  value={draftRefCode}
                                  onChange={(e) => setDraftRefCode(e.target.value.toUpperCase())}
                                  placeholder="例：KOL-08"
                                  className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-[#E5A93B] font-mono uppercase"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[#9CA3AF] mb-1">本機位主推商品名稱</label>
                              <input
                                type="text"
                                maxLength={60}
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                placeholder="例：阿里山手採高冷烏龍茶（買二送一組）"
                                className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[#9CA3AF] mb-1">直播特惠價 (NT$)</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={1000000}
                                  value={draftPrice}
                                  onChange={(e) => setDraftPrice(e.target.value)}
                                  placeholder="1280"
                                  className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white font-mono tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-[#9CA3AF] mb-1">庫存／規格提示</label>
                                <input
                                  type="text"
                                  maxLength={32}
                                  value={draftStock}
                                  onChange={(e) => setDraftStock(e.target.value)}
                                  placeholder="例：現貨 25 組"
                                  className="w-full h-9 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="submit"
                                className="flex-1 h-9 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                                <span>即時同步至全場觀眾卡片</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCard(false)}
                                className="h-9 px-3 rounded-lg border border-[#262B36] bg-[#0B0C0E] text-[#D1D5DB] cursor-pointer"
                              >
                                取消
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="text-xs text-[#9CA3AF] leading-relaxed">
                            可自訂本鏡頭的機位名稱（如「商品特寫鏡頭」或「團媽分銷連麥」）、獨立商品與業績歸屬碼，觀眾點擊此卡下單將自動計入本機位業績。
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick Order Form */}
                    <div className="rounded-xl border border-[#262B36] bg-[#15181F] p-4 space-y-3.5">
                      <div>
                        <div className="text-xs text-[#9CA3AF]">本機位帶貨商品</div>
                        <div className="text-base font-bold text-white mt-0.5">
                          {meta.title || `${focusedPeer.displayName} 直播嚴選商品`}
                        </div>
                        <div className="flex items-baseline justify-between gap-2 mt-1.5">
                          <span className="font-mono tabular-nums text-xl font-extrabold text-[#E5A93B]">
                            {meta.price > 0 ? `NT$ ${meta.price.toLocaleString()}` : '直播即時喊單'}
                          </span>
                          <span className="text-xs text-[#9CA3AF]">{meta.stock}</span>
                        </div>
                      </div>

                      <form onSubmit={handlePlaceOrder} className="space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0C0E] border border-[#262B36]">
                          <div className="flex items-center gap-2">
                            <span className="text-[#9CA3AF]">搶購數量</span>
                            <div className="inline-flex items-center rounded-lg border border-[#262B36] bg-[#15181F]">
                              <button
                                type="button"
                                onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                                className="w-8 h-8 flex items-center justify-center text-white cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono tabular-nums font-bold text-white">
                                {orderQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => setOrderQty((q) => Math.min(99, q + 1))}
                                className="w-8 h-8 flex items-center justify-center text-white cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {meta.price > 0 && (
                            <div className="text-right font-mono tabular-nums">
                              <div className="text-[10px] text-[#9CA3AF]">小計</div>
                              <div className="text-base font-extrabold text-[#E5A93B]">
                                NT$ {subtotal.toLocaleString()}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[#9CA3AF] mb-1">訂購人稱呼</label>
                            <input
                              type="text"
                              value={buyerName}
                              onChange={(e) => setBuyerName(e.target.value)}
                              placeholder="您的稱呼"
                              className="w-full h-9 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[#9CA3AF] mb-1">
                              規格／顏色備註（選填）
                            </label>
                            <input
                              type="text"
                              maxLength={80}
                              value={specNote}
                              onChange={(e) => setSpecNote(e.target.value)}
                              placeholder="例：原味 2 盒、大瓶裝"
                              className="w-full h-9 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                            />
                          </div>
                        </div>

                        {mallBoothId && (
                          <div>
                            <label className="block text-[#9CA3AF] mb-1">
                              手機或 LINE ID（填寫即同步寫入星光專櫃 ERP 正式訂單）
                            </label>
                            <input
                              type="text"
                              value={buyerContact}
                              onChange={(e) => setBuyerContact(e.target.value)}
                              placeholder="選填：留手機或 LINE 立即產生正式專櫃分潤單"
                              className="w-full h-9 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-white"
                            />
                          </div>
                        )}

                        {orderFeedback && (
                          <div
                            className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                              orderFeedback.ok
                                ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                                : 'bg-rose-950/50 border-rose-500/60 text-rose-200'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{orderFeedback.text}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submittingOrder}
                          className="w-full h-11 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-50 text-[#0B0C0E] text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>
                            {submittingOrder
                              ? '正在送出搶購訂單...'
                              : meta.price > 0
                              ? `點卡極速搶購 +${orderQty}（NT$ ${subtotal.toLocaleString()}）`
                              : `點卡極速喊單 +${orderQty}`}
                          </span>
                        </button>
                      </form>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
