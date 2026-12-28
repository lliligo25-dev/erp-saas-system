/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Fish,
  Heart,
  History,
  Leaf,
  MapPin,
  Mic2,
  Music,
  PawPrint,
  Plus,
  QrCode,
  Radio,
  Share2,
  Sparkles,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import sportsHeroImg from '../../assets/images/pavilion_community_sports_1797416610511.jpg';
import buskerHeroImg from '../../assets/images/pavilion_street_busker_1797416610994.jpg';
import botanicalHeroImg from '../../assets/images/pavilion_botanical_orchard_1797416610403.jpg';
import petHeroImg from '../../assets/images/pavilion_pet_sanctuary_1797416611909.jpg';
import aquariumHeroImg from '../../assets/images/pavilion_aquarium_park_1797416611733.jpg';
import { SessionReplayCenter } from '../video/SessionReplayCenter';

export type PavilionTabId = 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium';

interface SportsMatchState {
  matchTitle: string;
  sportType: string;
  venue: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  periodLabel: string;
  roomId: string;
}

interface SportsSponsorItem {
  id: string;
  brandName: string;
  tier: '賽事冠名' | '場邊看板' | '茶點應援';
  slogan: string;
  amount: number;
  createdAt: string;
}

interface SportsCheerItem {
  id: string;
  supporterName: string;
  teamSide: 'home' | 'away';
  teamName: string;
  amount: number;
  message: string;
  createdAt: string;
}

interface BuskerStageState {
  artistName: string;
  artType: string;
  location: string;
  statusNote: string;
  roomId: string;
}

interface BuskerRequestItem {
  id: string;
  patronName: string;
  isOnSiteQr: boolean;
  requestTitle: string;
  dedication: string;
  tipAmount: number;
  status: 'queued' | 'performing' | 'done';
  createdAt: string;
}

interface LivingAdoptionTarget {
  id: string;
  pavilion: 'botanical' | 'pet' | 'aquarium';
  name: string;
  subtitle: string;
  location: string;
  planLabel: string;
  monthlyOrUnitFee: number;
  progressPercent: number;
  progressCaption: string;
  specLines: string[];
  roomId: string;
  adopterCount: number;
  supportTotal: number;
}

interface PavilionAdoptionRecord {
  id: string;
  pavilion: 'botanical' | 'pet' | 'aquarium';
  targetId: string;
  targetName: string;
  actionType: string;
  memberName: string;
  phone: string;
  amount: number;
  plaqueOrNote: string;
  deliveryOrVisitInfo: string;
  createdAt: string;
}

interface ThemedPavilionsState {
  sportsMatch: SportsMatchState;
  sportsSponsors: SportsSponsorItem[];
  sportsCheers: SportsCheerItem[];
  buskerStage: BuskerStageState;
  buskerRequests: BuskerRequestItem[];
  adoptionTargets: LivingAdoptionTarget[];
  adoptionRecords: PavilionAdoptionRecord[];
  updatedAt: string;
}

export interface ThemedLivePavilionsHubViewProps {
  initialPavilion?: PavilionTabId;
  defaultDisplayName?: string;
  onExit: () => void;
  exitLabel?: string;
  onOpenLiveRoom?: (roomId: string) => void;
}

interface PavilionMeta {
  id: PavilionTabId;
  shortLabel: string;
  title: string;
  tagline: string;
  description: string;
  heroImage: string;
  accentText: string;
  roomFallback: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const PAVILION_LIST: PavilionMeta[] = [
  {
    id: 'sports',
    shortLabel: '各類球賽館',
    title: '各類球賽直播館｜冠名贊助＋親友加油',
    tagline: '社區聯賽 · 校隊 · 業餘球賽 · 長青木球／桌球／羽球／棒壘球',
    description:
      '避開職業賽事版權問題、最富在地人情味的球賽直播引擎。支援地方商家賽事冠名贊助看板、即時比分更新，以及親友團線上加油贊助。',
    heroImage: sportsHeroImg,
    accentText: 'text-amber-300',
    roomFallback: 'PAV-SPORTS-8801',
    Icon: Trophy,
  },
  {
    id: 'busker',
    shortLabel: '街頭藝人館',
    title: '街頭藝人表演直播館｜線上打賞＋點歌互動',
    tagline: '駐唱 · 薩克斯風 · 二胡 · 魔術 · 書法手繪',
    description:
      '演出現場一支手機直接架設開播，讓現場路人掃碼與線上會員同步打賞點歌、指定題字獻禮，為藝人開創雲端第二收入並持續帶入新會員。',
    heroImage: buskerHeroImg,
    accentText: 'text-rose-300',
    roomFallback: 'PAV-BUSKER-8802',
    Icon: Music,
  },
  {
    id: 'botanical',
    shortLabel: '植物認養園',
    title: '植物直播認養植物園｜果樹契作・盆栽代養・收成宅配',
    tagline: '老欉果樹契作 · 職人盆栽代養 · 產地鮮採宅配',
    description:
      '透過每日巡園直播透明看見果樹開花、套袋與盆栽整枝全過程；線上認養專屬掛牌，熟成直接產地低溫宅配到府。',
    heroImage: botanicalHeroImg,
    accentText: 'text-emerald-300',
    roomFallback: 'PAV-BOTANICAL-8803',
    Icon: Leaf,
  },
  {
    id: 'pet',
    shortLabel: '寵物認養園',
    title: '寵物直播認養動物園｜合法公益媒合・飼料贊助・VIP 視訊探視',
    tagline: '合法動保公益認養 · 愛心飼料贊助 · VIP 專屬視訊探視',
    description:
      '串聯合法立案動保園區與中途之家，公開透明呈現毛孩健康與日常互動直播，支援公益認養媒合、愛心鮮食贊助與一對一 VIP 視訊探視。',
    heroImage: petHeroImg,
    accentText: 'text-orange-300',
    roomFallback: 'PAV-PET-8804',
    Icon: PawPrint,
  },
  {
    id: 'aquarium',
    shortLabel: '水族館認養園',
    title: '水族館直播認養園區｜珊瑚復育・錦鯉代養・療癒海洋守護',
    tagline: '海洋珊瑚復育 · 昭和錦鯉代養 · 海月水母療癒生態缸',
    description:
      '24 小時高清海底與湧泉生態實景直播，公開水溫與水質數據；線上認養珊瑚復育株或專屬錦鯉，預約專屬水底鏡頭療癒觀賞。',
    heroImage: aquariumHeroImg,
    accentText: 'text-sky-300',
    roomFallback: 'PAV-AQUARIUM-8805',
    Icon: Fish,
  },
];

const SPORT_TYPE_OPTIONS = [
  '長青木球社區聯賽',
  '社區羽球交流賽',
  '社區桌球友誼賽',
  '校隊與業餘棒壘球賽',
  '社區籃球三對三',
  '鄉鎮排球邀請賽',
];

const BUSKER_ART_OPTIONS = [
  '駐唱・民歌與流行金曲',
  '薩克斯風現場演奏',
  '二胡與國樂演奏',
  '近景魔術與氣球互動',
  '現場書法題字與手繪似顏繪',
];

function formatNtd(amount: number): string {
  return `NT$ ${Math.max(0, Math.round(amount || 0)).toLocaleString('zh-TW')}`;
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}/${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

export const ThemedLivePavilionsHubView: React.FC<ThemedLivePavilionsHubViewProps> = ({
  initialPavilion = 'sports',
  defaultDisplayName = '',
  onExit,
  exitLabel = '返回主系統',
  onOpenLiveRoom,
}) => {
  const [activeTab, setActiveTab] = useState<PavilionTabId>(initialPavilion);
  const [data, setData] = useState<ThemedPavilionsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [showReplayModal, setShowReplayModal] = useState(false);

  // Sports forms
  const [sponsorBrand, setSponsorBrand] = useState('');
  const [sponsorTier, setSponsorTier] = useState<'賽事冠名' | '場邊看板' | '茶點應援'>('賽事冠名');
  const [sponsorSlogan, setSponsorSlogan] = useState('');
  const [sponsorAmount, setSponsorAmount] = useState<number>(6000);

  const [cheerName, setCheerName] = useState(defaultDisplayName);
  const [cheerSide, setCheerSide] = useState<'home' | 'away'>('home');
  const [cheerAmount, setCheerAmount] = useState<number>(300);
  const [cheerMessage, setCheerMessage] = useState('');

  // Busker forms
  const [buskerPatron, setBuskerPatron] = useState(defaultDisplayName);
  const [buskerOnSiteQr, setBuskerOnSiteQr] = useState(true);
  const [buskerSong, setBuskerSong] = useState('');
  const [buskerDedication, setBuskerDedication] = useState('');
  const [buskerTip, setBuskerTip] = useState<number>(300);

  // Living adoption modal form (botanical / pet / aquarium)
  const [adoptingTarget, setAdoptingTarget] = useState<LivingAdoptionTarget | null>(null);
  const [adoptActionType, setAdoptActionType] = useState('');
  const [adoptMemberName, setAdoptMemberName] = useState(defaultDisplayName);
  const [adoptPhone, setAdoptPhone] = useState('');
  const [adoptAmount, setAdoptAmount] = useState<number>(500);
  const [adoptPlaqueNote, setAdoptPlaqueNote] = useState('');
  const [adoptDeliveryVisit, setAdoptDeliveryVisit] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeMeta = useMemo(
    () => PAVILION_LIST.find((p) => p.id === activeTab) || PAVILION_LIST[0],
    [activeTab]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/pavilions/state', { cache: 'no-store' });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
      }
    } catch {
      // ignore network glitches
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const activeRoomId = useMemo(() => {
    if (!data) return activeMeta.roomFallback;
    if (activeTab === 'sports') return data.sportsMatch.roomId;
    if (activeTab === 'busker') return data.buskerStage.roomId;
    const first = data.adoptionTargets.find((t) => t.pavilion === activeTab);
    return first?.roomId || activeMeta.roomFallback;
  }, [activeTab, activeMeta.roomFallback, data]);

  const shareLiveUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('portal', 'live');
    u.searchParams.set('room', activeRoomId);
    return u.toString();
  }, [activeRoomId]);

  useEffect(() => {
    if (!shareLiveUrl) return;
    QRCode.toDataURL(shareLiveUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#090E1A', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [shareLiveUrl]);

  const handleCopyInvite = async () => {
    const text = `【${activeMeta.title}】\n直播間代碼：${activeRoomId}\n${activeMeta.tagline}\n免登入點擊立即觀看現場直播與線上互動：\n${shareLiveUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('已複製 LINE／FB 主題直播館開播邀請文');
    } catch {
      showToast('複製失敗，請手動複製網址');
    }
  };

  // Sports handlers
  const handlePatchMatch = async (patch: Partial<SportsMatchState>) => {
    try {
      const res = await fetch('/api/pavilions/sports/match', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (json?.ok && json.state) setData(json.state);
    } catch {
      showToast('更新賽事比分失敗');
    }
  };

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sponsorBrand.trim()) {
      showToast('請填寫地方商家或贊助單位名稱');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/pavilions/sports/sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: sponsorBrand,
          tier: sponsorTier,
          slogan: sponsorSlogan,
          amount: sponsorAmount,
        }),
      });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
        setSponsorBrand('');
        setSponsorSlogan('');
        showToast('已登錄商家賽事冠名贊助看板！');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCheer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cheerMessage.trim()) {
      showToast('請輸入給隊伍的加油留言');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/pavilions/sports/cheers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supporterName: cheerName || '熱血親友團',
          teamSide: cheerSide,
          amount: cheerAmount,
          message: cheerMessage,
        }),
      });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
        setCheerMessage('');
        showToast('已送出親友加油贊助並登上直播應援榜！');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Busker handlers
  const handlePatchBusker = async (patch: Partial<BuskerStageState>) => {
    try {
      const res = await fetch('/api/pavilions/busker/stage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
        showToast('已更新街頭藝人現場演出資訊');
      }
    } catch {
      showToast('更新演出資訊失敗');
    }
  };

  const handleAddBuskerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buskerSong.trim()) {
      showToast('請輸入想點的歌曲、演奏曲目或互動項目');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/pavilions/busker/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patronName: buskerPatron || (buskerOnSiteQr ? '現場掃碼路人' : '線上會員'),
          isOnSiteQr: buskerOnSiteQr,
          requestTitle: buskerSong,
          dedication: buskerDedication,
          tipAmount: buskerTip,
        }),
      });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
        setBuskerSong('');
        setBuskerDedication('');
        showToast('已送出打賞點歌，立即排入藝人現場演出清單！');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuskerStatus = async (id: string, status: BuskerRequestItem['status']) => {
    try {
      const res = await fetch(`/api/pavilions/busker/requests/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (json?.ok && json.state) setData(json.state);
    } catch {
      // ignore
    }
  };

  // Adoption handlers (Botanical / Pet / Aquarium)
  const openAdoptModal = (target: LivingAdoptionTarget, presetAction: string, presetAmount: number) => {
    setAdoptingTarget(target);
    setAdoptActionType(presetAction);
    setAdoptAmount(presetAmount);
    setAdoptPlaqueNote('');
    setAdoptDeliveryVisit('');
  };

  const handleSubmitAdoption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adoptingTarget) return;
    if (!adoptMemberName.trim()) {
      showToast('請填寫您的姓名或會員暱稱');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/pavilions/adoptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pavilion: adoptingTarget.pavilion,
          targetId: adoptingTarget.id,
          actionType: adoptActionType,
          memberName: adoptMemberName,
          phone: adoptPhone,
          amount: adoptAmount,
          plaqueOrNote: adoptPlaqueNote,
          deliveryOrVisitInfo: adoptDeliveryVisit,
        }),
      });
      const json = await res.json();
      if (json?.ok && json.state) {
        setData(json.state);
        setAdoptingTarget(null);
        showToast(`已完成「${adoptActionType}」登記並同步至園區雲端名冊！`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Computed pavilion metrics
  const sportsMetrics = useMemo(() => {
    if (!data) return { sponsorTotal: 0, homeCheer: 0, awayCheer: 0 };
    const sponsorTotal = data.sportsSponsors.reduce((s, x) => s + x.amount, 0);
    const homeCheer = data.sportsCheers
      .filter((c) => c.teamSide === 'home')
      .reduce((s, x) => s + x.amount, 0);
    const awayCheer = data.sportsCheers
      .filter((c) => c.teamSide === 'away')
      .reduce((s, x) => s + x.amount, 0);
    return { sponsorTotal, homeCheer, awayCheer };
  }, [data]);

  const buskerMetrics = useMemo(() => {
    if (!data) return { totalTips: 0, onSiteCount: 0, queuedCount: 0 };
    return {
      totalTips: data.buskerRequests.reduce((s, x) => s + x.tipAmount, 0),
      onSiteCount: data.buskerRequests.filter((x) => x.isOnSiteQr).length,
      queuedCount: data.buskerRequests.filter((x) => x.status !== 'done').length,
    };
  }, [data]);

  const currentLivingTargets = useMemo(() => {
    if (!data || (activeTab !== 'botanical' && activeTab !== 'pet' && activeTab !== 'aquarium')) {
      return [];
    }
    return data.adoptionTargets.filter((t) => t.pavilion === activeTab);
  }, [activeTab, data]);

  const currentLivingRecords = useMemo(() => {
    if (!data || (activeTab !== 'botanical' && activeTab !== 'pet' && activeTab !== 'aquarium')) {
      return [];
    }
    return data.adoptionRecords.filter((r) => r.pavilion === activeTab);
  }, [activeTab, data]);

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-40 bg-[#0D1424]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            特色主題直播館
          </div>

          <nav
            aria-label="特色主題直播館切換"
            className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-400"
          >
            {PAVILION_LIST.map((p) => {
              const active = activeTab === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveTab(p.id)}
                  className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-white border-[#E5A93B]'
                      : 'border-transparent hover:text-slate-100'
                  }`}
                >
                  {p.shortLabel}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onExit}
            className="h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* Mobile / Tablet 5-Pavilion Segmented Switcher */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {PAVILION_LIST.map((p) => {
            const active = activeTab === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveTab(p.id)}
                className={`h-9 px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                  active
                    ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                    : 'bg-[#10182A] text-slate-300 border-slate-800'
                }`}
              >
                {p.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Hero Banner Card: Active Pavilion Showcase + Shared Live Engine Launch Controls */}
        <section className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#10182A]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[300px]">
              <img
                src={activeMeta.heroImage}
                alt={activeMeta.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090E1A]/85 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#10182A]/25 lg:to-[#10182A]" />
            </div>

            <div className="lg:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-400">
                  <span>共用同一套即時直播・掃碼互動・回放存檔引擎</span>
                  <span className="mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-[#E5A93B]">{activeRoomId}</span>
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white leading-tight [text-wrap:balance]">
                  {activeMeta.title}
                </h1>
                <div className={`text-xs sm:text-sm font-semibold ${activeMeta.accentText}`}>
                  {activeMeta.tagline}
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {activeMeta.description}
                </p>
              </div>

              {/* Shared Live Engine Action Strip */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800/80">
                {onOpenLiveRoom && (
                  <button
                    type="button"
                    onClick={() => onOpenLiveRoom(activeRoomId)}
                    className="h-11 px-5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Radio className="w-4 h-4" />
                    <span>啟動本館多人互動直播間</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="h-11 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 text-[#E5A93B]" />
                  <span>現場掃碼立牌</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyInvite()}
                  className="h-11 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 text-emerald-400" />
                  <span>複製 LINE 邀請</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReplayModal(true)}
                  className="h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <History className="w-4 h-4" />
                  <span>直播回放中心</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {loading || !data ? (
          <div className="py-16 text-center text-sm text-slate-400">
            正在載入主題直播館資料...
          </div>
        ) : (
          <>
            {/* ==================== PAVILION 1: COMMUNITY SPORTS LIVE ==================== */}
            {activeTab === 'sports' && (
              <div className="space-y-6">
                {/* Live Scoreboard & Match Editor */}
                <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-white">
                        在地賽事即時記分板（手機現場控分同步顯示）
                      </h2>
                      <p className="text-xs text-slate-400">
                        社區聯賽、校隊、業餘球賽、長青木球／桌球／羽球／棒壘球皆適用，零職業版權風險
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-amber-300 font-bold">
                      冠名與看板贊助總計 {formatNtd(sportsMetrics.sponsorTotal)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={data.sportsMatch.matchTitle}
                      onChange={(e) =>
                        setData((prev) =>
                          prev
                            ? {
                                ...prev,
                                sportsMatch: { ...prev.sportsMatch, matchTitle: e.target.value },
                              }
                            : prev
                        )
                      }
                      onBlur={() =>
                        void handlePatchMatch({ matchTitle: data.sportsMatch.matchTitle })
                      }
                      placeholder="賽事名稱"
                      className="h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                    />
                    <select
                      value={data.sportsMatch.sportType}
                      onChange={(e) => void handlePatchMatch({ sportType: e.target.value })}
                      className="h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                    >
                      {SPORT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={data.sportsMatch.venue}
                      onChange={(e) =>
                        setData((prev) =>
                          prev
                            ? { ...prev, sportsMatch: { ...prev.sportsMatch, venue: e.target.value } }
                            : prev
                        )
                      }
                      onBlur={() => void handlePatchMatch({ venue: data.sportsMatch.venue })}
                      placeholder="比賽球場地點"
                      className="h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                    />
                  </div>

                  {/* Scoreboard Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center rounded-xl bg-[#0B111E] border border-slate-800 p-4 sm:p-5">
                    {/* Home Team */}
                    <div className="text-center space-y-2">
                      <input
                        type="text"
                        value={data.sportsMatch.homeTeam}
                        onChange={(e) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  sportsMatch: { ...prev.sportsMatch, homeTeam: e.target.value },
                                }
                              : prev
                          )
                        }
                        onBlur={() =>
                          void handlePatchMatch({ homeTeam: data.sportsMatch.homeTeam })
                        }
                        className="w-full max-w-[220px] mx-auto text-center h-9 px-2 rounded-lg bg-white text-black text-sm font-extrabold"
                      />
                      <div className="text-5xl font-black text-amber-300 font-mono tabular-nums">
                        {data.sportsMatch.homeScore}
                      </div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums">
                        親友加油贊助：{formatNtd(sportsMetrics.homeCheer)}
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handlePatchMatch({
                              homeScore: Math.max(0, data.sportsMatch.homeScore - 1),
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          -1 分
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePatchMatch({ homeScore: data.sportsMatch.homeScore + 1 })
                          }
                          className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer"
                        >
                          +1 得分
                        </button>
                      </div>
                    </div>

                    {/* Center VS / Period */}
                    <div className="text-center space-y-2 py-2 border-y md:border-y-0 md:border-x border-slate-800">
                      <div className="text-xs text-slate-400">{data.sportsMatch.sportType}</div>
                      <div className="text-2xl font-black text-slate-500">VS</div>
                      <input
                        type="text"
                        value={data.sportsMatch.periodLabel}
                        onChange={(e) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  sportsMatch: { ...prev.sportsMatch, periodLabel: e.target.value },
                                }
                              : prev
                          )
                        }
                        onBlur={() =>
                          void handlePatchMatch({ periodLabel: data.sportsMatch.periodLabel })
                        }
                        className="w-full max-w-[180px] mx-auto text-center h-8 px-2 rounded-md bg-white text-black text-xs font-bold"
                      />
                      <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>{data.sportsMatch.venue}</span>
                      </div>
                    </div>

                    {/* Away Team */}
                    <div className="text-center space-y-2">
                      <input
                        type="text"
                        value={data.sportsMatch.awayTeam}
                        onChange={(e) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  sportsMatch: { ...prev.sportsMatch, awayTeam: e.target.value },
                                }
                              : prev
                          )
                        }
                        onBlur={() =>
                          void handlePatchMatch({ awayTeam: data.sportsMatch.awayTeam })
                        }
                        className="w-full max-w-[220px] mx-auto text-center h-9 px-2 rounded-lg bg-white text-black text-sm font-extrabold"
                      />
                      <div className="text-5xl font-black text-sky-300 font-mono tabular-nums">
                        {data.sportsMatch.awayScore}
                      </div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums">
                        親友加油贊助：{formatNtd(sportsMetrics.awayCheer)}
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handlePatchMatch({
                              awayScore: Math.max(0, data.sportsMatch.awayScore - 1),
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          -1 分
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePatchMatch({ awayScore: data.sportsMatch.awayScore + 1 })
                          }
                          className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                        >
                          +1 得分
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2-Column Split: Local Merchant Title Sponsors + Family Cheer Sponsorship */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Local Merchant Title Sponsor Board */}
                  <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
                    <div>
                      <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#E5A93B]" />
                        <span>地方商家「賽事冠名贊助看板」</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        讓在地早餐店、茶行、診所與商行冠名社區賽事，直播畫面同步曝光並回饋社區會員
                      </p>
                    </div>

                    <form onSubmit={handleAddSponsor} className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={sponsorBrand}
                          onChange={(e) => setSponsorBrand(e.target.value)}
                          placeholder="贊助商家／行號名稱"
                          className="sm:col-span-2 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                        />
                        <select
                          value={sponsorTier}
                          onChange={(e) =>
                            setSponsorTier(e.target.value as '賽事冠名' | '場邊看板' | '茶點應援')
                          }
                          className="h-10 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                        >
                          <option value="賽事冠名">賽事冠名</option>
                          <option value="場邊看板">場邊看板</option>
                          <option value="茶點應援">茶點應援</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={sponsorSlogan}
                          onChange={(e) => setSponsorSlogan(e.target.value)}
                          placeholder="看板廣告標語／會員優惠訊息"
                          className="sm:col-span-2 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                        />
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={sponsorAmount}
                          onChange={(e) => setSponsorAmount(Number(e.target.value))}
                          className="h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-10 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                      >
                        登錄商家冠名贊助看板
                      </button>
                    </form>

                    <div className="divide-y divide-slate-800 border-t border-slate-800 pt-2">
                      {data.sportsSponsors.map((sp) => (
                        <div key={sp.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs text-amber-300 font-bold">
                              {sp.tier} · {sp.brandName}
                            </div>
                            <div className="text-xs text-slate-300">{sp.slogan}</div>
                          </div>
                          <div className="text-xs font-mono font-extrabold text-emerald-300 tabular-nums shrink-0">
                            {formatNtd(sp.amount)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Family & Audience Team Cheer Sponsorship */}
                  <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
                    <div>
                      <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Heart className="w-4 h-4 text-rose-400" />
                        <span>觀眾「為隊伍親友加油贊助」</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        遠地親友看球賽直播也能一鍵打氣贊助飲料基金，加油留言即時上牆
                      </p>
                    </div>

                    <form onSubmit={handleAddCheer} className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCheerSide('home')}
                          className={`h-10 px-3 rounded-lg text-xs font-extrabold border cursor-pointer ${
                            cheerSide === 'home'
                              ? 'bg-amber-600 border-amber-400 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          支持：{data.sportsMatch.homeTeam}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCheerSide('away')}
                          className={`h-10 px-3 rounded-lg text-xs font-extrabold border cursor-pointer ${
                            cheerSide === 'away'
                              ? 'bg-sky-600 border-sky-400 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          支持：{data.sportsMatch.awayTeam}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={cheerName}
                          onChange={(e) => setCheerName(e.target.value)}
                          placeholder="您的稱呼（如：王媽媽／校友團）"
                          className="h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                        />
                        <div className="flex items-center gap-1">
                          {[100, 300, 500, 1000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setCheerAmount(amt)}
                              className={`flex-1 h-10 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                                cheerAmount === amt
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-slate-300 border border-slate-700'
                              }`}
                            >
                              ${amt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={cheerMessage}
                        onChange={(e) => setCheerMessage(e.target.value)}
                        placeholder="輸入給球員的加油打氣留言..."
                        className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                      />

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-10 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        送出加油贊助（{formatNtd(cheerAmount)}）
                      </button>
                    </form>

                    <div className="divide-y divide-slate-800 border-t border-slate-800 pt-2 max-h-64 overflow-y-auto">
                      {data.sportsCheers.map((ch) => (
                        <div key={ch.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-white">
                              {ch.supporterName}
                              <span className="mx-1.5 text-slate-500">應援</span>
                              <span
                                className={
                                  ch.teamSide === 'home' ? 'text-amber-300' : 'text-sky-300'
                                }
                              >
                                {ch.teamName}
                              </span>
                            </div>
                            <div className="text-xs text-slate-300">{ch.message}</div>
                          </div>
                          <div className="text-xs font-mono font-bold text-rose-300 tabular-nums shrink-0">
                            {formatNtd(ch.amount)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* ==================== PAVILION 2: STREET BUSKER LIVE ==================== */}
            {activeTab === 'busker' && (
              <div className="space-y-6">
                {/* Busker KPI + Live Stage Info */}
                <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-[#0B111E] border border-slate-800">
                      <div className="text-xs text-slate-400">本場雲端累計打賞收入</div>
                      <div className="mt-1 text-2xl font-black text-emerald-400 font-mono tabular-nums">
                        {formatNtd(buskerMetrics.totalTips)}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#0B111E] border border-slate-800">
                      <div className="text-xs text-slate-400">待演唱／互動許願曲目</div>
                      <div className="mt-1 text-2xl font-black text-amber-300 font-mono tabular-nums">
                        {buskerMetrics.queuedCount}{' '}
                        <span className="text-xs font-semibold text-slate-500">首</span>
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#0B111E] border border-slate-800">
                      <div className="text-xs text-slate-400">現場路人掃碼互動轉化</div>
                      <div className="mt-1 text-2xl font-black text-rose-300 font-mono tabular-nums">
                        {buskerMetrics.onSiteCount}{' '}
                        <span className="text-xs font-semibold text-slate-500">筆掃碼</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400 font-semibold">
                        街頭藝人／表演團名稱
                      </span>
                      <input
                        type="text"
                        value={data.buskerStage.artistName}
                        onChange={(e) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  buskerStage: { ...prev.buskerStage, artistName: e.target.value },
                                }
                              : prev
                          )
                        }
                        onBlur={() =>
                          void handlePatchBusker({ artistName: data.buskerStage.artistName })
                        }
                        className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400 font-semibold">才藝表演項目</span>
                      <select
                        value={data.buskerStage.artType}
                        onChange={(e) => void handlePatchBusker({ artType: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                      >
                        {BUSKER_ART_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400 font-semibold">現場演出地點</span>
                      <input
                        type="text"
                        value={data.buskerStage.location}
                        onChange={(e) =>
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  buskerStage: { ...prev.buskerStage, location: e.target.value },
                                }
                              : prev
                          )
                        }
                        onBlur={() =>
                          void handlePatchBusker({ location: data.buskerStage.location })
                        }
                        className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                      />
                    </label>
                  </div>
                </section>

                {/* 2-Column Split: Patron Song Request & Tip Form + Live Queue */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <form
                    onSubmit={handleAddBuskerRequest}
                    className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-3"
                  >
                    <div>
                      <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Mic2 className="w-4 h-4 text-rose-400" />
                        <span>掃碼打賞・即時點歌／點才藝</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        現場路人與線上會員共用同一份點歌打賞單，點完立刻出現在藝人手機排程
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setBuskerOnSiteQr(true)}
                        className={`h-9 rounded-lg text-xs font-bold border cursor-pointer ${
                          buskerOnSiteQr
                            ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        現場路人掃碼
                      </button>
                      <button
                        type="button"
                        onClick={() => setBuskerOnSiteQr(false)}
                        className={`h-9 rounded-lg text-xs font-bold border cursor-pointer ${
                          !buskerOnSiteQr
                            ? 'bg-sky-600 text-white border-sky-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        線上會員打賞
                      </button>
                    </div>

                    <input
                      type="text"
                      value={buskerPatron}
                      onChange={(e) => setBuskerPatron(e.target.value)}
                      placeholder="您的稱呼（例：淡水散步的林小姐）"
                      className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={buskerSong}
                      onChange={(e) => setBuskerSong(e.target.value)}
                      placeholder="想點的歌名／魔術互動／書法題字內容"
                      className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={buskerDedication}
                      onChange={(e) => setBuskerDedication(e.target.value)}
                      placeholder="祝福留言（選填，藝人現場為您唸出）"
                      className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                    />

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-slate-400">
                        選擇線上打賞金額
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[100, 200, 300, 500, 1000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setBuskerTip(amt)}
                            className={`h-9 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                              buskerTip === amt
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-900 text-slate-300 border border-slate-700'
                            }`}
                          >
                            ${amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-11 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold cursor-pointer"
                    >
                      立即打賞 {formatNtd(buskerTip)} 並排入點歌
                    </button>
                  </form>

                  <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-white">
                        現場即時點歌與打賞演出排程（{data.buskerRequests.length} 筆）
                      </h3>
                    </div>

                    <div className="divide-y divide-slate-800">
                      {data.buskerRequests.map((req) => (
                        <div
                          key={req.id}
                          className="py-3.5 flex flex-wrap items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                              <span
                                className={
                                  req.status === 'performing'
                                    ? 'text-rose-400 font-extrabold'
                                    : req.status === 'done'
                                      ? 'text-emerald-400 font-bold'
                                      : 'text-amber-300 font-bold'
                                }
                              >
                                {req.status === 'performing'
                                  ? '正在演出中'
                                  : req.status === 'done'
                                    ? '已獻唱完成'
                                    : '排隊待演'}
                              </span>
                              <span>·</span>
                              <span>{req.isOnSiteQr ? '現場掃碼路人' : '線上會員'}</span>
                              <span>·</span>
                              <span className="font-bold text-slate-200">{req.patronName}</span>
                              <span>·</span>
                              <span className="font-mono text-emerald-300 font-extrabold tabular-nums">
                                打賞 {formatNtd(req.tipAmount)}
                              </span>
                            </div>
                            <div className="text-sm font-extrabold text-white">
                              {req.requestTitle}
                            </div>
                            {req.dedication && (
                              <div className="text-xs text-slate-300">祝福：{req.dedication}</div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {req.status !== 'performing' && (
                              <button
                                type="button"
                                onClick={() => void handleBuskerStatus(req.id, 'performing')}
                                className="h-8 px-2.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                開始演出
                              </button>
                            )}
                            {req.status !== 'done' && (
                              <button
                                type="button"
                                onClick={() => void handleBuskerStatus(req.id, 'done')}
                                className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                              >
                                標記完成
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PAVILIONS 3 / 4 / 5: LIVING ADOPTION PARKS ==================== */}
            {(activeTab === 'botanical' || activeTab === 'pet' || activeTab === 'aquarium') && (
              <div className="space-y-6">
                {activeTab === 'pet' && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-4 py-3 text-xs text-emerald-200 leading-relaxed">
                    <strong className="font-extrabold">合法公益聲明：</strong>
                    本館僅與台灣合法立案動保團體及合規收容園區合作，提供免費公益認養媒合、透明化愛心飼料醫療贊助，以及 VIP 視訊探視互動，絕不從事非法動物繁殖買賣。
                  </div>
                )}

                {/* Adoption Targets Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {currentLivingTargets.map((target) => {
                    const primaryActionLabel =
                      activeTab === 'botanical'
                        ? '果樹契作／盆栽代養認養'
                        : activeTab === 'pet'
                          ? '愛心飼料贊助／VIP 探視'
                          : '珊瑚／錦鯉認養守護';

                    const secondaryActionLabel =
                      activeTab === 'botanical'
                        ? '預約收成宅配方案'
                        : activeTab === 'pet'
                          ? '申請合法公益認養媒合'
                          : '預約專屬水底鏡頭觀賞';

                    return (
                      <article
                        key={target.id}
                        className="rounded-xl border border-slate-800 bg-[#10182A] p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#E5A93B]" />
                              <span className="truncate">{target.location}</span>
                            </span>
                            <span className="font-mono text-emerald-300 font-bold tabular-nums shrink-0">
                              {formatNtd(target.monthlyOrUnitFee)}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-base font-extrabold text-white">{target.name}</h3>
                            <p className="text-xs text-slate-400 mt-1">{target.subtitle}</p>
                          </div>

                          {/* Growth / Care / Water Quality Progress */}
                          <div className="space-y-1.5 p-3 rounded-lg bg-[#0B111E] border border-slate-800">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-semibold">
                                {target.progressCaption}
                              </span>
                              <span className="font-mono font-extrabold text-[#E5A93B] tabular-nums">
                                {target.progressPercent}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-[#E5A93B] rounded-full transition-all"
                                style={{ width: `${target.progressPercent}%` }}
                              />
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums pt-0.5">
                              已參與認養／守護 {target.adopterCount} 位 · 累計支持{' '}
                              {formatNtd(target.supportTotal)}
                            </div>
                          </div>

                          <ul className="space-y-1.5 text-xs text-slate-300">
                            {target.specLines.map((line, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() =>
                              openAdoptModal(target, primaryActionLabel, target.monthlyOrUnitFee)
                            }
                            className="w-full h-10 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                          >
                            {primaryActionLabel}
                          </button>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openAdoptModal(
                                  target,
                                  secondaryActionLabel,
                                  activeTab === 'pet' ? 0 : target.monthlyOrUnitFee
                                )
                              }
                              className="h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-bold cursor-pointer"
                            >
                              {secondaryActionLabel}
                            </button>
                            {onOpenLiveRoom && (
                              <button
                                type="button"
                                onClick={() => onOpenLiveRoom(target.roomId)}
                                className="h-9 px-2.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Video className="w-3.5 h-3.5" />
                                <span>看園區直播</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Recent Adoption / Care / VIP Visit Ledger */}
                <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#E5A93B]" />
                      <span>本館最新認養契作・愛心守護與探視紀錄（{currentLivingRecords.length} 筆）</span>
                    </h3>
                  </div>

                  {currentLivingRecords.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      尚無本館認養紀錄，歡迎點選上方標的立即體驗線上認養或視訊探視預約。
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-2 pr-3 font-bold">時間</th>
                            <th className="py-2 px-3 font-bold">參與會員</th>
                            <th className="py-2 px-3 font-bold">認養／守護標的</th>
                            <th className="py-2 px-3 font-bold">方案類型</th>
                            <th className="py-2 px-3 font-bold">掛牌／留言與宅配探視</th>
                            <th className="py-2 pl-3 font-bold text-right">支持金額</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {currentLivingRecords.map((rec) => (
                            <tr key={rec.id} className="hover:bg-slate-900/50">
                              <td className="py-2.5 pr-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                                {formatShortTime(rec.createdAt)}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-white whitespace-nowrap">
                                {rec.memberName}
                              </td>
                              <td className="py-2.5 px-3 text-slate-200 font-semibold">
                                {rec.targetName}
                              </td>
                              <td className="py-2.5 px-3 text-[#E5A93B] font-bold whitespace-nowrap">
                                {rec.actionType}
                              </td>
                              <td className="py-2.5 px-3 text-slate-300">
                                <div>{rec.plaqueOrNote || '—'}</div>
                                {rec.deliveryOrVisitInfo && (
                                  <div className="text-[11px] text-slate-400">
                                    {rec.deliveryOrVisitInfo}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 pl-3 text-right font-mono font-extrabold text-emerald-300 tabular-nums whitespace-nowrap">
                                {rec.amount > 0 ? formatNtd(rec.amount) : '公益免費媒合'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {/* Adoption / Sponsorship / VIP Video Visit Modal */}
      {adoptingTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAdoptingTarget(null)}
        >
          <form
            onSubmit={handleSubmitAdoption}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-[#10182A] border border-slate-700 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#E5A93B]">{adoptActionType}</div>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  {adoptingTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAdoptingTarget(null)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400">會員姓名／稱呼</span>
                  <input
                    type="text"
                    required
                    value={adoptMemberName}
                    onChange={(e) => setAdoptMemberName(e.target.value)}
                    placeholder="請輸入姓名"
                    className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400">聯絡手機</span>
                  <input
                    type="text"
                    value={adoptPhone}
                    onChange={(e) => setAdoptPhone(e.target.value)}
                    placeholder="09xx-xxx-xxx"
                    className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  認養契作／愛心贊助金額（NT$，公益認養媒合填 0）
                </span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={adoptAmount}
                  onChange={(e) => setAdoptAmount(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  {adoptingTarget.pavilion === 'botanical'
                    ? '專屬果樹／盆栽掛牌字樣'
                    : adoptingTarget.pavilion === 'pet'
                      ? '給毛孩的祝福或居家飼養環境說明'
                      : '珊瑚復育證書署名／錦鯉命名'}
                </span>
                <input
                  type="text"
                  value={adoptPlaqueNote}
                  onChange={(e) => setAdoptPlaqueNote(e.target.value)}
                  placeholder="例：王家幸福果樹／祝福平安健康長大"
                  className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  {adoptingTarget.pavilion === 'botanical'
                    ? '收成宅配地址／代養取件備註'
                    : '預約 VIP 視訊探視時段或現場互動時間'}
                </span>
                <input
                  type="text"
                  value={adoptDeliveryVisit}
                  onChange={(e) => setAdoptDeliveryVisit(e.target.value)}
                  placeholder={
                    adoptingTarget.pavilion === 'botanical'
                      ? '請填寫宅配縣市地址與方便收件時段'
                      : '例：本週六下午 15:00 視訊探視'
                  }
                  className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setAdoptingTarget(null)}
                className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 px-5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>送出登記並同步園區</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen On-Site QR Code Placard Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#10182A] border border-slate-700 p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">現場掃碼互動立牌</span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#E5A93B]">{activeMeta.title}</div>
              <div className="text-xs text-slate-400">
                現場路人與親友免登入掃碼即可進入直播間同步加油、點歌打賞或認養守護
              </div>
            </div>
            {qrDataUrl && (
              <div className="bg-white p-4 rounded-2xl inline-block mx-auto">
                <img src={qrDataUrl} alt="主題直播館掃碼 QR Code" className="w-60 h-60 block" />
              </div>
            )}
            <div className="font-mono text-sm font-extrabold text-white">{activeRoomId}</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>複製邀請連結</span>
              </button>
              {onOpenLiveRoom && (
                <button
                  type="button"
                  onClick={() => {
                    setShowQrModal(false);
                    onOpenLiveRoom(activeRoomId);
                  }}
                  className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>直接進入直播間</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shared Platform Livestream Replay Center Modal */}
      <SessionReplayCenter
        mode="modal"
        open={showReplayModal}
        onClose={() => setShowReplayModal(false)}
        defaultFilter="live_room"
      />
    </div>
  );
};
