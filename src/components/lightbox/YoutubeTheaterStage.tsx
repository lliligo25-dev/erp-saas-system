import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clapperboard,
  ExternalLink,
  Link2,
  Maximize2,
  Minimize2,
  Radio,
  ShieldCheck,
  Tv,
  Users,
  X,
} from 'lucide-react';

const YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Strictly extracts a validated 11-character YouTube Video/Live ID from any standard
 * YouTube URL (watch?v=, youtu.be/, live/, embed/, shorts/) or raw ID.
 * Prevents arbitrary untrusted URL injection into iframe src.
 */
export function extractYoutubeVideoId(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (YT_ID_REGEX.test(trimmed)) return trimmed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return YT_ID_REGEX.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v') || '';
      if (YT_ID_REGEX.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v')
      ) {
        return YT_ID_REGEX.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const EVENT_THEATER_PRESETS = [
  {
    id: 'competition',
    label: '比賽轉播',
    defaultTitle: '年度賽事・4K 劇院實況轉播',
    desc: '體育競賽、電競決賽、才藝賽事 1080p60/4K 零卡頓播送',
  },
  {
    id: 'member_assembly',
    label: '會員大會',
    defaultTitle: '年度會員大會・高畫質線上轉播廳',
    desc: '百人同步觀看＋一鍵線上簽到名冊＋免費雲端錄影回放',
  },
  {
    id: 'handover',
    label: '公司交接典禮',
    defaultTitle: '企業交接暨就職典禮・正式劇院轉播',
    desc: '不公開隱私直播＋企業品牌外框＋完整留檔備查',
  },
  {
    id: 'launch',
    label: '大型發表會',
    defaultTitle: '新品發表會・4K 旗艦大銀幕轉播',
    desc: '單向高畫質大秀＋同步釘選商品卡與留言互動',
  },
] as const;

export interface YoutubeTheaterStageProps {
  youtubeVideoId: string | null;
  eventTypeLabel?: string;
  roomTitle: string;
  isHost: boolean;
  checkedInCount: number;
  hasCheckedIn: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onCheckIn: () => void;
  onUpdateYoutubeUrl: (rawUrl: string) => void;
  compactMobile?: boolean;
}

export const YoutubeTheaterStage: React.FC<YoutubeTheaterStageProps> = ({
  youtubeVideoId,
  eventTypeLabel = '大型活動轉播',
  roomTitle,
  isHost,
  checkedInCount,
  hasCheckedIn,
  sidebarCollapsed = false,
  onToggleSidebar,
  onCheckIn,
  onUpdateYoutubeUrl,
  compactMobile = false,
}) => {
  const [urlEditorOpen, setUrlEditorOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState(
    youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : ''
  );
  const [obsGuideOpen, setObsGuideOpen] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const parsedDraftId = extractYoutubeVideoId(urlDraft);
  const embedSrc = youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${youtubeVideoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    : null;

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYoutubeVideoId(urlDraft);
    if (!id) {
      setUrlError('請貼上正確的 YouTube 直播或影片網址（例如 youtube.com/watch?v=... 或 youtu.be/...）');
      return;
    }
    setUrlError(null);
    onUpdateYoutubeUrl(id);
    setUrlEditorOpen(false);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#07080B] overflow-hidden">
      {/* Top Broadcast Theater Header Bar */}
      <div className="px-3 py-2 bg-[#11141C] border-b border-[#262B36] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold shrink-0">
            <Tv className="w-3.5 h-3.5" />
            <span>4K 劇院單向轉播</span>
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#E5A93B]/15 border border-[#E5A93B]/45 text-[#E5A93B] text-[11px] font-bold shrink-0">
            {eventTypeLabel || '正式活動'}
          </span>
          {!compactMobile && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>已關閉連麥干擾 · YouTube 自動雲端錄影存檔</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* One-Click Attendance Check-In */}
          <button
            type="button"
            disabled={hasCheckedIn}
            onClick={onCheckIn}
            className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              hasCheckedIn
                ? 'bg-emerald-600/20 border border-emerald-500/60 text-emerald-300 cursor-default'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow'
            }`}
          >
            {hasCheckedIn ? <Check className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{hasCheckedIn ? `已簽到 (${checkedInCount})` : `一鍵簽到 (${checkedInCount})`}</span>
          </button>

          {isHost && (
            <>
              <button
                type="button"
                onClick={() => {
                  setUrlDraft(youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : '');
                  setUrlError(null);
                  setUrlEditorOpen((v) => !v);
                }}
                className="h-8 px-2.5 rounded-lg bg-[#1A1F2B] hover:bg-[#252C3D] border border-[#E5A93B]/55 text-[#E5A93B] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{youtubeVideoId ? '更換轉播／回放網址' : '貼上 YouTube 網址'}</span>
              </button>
              <button
                type="button"
                onClick={() => setObsGuideOpen((v) => !v)}
                className="h-8 px-2.5 rounded-lg bg-[#1A1F2B] hover:bg-[#252C3D] border border-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                <span>OBS 推流教學</span>
              </button>
            </>
          )}

          {onToggleSidebar && !compactMobile && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="h-8 px-2.5 rounded-lg bg-[#1A1F2B] hover:bg-[#252C3D] border border-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {sidebarCollapsed ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{sidebarCollapsed ? '顯示互動欄' : '全銀幕觀看'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Host Inline YouTube Live / Replay URL Updater */}
      {isHost && urlEditorOpen && (
        <form
          onSubmit={handleSaveUrl}
          className="px-3 py-2.5 bg-[#151A25] border-b border-[#E5A93B]/45 space-y-2 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                setUrlError(null);
              }}
              placeholder="貼上 YouTube 直播或錄影回放網址（例如 https://youtube.com/live/xxxxxxxxxxx）"
              className="flex-1 min-w-[220px] h-9 px-3 rounded-lg bg-[#0B0C0E] border border-slate-700 focus:border-[#E5A93B] focus:outline-none text-xs text-white font-mono"
            />
            <button
              type="submit"
              disabled={!parsedDraftId}
              className="h-9 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-45 text-[#0B0C0E] text-xs font-extrabold cursor-pointer shrink-0"
            >
              同步全場切換畫面
            </button>
            <button
              type="button"
              onClick={() => setUrlEditorOpen(false)}
              className="h-9 px-2.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-xs cursor-pointer"
            >
              取消
            </button>
          </div>
          {parsedDraftId && (
            <div className="text-[11px] text-emerald-400 font-mono">
              ✓ 已驗證 YouTube 影片代碼：{parsedDraftId}（全場觀眾將即時同步更新）
            </div>
          )}
          {urlError && <div className="text-[11px] text-rose-400">{urlError}</div>}
        </form>
      )}

      {/* Collapsible OBS -> YouTube 3-Step Broadcast Production Guide */}
      {obsGuideOpen && (
        <div className="px-4 py-3 bg-[#101624] border-b border-sky-500/40 text-xs space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="font-extrabold text-sky-300 flex items-center gap-1.5">
              <Clapperboard className="w-4 h-4" />
              <span>OBS 推流至 YouTube 1080p/4K → 嵌入本系統（3 步驟黃金流程）</span>
            </div>
            <button
              type="button"
              onClick={() => setObsGuideOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] leading-relaxed text-slate-200">
            <div className="p-2.5 rounded-lg bg-[#0B0E17] border border-slate-800">
              <div className="font-bold text-[#E5A93B] mb-1">步驟 1：YouTube Studio 開直播</div>
              進入 YouTube Studio 點「開始直播」，隱私設為<strong>「不公開（Unlisted）」</strong>（僅透過您系統連結觀看），並勾選「允許嵌入」與「自動錄影存檔」。
            </div>
            <div className="p-2.5 rounded-lg bg-[#0B0E17] border border-slate-800">
              <div className="font-bold text-[#E5A93B] mb-1">步驟 2：OBS 推 1080p60 / 4K</div>
              將 YouTube 串流金鑰貼入電腦 OBS，畫質設 <strong>1920×1080 60fps（6000~9000 Kbps）</strong> 或 4K 按下「開始串流」，音畫極致穩定不掉幀。
            </div>
            <div className="p-2.5 rounded-lg bg-[#0B0E17] border border-slate-800">
              <div className="font-bold text-[#E5A93B] mb-1">步驟 3：貼回網址・永久留檔回放</div>
              複製該場 YouTube 直播網址貼到上方「更換轉播網址」，即可在您系統同步轉播、簽到與留言；活動結束後同網址自動變成免費 4K 雲端錄影回放！
            </div>
          </div>
        </div>
      )}

      {/* Main 16:9 Cinema Theater Viewport */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 bg-black">
        {embedSrc ? (
          <div className="w-full h-full max-w-[1600px] flex items-center justify-center">
            <div className="relative w-full h-full max-h-full aspect-video rounded-xl overflow-hidden border border-[#262B36] shadow-[0_20px_70px_rgba(0,0,0,0.85)] bg-black">
              <iframe
                key={youtubeVideoId}
                src={embedSrc}
                title={roomTitle}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        ) : (
          <div className="max-w-lg w-full rounded-2xl bg-[#131722] border border-[#262B36] p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E5A93B]/15 border border-[#E5A93B]/50 flex items-center justify-center text-[#E5A93B]">
              <Radio className="w-7 h-7 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {roomTitle}｜劇院轉播待命中
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {isHost
                  ? '請貼上您的 YouTube Live 直播網址（或活動錄影回放連結），全場觀眾畫面將立即同步播放 1080p／4K 高畫質轉播。'
                  : '主辦單位正在連接 4K 劇院轉播訊號，畫面就緒後將自動開始播放，您可先點擊上方「一鍵簽到」或在右側留言。'}
              </p>
            </div>
            {isHost && (
              <form onSubmit={handleSaveUrl} className="space-y-2 text-left">
                <input
                  type="text"
                  value={urlDraft}
                  onChange={(e) => {
                    setUrlDraft(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="貼上 YouTube 網址，例如 https://www.youtube.com/live/xxxxxxxxxxx"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-slate-700 focus:border-[#E5A93B] focus:outline-none text-xs text-white font-mono"
                />
                {urlError && <div className="text-[11px] text-rose-400">{urlError}</div>}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setObsGuideOpen(true)}
                    className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
                  >
                    查看 OBS 推流 3 步驟教學
                  </button>
                  <button
                    type="submit"
                    disabled={!parsedDraftId}
                    className="h-10 px-4 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-45 text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                  >
                    立即啟動 4K 劇院畫面
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Subtle Bottom Event Status Footer */}
      {!compactMobile && youtubeVideoId && (
        <div className="px-3 py-1.5 bg-[#0E1118] border-t border-[#262B36] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-300 font-semibold">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>線上簽到：{checkedInCount} 人</span>
            </span>
            <span>支援全螢幕與手動切換 1080p60 / 4K 畫質</span>
          </div>
          <a
            href={`https://www.youtube.com/watch?v=${youtubeVideoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-300 hover:text-[#E5A93B]"
          >
            <span>在 YouTube 原生視窗開啟</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
};
