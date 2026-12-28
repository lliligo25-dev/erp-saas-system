import React, { useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Film,
  Headphones,
  Palette,
  PhoneCall,
  QrCode,
  SlidersHorizontal,
  Type,
  Users,
  Video,
} from 'lucide-react';

export interface SeniorRoomPreviewInfo {
  checked: boolean;
  loading: boolean;
  exists: boolean;
  roomId?: string;
  title?: string;
  hostName?: string;
  participantCount?: number;
  maxParticipants?: number;
}

export interface SeniorSimpleBoardroomLobbyProps {
  systemTitle: string;
  displayName: string;
  onChangeDisplayName: (next: string) => void;
  joinRoomCode: string;
  onChangeJoinRoomCode: (next: string) => void;
  roomPreview: SeniorRoomPreviewInfo | null;
  hasInviteLink: boolean;
  connecting: boolean;
  errorBanner: string | null;
  onClearError: () => void;
  onStartVideoCall: () => void;
  onJoinVideoCall: (code: string, opts?: { skipMedia?: boolean }) => void;
  onOpenQrInvite: () => void;
  onCopyLineInvite: () => void;
  copiedLineInvite: boolean;
  themeLabel?: string;
  themeCanvasHex?: string;
  themeCardHex?: string;
  largeText: boolean;
  onOpenThemeDrawer: () => void;
  onToggleLargeText: () => void;
  onSwitchToProMode: () => void;
  recordingCount?: number;
  onOpenReplayCenter?: () => void;
  onOpenPersonalBundle?: () => void;
}

export const SeniorSimpleBoardroomLobby: React.FC<SeniorSimpleBoardroomLobbyProps> = ({
  systemTitle,
  displayName,
  onChangeDisplayName,
  joinRoomCode,
  onChangeJoinRoomCode,
  roomPreview,
  hasInviteLink,
  connecting,
  errorBanner,
  onClearError,
  onStartVideoCall,
  onJoinVideoCall,
  onOpenQrInvite,
  onCopyLineInvite,
  copiedLineInvite,
  themeLabel,
  themeCanvasHex,
  themeCardHex,
  largeText,
  onOpenThemeDrawer,
  onToggleLargeText,
  onSwitchToProMode,
  recordingCount = 0,
  onOpenReplayCenter,
  onOpenPersonalBundle,
}) => {
  const [showCreateAnyway, setShowCreateAnyway] = useState(false);

  const cleanedCode = joinRoomCode.trim().toUpperCase();
  const maxSeats = Math.min(12, roomPreview?.maxParticipants ?? 12);
  const currentSeats = roomPreview?.participantCount ?? 0;
  const previewIsFull =
    Boolean(roomPreview?.checked && roomPreview.exists) && currentSeats >= maxSeats;

  const isInviteLanding = hasInviteLink && !showCreateAnyway;

  return (
    <div className="flex-1 w-full max-w-2xl mx-auto overflow-x-clip px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Top Accessibility & Mode Switch Bar (Large legible buttons, zero horizontal overflow) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
              {systemTitle || '親友高管視訊室'}
            </h1>
            <p className="text-sm text-slate-300 mt-0.5">
              長輩極簡大字版 · 最多 12 人同時清晰視訊
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToProMode}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <span>專業完整版</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenThemeDrawer}
            className="min-h-[48px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer min-w-0"
          >
            {themeCanvasHex && themeCardHex ? (
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border border-slate-400 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${themeCanvasHex} 50%, ${themeCardHex} 50%)`,
                }}
              />
            ) : (
              <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="truncate">配色：{themeLabel || '換顏色'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            className={`min-h-[48px] px-3 rounded-xl border text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              largeText
                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-100'
            }`}
          >
            <Type className="w-5 h-5 shrink-0" />
            <span>大字模式：{largeText ? '開' : '關'}</span>
          </button>
        </div>

        {(onOpenReplayCenter || onOpenPersonalBundle) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {onOpenReplayCenter && (
              <button
                type="button"
                onClick={onOpenReplayCenter}
                className="w-full min-h-[50px] px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/60 text-emerald-100 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Film className="w-5 h-5 text-emerald-300 shrink-0" />
                <span>
                  免費錄影回放專區{recordingCount > 0 ? `（${recordingCount} 部）` : ''}
                </span>
              </button>
            )}
            {onOpenPersonalBundle && (
              <button
                type="button"
                onClick={onOpenPersonalBundle}
                className="w-full min-h-[50px] px-4 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow"
              >
                <CreditCard className="w-5 h-5 shrink-0" />
                <span>購買個人月租合購（會議＋直播）</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Clear Error Alert */}
      {errorBanner && (
        <div className="rounded-2xl border-2 border-rose-500/80 bg-rose-950/70 p-4 text-base text-rose-100 font-bold flex items-start justify-between gap-3">
          <span className="leading-relaxed break-words">{errorBanner}</span>
          <button
            type="button"
            onClick={onClearError}
            className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-sm font-extrabold shrink-0 cursor-pointer"
          >
            知道了
          </button>
        </div>
      )}

      {/* Single Name Field (No confusing title / department / agenda forms for seniors) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-2.5">
        <label
          htmlFor="senior-display-name"
          className="block text-base sm:text-lg font-extrabold text-white"
        >
          1. 您的稱呼（大家在畫面上看到的名字）
        </label>
        <input
          id="senior-display-name"
          type="text"
          value={displayName}
          onChange={(e) => onChangeDisplayName(e.target.value)}
          placeholder="例如：林爸爸、王媽媽、陳大哥"
          className="w-full h-14 px-4 rounded-xl bg-white border-2 border-slate-400 focus:border-emerald-500 focus:outline-none text-lg sm:text-xl font-bold text-black placeholder:text-slate-500"
        />
      </div>

      {/* INVITE LANDING FLOW: Ultra-focused 1-tap join when arriving via LINE link or QR */}
      {isInviteLanding ? (
        <div className="rounded-2xl border-2 border-emerald-500/75 bg-slate-900 p-5 sm:p-6 space-y-5 shadow-xl">
          <div className="space-y-2">
            <div className="text-xl sm:text-2xl font-extrabold text-white leading-snug">
              有人邀請您視訊見面
            </div>
            <div className="text-base text-emerald-300 font-bold font-mono tabular-nums">
              房間號碼：{cleanedCode || '請輸入房號'}
            </div>
            {roomPreview?.checked && roomPreview.exists && (
              <div className="text-base text-slate-200 leading-relaxed">
                {roomPreview.title || '視訊通話房間'} · 目前 {currentSeats} / {maxSeats} 人在裡面
              </div>
            )}
            {roomPreview?.checked && !roomPreview.exists && cleanedCode && (
              <div className="text-base text-amber-300 font-bold">
                目前找不到這個房間，請確認發起人已經先按「開始視訊」喔。
              </div>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={connecting || !cleanedCode || previewIsFull}
              onClick={() => onJoinVideoCall(cleanedCode)}
              className="w-full min-h-[68px] px-5 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xl sm:text-2xl font-extrabold inline-flex items-center justify-center gap-3 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
            >
              <Video className="w-7 h-7 shrink-0" />
              <span>
                {previewIsFull
                  ? '房間已滿 12 人（無法進入）'
                  : connecting
                  ? '正在連線進入...'
                  : '按這裡立即視訊見面'}
              </span>
            </button>

            <button
              type="button"
              disabled={connecting || !cleanedCode || previewIsFull}
              onClick={() => onJoinVideoCall(cleanedCode, { skipMedia: true })}
              className="w-full min-h-[56px] px-5 py-3 rounded-2xl bg-slate-950 hover:bg-slate-800 disabled:opacity-50 border-2 border-slate-700 text-slate-100 text-lg font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Headphones className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>只聽聲音、不開鏡頭加入</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 text-center">
            <button
              type="button"
              onClick={() => setShowCreateAnyway(true)}
              className="min-h-[44px] px-4 text-base font-bold text-slate-300 hover:text-white underline cursor-pointer"
            >
              我想自己開一個新的視訊房間
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* PRIMARY ACTION CARD: Start a New Video Call (Single Dominant Visual Anchor) */}
          <div className="rounded-2xl border-2 border-emerald-500/70 bg-slate-900 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                2. 開一個新視訊房間
              </h2>
              <p className="text-base text-slate-300 leading-relaxed">
                按下方大綠鍵就能馬上開始，再按「掃碼」或「LINE」邀親友進來（最多 12 人）。
              </p>
            </div>

            <button
              type="button"
              disabled={connecting}
              onClick={onStartVideoCall}
              className="w-full min-h-[70px] px-6 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xl sm:text-2xl font-extrabold inline-flex items-center justify-center gap-3 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
            >
              <PhoneCall className="w-7 h-7 shrink-0" />
              <span>{connecting ? '正在開啟視訊室...' : '一鍵開始視訊通話'}</span>
            </button>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenQrInvite}
                className="min-h-[54px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>顯示掃碼</span>
              </button>

              <button
                type="button"
                onClick={onCopyLineInvite}
                className="min-h-[54px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedLineInvite ? (
                  <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-5 h-5 text-sky-400 shrink-0" />
                )}
                <span>{copiedLineInvite ? '已複製邀請' : '傳給 LINE'}</span>
              </button>
            </div>
          </div>

          {/* SECONDARY ACTION CARD: Join by Room Number */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                3. 收到房間號碼？從這裡加入
              </h2>
              <p className="text-base text-slate-300">
                輸入家人或朋友給您的 6 碼房間號碼，按按鈕即可進入。
              </p>
            </div>

            <input
              type="text"
              value={joinRoomCode}
              onChange={(e) => onChangeJoinRoomCode(e.target.value)}
              placeholder="輸入房間號碼（例：EXEC-123456）"
              aria-label="輸入房間號碼"
              className="w-full h-14 px-4 rounded-xl bg-white border-2 border-slate-400 focus:border-indigo-500 focus:outline-none text-lg sm:text-xl font-mono font-extrabold tracking-wider text-black uppercase placeholder:text-slate-500 placeholder:font-sans placeholder:tracking-normal"
            />

            {roomPreview?.checked && cleanedCode && (
              <div
                className={`rounded-xl px-4 py-3 text-base font-bold border ${
                  !roomPreview.exists
                    ? 'bg-amber-950/50 border-amber-500/60 text-amber-200'
                    : previewIsFull
                    ? 'bg-rose-950/60 border-rose-500/70 text-rose-200'
                    : 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                }`}
              >
                {!roomPreview.exists
                  ? '還沒找到這間房，請再確認房間號碼是否輸入正確。'
                  : previewIsFull
                  ? `這個房間已經滿 ${maxSeats} 人了，目前無法再進入。`
                  : `已找到房間：${roomPreview.title || roomPreview.roomId}（目前 ${currentSeats} / ${maxSeats} 人）`}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={connecting || !cleanedCode || previewIsFull}
                onClick={() => onJoinVideoCall(cleanedCode)}
                className="w-full min-h-[58px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-lg font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
              >
                <Users className="w-5 h-5 shrink-0" />
                <span>{previewIsFull ? '已滿 12 人' : '視訊加入房間'}</span>
              </button>

              <button
                type="button"
                disabled={connecting || !cleanedCode || previewIsFull}
                onClick={() => onJoinVideoCall(cleanedCode, { skipMedia: true })}
                className="w-full min-h-[58px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-slate-100 text-base sm:text-lg font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Headphones className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>只聽聲音加入</span>
              </button>
            </div>
          </div>

          {/* Clean Plain-Language 3-Step Reminder (No boxes inside boxes, just calm breathing space) */}
          <div className="px-2 py-2 space-y-2 text-base text-slate-300">
            <div className="font-extrabold text-white">三步驟輕鬆視訊：</div>
            <div className="leading-relaxed">1. 先按綠色「一鍵開始視訊通話」，並透過「顯示掃碼」或「傳給 LINE」邀請親友進來（最多 12 人）。</div>
            <div className="leading-relaxed">2. 進來的親朋好友會排在右邊清單，點誰就能請到正中間雙向對話，其餘未選中者自動消音不吵雜。</div>
            <div className="leading-relaxed">3. 畫面下方可隨時按「放大畫面／縮小畫面」調大小，最底下 4 顆大按鈕可控制聲音、鏡頭或掛斷。</div>
          </div>
        </>
      )}
    </div>
  );
};
