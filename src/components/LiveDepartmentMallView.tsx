/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Film,
  LayoutGrid,
  Play,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Tv,
  Video,
  X,
} from 'lucide-react';
import mallHeroAtriumImg from '../assets/images/mall_hero_atrium_1796609464789.jpg';
import mallBeautyImg from '../assets/images/mall_booth_beauty_1796609463923.jpg';
import mallProduceImg from '../assets/images/mall_booth_produce_1796609464461.jpg';
import mallVipImg from '../assets/images/mall_booth_vip_concierge_1796609465083.jpg';
import salonScalpImg from '../assets/images/salon_scalp_spa_1796366604512.jpg';
import groceryImg from '../assets/images/ai_menu_grocery_1796300268736.jpg';
import breakfastImg from '../assets/images/breakfast_combo_hashbrown_1795852243942.jpg';
import tcmImg from '../assets/images/ai_menu_tcm_1796300269236.jpg';
import elderImg from '../assets/images/ai_menu_elder_care_1796300271405.jpg';
import {
  LightBoxLiveRoomView,
  type LiveRoomScenario,
} from './lightbox/LightBoxLiveRoomView';
import { InlineLightBoxVideoModal } from './lightbox/InlineLightBoxVideoModal';
import {
  MallYouTubeTheaterModal,
  type OrderReceiptInfo,
} from './mall/MallYouTubeTheaterModal';
import {
  MallPerformanceDashboardView,
  type MallAnalyticsSummaryClient,
} from './mall/MallPerformanceDashboardView';
import {
  BoothComplianceModal,
  getComplianceBadgeMeta,
  MallHqSupervisionPanel,
  type PublicMallBoothCompliance,
} from './mall/MallComplianceAndSupervisionViews';
import {
  StarlightLiveShowcaseWall,
  type ActiveIndependentLiveRoom,
} from './mall/StarlightLiveShowcaseWall';
import {
  LiveTutorialAcademyModal,
  type TutorialAcademyTab,
} from './tutorials/LiveTutorialAcademyModal';
import type { TutorialLessonId } from './tutorials/tutorialCurriculum';
import {
  listLightBoxMedia,
  type LightBoxMediaItem,
} from '../services/lightBoxMediaStore';
import { buildAuthHeaders } from '../services/confidentialApiClient';
import { OFFICIAL_SHARED_APP_URL } from '../services/rolePortalUrlService';
import { SessionReplayCenter } from './video/SessionReplayCenter';
import { PersonalMonthlyBundleModal } from './video/PersonalMonthlyBundleModal';
import {
  listSessionRecordings,
  subscribeSessionRecordings,
} from '../services/sessionRecordingStore';

export type MallFloorId = '1F' | '2F' | '3F' | '4F' | 'VIP';

export type MallCoverKey =
  | 'mall_beauty'
  | 'mall_salon'
  | 'mall_produce'
  | 'mall_grocery'
  | 'mall_breakfast'
  | 'mall_tcm'
  | 'mall_elder'
  | 'mall_vip';

export interface LiveMallBoothItem {
  boothId: string;
  roomId: string;
  floorId: MallFloorId;
  name: string;
  brandSubtitle: string;
  tagline: string;
  hostName: string;
  ownerCode: string;
  businessHours: string;
  coverKey: MallCoverKey;
  defaultScenario: LiveRoomScenario;
  signatureItem: {
    title: string;
    priceNtd: number;
    unitLabel: string;
    note: string;
  };
  highlights: string[];
  createdAt: string;
  isLive: boolean;
  liveParticipantCount: number;
  liveCohostCount: number;
  liveTitle?: string;
  liveHostName?: string;
  livePinnedProduct?: {
    id: string;
    title: string;
    price: number;
    note: string;
    orderCount: number;
  } | null;
  reservationCount: number;
  youtubeLive?: {
    videoId: string;
    streamTitle: string;
    channelLabel: string;
    enabled: boolean;
    updatedAt: string;
  } | null;
  totalOrders?: number;
  totalSalesNtd?: number;
  hostCommissionNtd?: number;
  compliance?: PublicMallBoothCompliance;
}

export interface LiveDepartmentMallViewProps {
  initialBoothId?: string;
  defaultDisplayName?: string;
  defaultOwnerCode?: string;
  onExit?: () => void;
  exitLabel?: string;
}

const COVER_IMAGE_MAP: Record<MallCoverKey, string> = {
  mall_beauty: mallBeautyImg,
  mall_salon: salonScalpImg,
  mall_produce: mallProduceImg,
  mall_grocery: groceryImg,
  mall_breakfast: breakfastImg,
  mall_tcm: tcmImg,
  mall_elder: elderImg,
  mall_vip: mallVipImg,
};

const FLOOR_DIRECTORY: Array<{
  id: 'ALL' | MallFloorId;
  navLabel: string;
  fullTitle: string;
  subtitle: string;
}> = [
  {
    id: 'ALL',
    navLabel: '全館總覽',
    fullTitle: '全館品牌專櫃導覽',
    subtitle: '精選美妝沙龍、產地蔬果、現做美食、樂齡照護與 VIP 私人採買室',
  },
  {
    id: '1F',
    navLabel: '1F 美妝美髮',
    fullTitle: '1F 美妝香氛・美髮沙龍館',
    subtitle: '櫃姐與沙龍設計師現場試質地、看髮況，1 對 1 視訊專業推薦',
  },
  {
    id: '2F',
    navLabel: '2F 產地嚴選',
    fullTitle: '2F 產地蔬果・茶葉精品館',
    subtitle: '台灣小農果園與阿里山名茶直送，現切試吃與茶湯色澤看得見',
  },
  {
    id: '3F',
    navLabel: '3F 美食輕食',
    fullTitle: '3F 晨光美食・手工輕食館',
    subtitle: '明廚實況直播出餐，支援門市自取與宅急便冷凍料理包團購',
  },
  {
    id: '4F',
    navLabel: '4F 養生照護',
    fullTitle: '4F 漢方養生・樂齡關懷館',
    subtitle: '0～100 歲全齡友善大字介面，支持親子三方同時視訊確認好物',
  },
  {
    id: 'VIP',
    navLabel: 'VIP 採買室',
    fullTitle: 'VIP 尊榮 1 對 1 私人採買室',
    subtitle: '企業送禮與高單價選品專屬視訊顧問，自動接通一對一細看實品',
  },
];

function isPrivatePreviewOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname.toLowerCase();
  return /^ais-dev-/.test(h) || h === 'localhost' || h === '127.0.0.1';
}

function getBoothDoorUrl(boothId: string, preferPublicOrigin: boolean): string {
  if (typeof window === 'undefined') return '';
  const base =
    preferPublicOrigin && isPrivatePreviewOrigin()
      ? OFFICIAL_SHARED_APP_URL
      : window.location.origin;
  return `${base}/?portal=mall&booth=${encodeURIComponent(boothId)}&openExternalBrowser=1`;
}

export const LiveDepartmentMallView: React.FC<LiveDepartmentMallViewProps> = ({
  initialBoothId = '',
  defaultDisplayName = '',
  defaultOwnerCode = '',
  onExit,
  exitLabel = '返回系統',
}) => {
  const [booths, setBooths] = useState<LiveMallBoothItem[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [youtubeLiveCount, setYoutubeLiveCount] = useState(0);
  const [totalViewers, setTotalViewers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Workspace Mode: Live Showcase Plaza vs Brand Directory vs Replay Archive vs Analytics vs HQ Supervision
  const [mallViewMode, setMallViewMode] = useState<
    'showcase' | 'directory' | 'replays' | 'analytics' | 'governance'
  >('showcase');
  const [recordingCount, setRecordingCount] = useState(0);
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [personalBundleOpen, setPersonalBundleOpen] = useState(false);

  useEffect(() => {
    const refreshRecCount = () => {
      void listSessionRecordings().then((rows) => setRecordingCount(rows.length));
    };
    refreshRecCount();
    return subscribeSessionRecordings(refreshRecCount);
  }, []);
  const [independentLiveRooms, setIndependentLiveRooms] = useState<ActiveIndependentLiveRoom[]>([]);
  const [activeIndependentRoom, setActiveIndependentRoom] =
    useState<ActiveIndependentLiveRoom | null>(null);
  const [analytics, setAnalytics] = useState<MallAnalyticsSummaryClient | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [complianceBooth, setComplianceBooth] = useState<LiveMallBoothItem | null>(null);

  // Navigation & Filters
  const [selectedFloor, setSelectedFloor] = useState<'ALL' | MallFloorId>('ALL');
  const [liveOnly, setLiveOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Booth Detail Modal (24H Showcase + QR + YouTube Binding + Quick Order + Reservation)
  const [activeBooth, setActiveBooth] = useState<LiveMallBoothItem | null>(null);
  const [activeYoutubeBooth, setActiveYoutubeBooth] = useState<LiveMallBoothItem | null>(null);
  const [boothQrDataUrl, setBoothQrDataUrl] = useState('');
  const [usePublicQrOrigin, setUsePublicQrOrigin] = useState(() => isPrivatePreviewOrigin());
  const [copiedDoorUrl, setCopiedDoorUrl] = useState(false);

  // Per-Booth YouTube Live Binding Form (inside Booth Detail Modal)
  const [ytUrlInput, setYtUrlInput] = useState('');
  const [ytTitleInput, setYtTitleInput] = useState('');
  const [ytEnabledInput, setYtEnabledInput] = useState(true);
  const [ytSaving, setYtSaving] = useState(false);
  const [ytMessage, setYtMessage] = useState<string | null>(null);
  const [ytError, setYtError] = useState<string | null>(null);

  // Per-Booth Direct Showcase Order Form (inside Booth Detail Modal)
  const [quickOrderOpen, setQuickOrderOpen] = useState(false);
  const [quickOrderQty, setQuickOrderQty] = useState(1);
  const [quickOrderName, setQuickOrderName] = useState(defaultDisplayName);
  const [quickOrderContact, setQuickOrderContact] = useState('');
  const [quickOrderRef, setQuickOrderRef] = useState(defaultOwnerCode);
  const [quickOrderSubmitting, setQuickOrderSubmitting] = useState(false);
  const [quickOrderReceipt, setQuickOrderReceipt] = useState<OrderReceiptInfo | null>(null);
  const [quickOrderError, setQuickOrderError] = useState<string | null>(null);

  // Off-Air 1-on-1 Video Consultation Reservation Form
  const [resName, setResName] = useState(defaultDisplayName);
  const [resContact, setResContact] = useState('');
  const [resTime, setResTime] = useState('今天 19:00 – 21:00');
  const [resTopic, setResTopic] = useState('');
  const [resSubmitting, setResSubmitting] = useState(false);
  const [resReceipt, setResReceipt] = useState<{
    reservationId: string;
    boothName: string;
    preferredTime: string;
  } | null>(null);
  const [resError, setResError] = useState<string | null>(null);

  // Playable LightBox Videos in 24H Off-Air Counter Showcase
  const [lightBoxVideos, setLightBoxVideos] = useState<LightBoxMediaItem[]>([]);
  const [playingVideo, setPlayingVideo] = useState<{ id: string; title: string } | null>(null);

  // Active Live Broadcast / Viewer / HQ Silent Supervisor Session launched directly from a Booth
  const [activeLiveSession, setActiveLiveSession] = useState<{
    mode: 'host' | 'viewer' | 'supervisor';
    booth: LiveMallBoothItem;
  } | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialLesson, setTutorialLesson] = useState<TutorialLessonId>('qrcode_mall');
  const [tutorialTab, setTutorialTab] = useState<TutorialAcademyTab>('interactive');

  // Apply / Register New Booth Modal
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [newFloor, setNewFloor] = useState<MallFloorId>('1F');
  const [newName, setNewName] = useState('');
  const [newHostName, setNewHostName] = useState(defaultDisplayName);
  const [newOwnerCode, setNewOwnerCode] = useState(defaultOwnerCode || 'A-00064');
  const [newTagline, setNewTagline] = useState('');
  const [newSigTitle, setNewSigTitle] = useState('');
  const [newSigPrice, setNewSigPrice] = useState('880');
  const [newHours, setNewHours] = useState('每日 10:00 – 21:00');
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const isDevPreview = useMemo(() => isPrivatePreviewOrigin(), []);

  const fetchMallAnalytics = useCallback(async (silent = false) => {
    if (!silent) setAnalyticsLoading(true);
    try {
      const res = await fetch(`/api/mall/analytics?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data?.ok && data.analytics) {
        setAnalytics(data.analytics as MallAnalyticsSummaryClient);
      }
    } catch {
      // ignore transient analytics fetch errors
    } finally {
      if (!silent) setAnalyticsLoading(false);
    }
  }, []);

  const fetchMallBooths = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/mall/booths?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || '無法載入專櫃名單');
      }
      const list = (data.booths || []) as LiveMallBoothItem[];
      setBooths(list);
      setLiveCount(Number(data.liveCount || 0));
      setYoutubeLiveCount(Number(data.youtubeLiveCount || 0));
      setTotalViewers(Number(data.totalViewers || 0));
      setLoadError(null);

      // Sync activeBooth & activeYoutubeBooth if currently open
      setActiveBooth((prev) => {
        if (!prev) return null;
        return list.find((b) => b.boothId === prev.boothId) || prev;
      });
      setActiveYoutubeBooth((prev) => {
        if (!prev) return null;
        return list.find((b) => b.boothId === prev.boothId) || prev;
      });
      // Also fetch active independent LightBox live rooms for the Showcase Plaza
      fetch(`/api/live/rooms?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((roomsPayload) => {
          if (roomsPayload?.ok && Array.isArray(roomsPayload.rooms)) {
            setIndependentLiveRooms(roomsPayload.rooms as ActiveIndependentLiveRoom[]);
          }
        })
        .catch(() => {});

      return list;
    } catch (err: any) {
      if (!silent) {
        setLoadError(err?.message || '無法連線至專櫃大廳服務，請稍後重試');
      }
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Initial load + real-time 8s status sync
  useEffect(() => {
    let mounted = true;
    void fetchMallAnalytics(true);
    void fetchMallBooths(false).then((list) => {
      if (!mounted || !initialBoothId) return;
      const target = list.find((b) => b.boothId.toUpperCase() === initialBoothId.trim().toUpperCase());
      if (target) {
        setSelectedFloor(target.floorId);
        setActiveBooth(target);
      }
    });
    const timer = window.setInterval(() => {
      if (!activeLiveSession) {
        void fetchMallBooths(true);
      }
    }, 8000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [activeLiveSession, fetchMallAnalytics, fetchMallBooths, initialBoothId]);

  // Load real LightBox recorded videos for 24H showcase playback
  useEffect(() => {
    let alive = true;
    listLightBoxMedia()
      .then((items) => {
        if (!alive) return;
        setLightBoxVideos(items.filter((i) => i.kind === 'video').slice(0, 6));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Generate QR code for selected booth's fixed door URL
  const activeDoorUrl = useMemo(() => {
    if (!activeBooth) return '';
    return getBoothDoorUrl(activeBooth.boothId, usePublicQrOrigin);
  }, [activeBooth, usePublicQrOrigin]);

  useEffect(() => {
    if (!activeDoorUrl) {
      setBoothQrDataUrl('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(activeDoorUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0E0F12', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setBoothQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activeDoorUrl]);

  const filteredBooths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return booths.filter((b) => {
      if (selectedFloor !== 'ALL' && b.floorId !== selectedFloor) return false;
      if (liveOnly && !b.isLive && !b.youtubeLive?.enabled) return false;
      if (q) {
        const hay = `${b.boothId} ${b.name} ${b.tagline} ${b.hostName} ${b.signatureItem.title} ${b.ownerCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [booths, liveOnly, searchQuery, selectedFloor]);

  const currentFloorMeta = useMemo(
    () => FLOOR_DIRECTORY.find((f) => f.id === selectedFloor) || FLOOR_DIRECTORY[0],
    [selectedFloor]
  );

  const openBoothDetail = (booth: LiveMallBoothItem) => {
    setActiveBooth(booth);
    setResReceipt(null);
    setResError(null);
    setResTopic(`想看「${booth.signatureItem.title}」實拍細節`);
    setCopiedDoorUrl(false);
    setYtUrlInput(
      booth.youtubeLive?.videoId
        ? `https://www.youtube.com/watch?v=${booth.youtubeLive.videoId}`
        : ''
    );
    setYtTitleInput(booth.youtubeLive?.streamTitle || `${booth.name} YouTube 公開同步直播`);
    setYtEnabledInput(booth.youtubeLive ? booth.youtubeLive.enabled : true);
    setYtMessage(null);
    setYtError(null);
    setQuickOrderOpen(false);
    setQuickOrderQty(1);
    setQuickOrderReceipt(null);
    setQuickOrderError(null);
  };

  const handleSaveBoothYouTube = async (e: React.FormEvent, clear = false) => {
    e.preventDefault();
    if (!activeBooth || ytSaving) return;
    setYtSaving(true);
    setYtMessage(null);
    setYtError(null);
    try {
      const res = await fetch(
        `/api/mall/booths/${encodeURIComponent(activeBooth.boothId)}/youtube`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(
            clear
              ? { clear: true }
              : {
                  youtubeUrlOrId: ytUrlInput.trim(),
                  streamTitle: ytTitleInput.trim(),
                  enabled: ytEnabledInput,
                }
          ),
        }
      );
      const data = await res.json();
      if (res.status === 401) {
        setYtError('綁定 YouTube 直播需先登入總部管理員或店長帳號。');
        return;
      }
      if (!res.ok || !data?.ok) {
        setYtError(data?.error || '儲存 YouTube 直播失敗');
        return;
      }
      if (Array.isArray(data.booths)) {
        const list = data.booths as LiveMallBoothItem[];
        setBooths(list);
        setLiveCount(Number(data.liveCount || 0));
        setYoutubeLiveCount(Number(data.youtubeLiveCount || 0));
        setTotalViewers(Number(data.totalViewers || 0));
        const refreshed = list.find((b) => b.boothId === activeBooth.boothId);
        if (refreshed) setActiveBooth(refreshed);
      }
      if (data.analytics) {
        setAnalytics(data.analytics as MallAnalyticsSummaryClient);
      }
      if (clear) {
        setYtUrlInput('');
        setYtMessage('已解除本專櫃的 YouTube 直播綁定');
      } else {
        setYtMessage('已成功綁定 YouTube 直播，全館專櫃卡已同步更新！');
      }
    } catch {
      setYtError('網路連線異常，請稍後再試');
    } finally {
      setYtSaving(false);
    }
  };

  const handleSubmitQuickOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooth || quickOrderSubmitting) return;
    setQuickOrderSubmitting(true);
    setQuickOrderError(null);
    try {
      const res = await fetch(
        `/api/mall/booths/${encodeURIComponent(activeBooth.boothId)}/orders`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: activeBooth.isLive
              ? 'webrtc_live'
              : activeBooth.youtubeLive?.enabled
              ? 'youtube_live'
              : 'showcase',
            itemTitle: activeBooth.signatureItem.title,
            unitPriceNtd: activeBooth.signatureItem.priceNtd,
            quantity: quickOrderQty,
            customerName: quickOrderName.trim(),
            contactInfo: quickOrderContact.trim(),
            referrerCode: quickOrderRef.trim().toUpperCase(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setQuickOrderError(data?.error || '送出訂單失敗');
        return;
      }
      setQuickOrderReceipt({
        orderId: data.order.orderId,
        boothName: data.order.boothName,
        itemTitle: data.order.itemTitle,
        quantity: data.order.quantity,
        amountNtd: data.order.amountNtd,
        hostCommissionNtd: data.order.hostCommissionNtd,
        referrerBonusNtd: data.order.referrerBonusNtd,
        platformFeeNtd: data.order.platformFeeNtd,
      });
      setQuickOrderContact('');
      if (Array.isArray(data.booths)) {
        const list = data.booths as LiveMallBoothItem[];
        setBooths(list);
        setLiveCount(Number(data.liveCount || 0));
        setYoutubeLiveCount(Number(data.youtubeLiveCount || 0));
        const refreshed = list.find((b) => b.boothId === activeBooth.boothId);
        if (refreshed) setActiveBooth(refreshed);
      }
      if (data.analytics) {
        setAnalytics(data.analytics as MallAnalyticsSummaryClient);
      }
    } catch {
      setQuickOrderError('網路連線異常，請稍後再試');
    } finally {
      setQuickOrderSubmitting(false);
    }
  };

  const handleCopyDoorUrl = async () => {
    if (!activeDoorUrl) return;
    try {
      await navigator.clipboard.writeText(activeDoorUrl);
      setCopiedDoorUrl(true);
      setTimeout(() => setCopiedDoorUrl(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSubmitReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooth || resSubmitting) return;
    setResSubmitting(true);
    setResError(null);
    try {
      const res = await fetch(`/api/mall/booths/${encodeURIComponent(activeBooth.boothId)}/reserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: resName.trim(),
          contactInfo: resContact.trim(),
          preferredTime: resTime.trim(),
          topic: resTopic.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setResError(data?.error || '送出預約失敗，請檢查欄位');
      } else {
        setResReceipt({
          reservationId: data.reservation.reservationId,
          boothName: data.reservation.boothName,
          preferredTime: data.reservation.preferredTime,
        });
        setResContact('');
        void fetchMallBooths(true);
      }
    } catch {
      setResError('網路連線異常，請稍後再試');
    } finally {
      setResSubmitting(false);
    }
  };

  const handleCreateBooth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (applySubmitting) return;
    setApplySubmitting(true);
    setApplyError(null);
    try {
      const res = await fetch('/api/mall/booths', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          floorId: newFloor,
          name: newName.trim(),
          hostName: newHostName.trim(),
          ownerCode: newOwnerCode.trim(),
          tagline: newTagline.trim(),
          signatureTitle: newSigTitle.trim(),
          signaturePrice: Number(newSigPrice) || 680,
          businessHours: newHours.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setApplyError(data?.error || '建立專櫃失敗');
        return;
      }
      if (Array.isArray(data.booths)) {
        setBooths(data.booths);
        setLiveCount(Number(data.liveCount || 0));
        setTotalViewers(Number(data.totalViewers || 0));
      } else {
        void fetchMallBooths(true);
      }
      setApplyModalOpen(false);
      setNewName('');
      setNewTagline('');
      setNewSigTitle('');
      setSelectedFloor(newFloor);
      if (data.booth) {
        const createdItem = (data.booths || []).find(
          (b: LiveMallBoothItem) => b.boothId === data.booth.boothId
        );
        if (createdItem) {
          setComplianceBooth(createdItem);
        }
      }
    } catch {
      setApplyError('無法送出申請，請稍後再試');
    } finally {
      setApplySubmitting(false);
    }
  };

  // If user entered an Independent LightBox Live Room directly from the Showcase Plaza
  if (activeIndependentRoom) {
    return (
      <div className="min-h-[100dvh] h-[100dvh] bg-[#0B0C0E] text-[#F3F4F6] flex flex-col overflow-hidden">
        <LightBoxLiveRoomView
          initialRoomId={activeIndependentRoom.roomId}
          presetTitle={activeIndependentRoom.title}
          defaultDisplayName={defaultDisplayName || '星光貴賓'}
          onExit={() => {
            setActiveIndependentRoom(null);
            void fetchMallBooths(true);
          }}
          exitLabel="返回星光直播櫥窗牆"
        />
      </div>
    );
  }

  // If user entered a Booth's Live Broadcast / 2-Way Video / HQ Silent Supervision Room, render it full-screen
  if (activeLiveSession) {
    const { mode, booth } = activeLiveSession;
    return (
      <div className="min-h-[100dvh] h-[100dvh] bg-[#0B0C0E] text-[#F3F4F6] flex flex-col overflow-hidden">
        <LightBoxLiveRoomView
          initialRoomId={mode !== 'host' ? booth.roomId : ''}
          presetRoomId={mode === 'host' ? booth.roomId : ''}
          presetTitle={`${booth.floorId} ${booth.name}`}
          presetScenario={booth.defaultScenario}
          supervisorMode={mode === 'supervisor'}
          mallBoothId={booth.boothId}
          mallOwnerCode={booth.ownerCode}
          presetProduct={{
            title: booth.signatureItem.title,
            price: booth.signatureItem.priceNtd,
            note: booth.signatureItem.note,
            imageUrl: COVER_IMAGE_MAP[booth.coverKey],
          }}
          defaultDisplayName={
            mode === 'host'
              ? booth.hostName
              : mode === 'supervisor'
              ? '總部督導員'
              : defaultDisplayName || '專櫃貴賓'
          }
          onExit={() => {
            setActiveLiveSession(null);
            void fetchMallBooths(true);
          }}
          exitLabel={
            mode === 'supervisor'
              ? `結束靜默巡房（${booth.boothId}）`
              : `返回百貨大廳（${booth.boothId}）`
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E0F12] text-[#F4F1EA] flex flex-col selection:bg-[#D4A553] selection:text-[#0E0F12]">
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="sticky top-0 z-40 bg-[#0E0F12]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand wordmark (single line) */}
          <div className="flex items-center gap-3 shrink-0">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                aria-label={exitLabel}
                className="w-9 h-9 rounded-lg border border-white/15 text-[#E5E0D5] hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedFloor('ALL');
                setLiveOnly(false);
              }}
              className="font-serif text-lg sm:text-xl font-bold tracking-wide text-[#F4F1EA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              雲端星光百貨
            </button>
          </div>

          {/* Zone 2: Floor directory links (clean single-line typography) */}
          <nav
            aria-label="百貨樓層導覽"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#B8B2A6]"
          >
            {FLOOR_DIRECTORY.slice(1).map((floor) => {
              const active = selectedFloor === floor.id;
              return (
                <button
                  key={floor.id}
                  type="button"
                  onClick={() => setSelectedFloor(floor.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#F4F1EA] border-[#D4A553] font-semibold'
                      : 'border-transparent hover:text-[#F4F1EA]'
                  }`}
                >
                  {floor.navLabel}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setApplyError(null);
                setApplyModalOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>申請專櫃進駐</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Section 1: Architectural Department Store Atrium Hero */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
            <div className="relative rounded-2xl overflow-hidden bg-[#16181D] border border-white/10 aspect-[16/10] sm:aspect-[21/9]">
              <img
                src={mallHeroAtriumImg}
                alt="雲端星光百貨挑高中庭與各樓層直播專櫃"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12]/95 via-[#0E0F12]/55 to-[#0E0F12]/20 flex flex-col justify-end p-6 sm:p-10 lg:p-12">
                <div className="max-w-2xl space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#D4A553] font-medium">
                    <span>線上直播專賣百貨大廳</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#E5E0D5]">
                      全館 {booths.length} 間品牌專櫃
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#F4F1EA]">
                      {liveCount > 0 || youtubeLiveCount > 0
                        ? `此刻 ${liveCount + youtubeLiveCount} 櫃直播中${
                            youtubeLiveCount > 0 ? `（含 ${youtubeLiveCount} 櫃 YouTube 公開直播）` : ''
                          }`
                        : '24H 櫥窗開放 · 支援 YouTube 公開直播＆1 對 1 視訊看貨'}
                    </span>
                  </div>
                  <h1 className="font-serif text-2xl sm:text-4xl lg:text-[42px] font-bold text-white leading-tight [text-wrap:balance]">
                    把百貨公司專櫃搬到雲端，隨時面對面實拍挑好物
                  </h1>
                  <p className="text-sm sm:text-base text-[#D6D1C7] leading-relaxed max-w-xl">
                    支援 YouTube 千人公開直播引流＋內建 1080p 低延遲 1 對 1 視訊看貨；每筆專櫃成交即時寫入業績、櫃長分潤與獎金帳本。
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const liveBooth = booths.find((b) => b.isLive);
                        const ytBooth = booths.find((b) => b.youtubeLive?.enabled);
                        if (liveBooth) {
                          setActiveLiveSession({ mode: 'viewer', booth: liveBooth });
                        } else if (ytBooth) {
                          setActiveYoutubeBooth(ytBooth);
                        } else {
                          setMallViewMode('directory');
                          const el = document.getElementById('mall-counter-directory');
                          el?.scrollIntoView({ behavior: 'smooth' });
                        }
                      }}
                      className="px-5 py-2.5 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2"
                    >
                      <Radio className="w-4 h-4" />
                      <span>
                        {liveCount > 0 || youtubeLiveCount > 0
                          ? '立即進入直播專櫃'
                          : '開始逛各樓層專櫃'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMallViewMode('analytics');
                        void fetchMallAnalytics(false);
                        const el = document.getElementById('mall-counter-directory');
                        el?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-[#F4F1EA] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2"
                    >
                      <TrendingUp className="w-4 h-4 text-[#D4A553]" />
                      <span>直播業績與獎金看板</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMallViewMode('replays');
                        document
                          .getElementById('mall-counter-directory')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-4 py-2.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/50 text-emerald-100 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2"
                    >
                      <Film className="w-4 h-4 text-emerald-300" />
                      <span>
                        錄影回放專區{recordingCount > 0 ? ` (${recordingCount})` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPersonalBundleOpen(true)}
                      className="px-4 py-2.5 rounded-lg bg-[#D4A553] hover:bg-[#e5b864] text-[#0B0C0E] text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2 shadow-sm"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>個人月租合購（會議＋單向直播）</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTutorialLesson('qrcode_mall');
                        setTutorialTab('interactive');
                        setTutorialOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-[#F4F1EA] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2"
                    >
                      <BookOpen className="w-4 h-4 text-[#D4A553]" />
                      <span>直播教學影片中心</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Workspace Mode Switcher + Floor Directory OR Live Sales & Bonus Dashboard */}
        <section
          id="mall-counter-directory"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8"
        >
          {/* Segmented Workspace Switch: Live Showcase Plaza vs Brand Directory vs Analytics vs Governance */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#16181D] border border-white/10 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setMallViewMode('showcase')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  mallViewMode === 'showcase'
                    ? 'bg-[#D4A553] text-[#0E0F12]'
                    : 'text-[#B8B2A6] hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>即時直播櫥窗牆</span>
              </button>
              <button
                type="button"
                onClick={() => setMallViewMode('directory')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  mallViewMode === 'directory'
                    ? 'bg-[#D4A553] text-[#0E0F12]'
                    : 'text-[#B8B2A6] hover:text-white'
                }`}
              >
                <Store className="w-4 h-4" />
                <span>樓層專櫃目錄</span>
              </button>
              <button
                type="button"
                onClick={() => setMallViewMode('replays')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  mallViewMode === 'replays'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-[#B8B2A6] hover:text-white'
                }`}
              >
                <Film className="w-4 h-4" />
                <span>錄影回放專區</span>
                {recordingCount > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      mallViewMode === 'replays' ? 'text-slate-950/80' : 'text-emerald-400'
                    }`}
                  >
                    ({recordingCount})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMallViewMode('analytics');
                  void fetchMallAnalytics(false);
                }}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  mallViewMode === 'analytics'
                    ? 'bg-[#D4A553] text-[#0E0F12]'
                    : 'text-[#B8B2A6] hover:text-white'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>業績與獎金看板</span>
                {analytics && analytics.totals.totalOrders > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      mallViewMode === 'analytics' ? 'text-[#0E0F12]/80' : 'text-[#D4A553]'
                    }`}
                  >
                    ({analytics.totals.totalOrders})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMallViewMode('governance')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  mallViewMode === 'governance'
                    ? 'bg-[#D4A553] text-[#0E0F12]'
                    : 'text-[#B8B2A6] hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>合約培訓與總部督導台</span>
              </button>
            </div>

            {analytics && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#A59F93]">
                <span>
                  全館累計成交{' '}
                  <strong className="text-[#D4A553]">
                    NT$ {analytics.totals.totalSalesNtd.toLocaleString()}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  YouTube 綁定{' '}
                  <strong className="text-[#F4F1EA]">
                    {analytics.totals.activeYoutubeBooths} 櫃
                  </strong>
                </span>
              </div>
            )}
          </div>

          {mallViewMode === 'replays' ? (
            <div className="rounded-2xl border border-white/10 bg-[#121620]">
              <SessionReplayCenter mode="embedded" defaultFilter="shopping_live" />
            </div>
          ) : mallViewMode === 'governance' ? (
            <MallHqSupervisionPanel
              onSilentWatchBooth={(govBooth) => {
                const matched = booths.find(
                  (b) => b.boothId.toUpperCase() === govBooth.boothId.toUpperCase()
                );
                if (matched) {
                  setActiveLiveSession({ mode: 'supervisor', booth: matched });
                  return;
                }
                setActiveLiveSession({
                  mode: 'supervisor',
                  booth: {
                    boothId: govBooth.boothId,
                    roomId: govBooth.roomId,
                    floorId: (govBooth.floorId as MallFloorId) || '1F',
                    name: govBooth.name,
                    brandSubtitle: '總部督導巡房',
                    tagline: '',
                    hostName: govBooth.hostName || '櫃長',
                    ownerCode: govBooth.ownerCode || '',
                    businessHours: '',
                    coverKey: 'mall_beauty',
                    defaultScenario: 'live_commerce',
                    signatureItem: { title: '', priceNtd: 0, unitLabel: '', note: '' },
                    highlights: [],
                    createdAt: new Date().toISOString(),
                    isLive: true,
                    liveParticipantCount: govBooth.liveParticipantCount || 1,
                    liveCohostCount: 0,
                    reservationCount: 0,
                    compliance: govBooth.compliance,
                  },
                });
              }}
              onBoothsChanged={() => {
                void fetchMallBooths(true);
              }}
              onOpenTutorialManager={() => {
                setTutorialLesson('qrcode_mall');
                setTutorialTab('hq_manage');
                setTutorialOpen(true);
              }}
            />
          ) : mallViewMode === 'analytics' ? (
            <MallPerformanceDashboardView
              analytics={analytics}
              loading={analyticsLoading}
              onRefresh={() => {
                void fetchMallAnalytics(false);
                void fetchMallBooths(true);
              }}
              onAnalyticsUpdated={(next) => setAnalytics(next)}
              onSelectBooth={(boothId) => {
                const target = booths.find(
                  (b) => b.boothId.toUpperCase() === boothId.toUpperCase()
                );
                if (target) {
                  openBoothDetail(target);
                }
              }}
            />
          ) : mallViewMode === 'showcase' ? (
            <StarlightLiveShowcaseWall
              booths={booths}
              independentRooms={independentLiveRooms}
              coverImageMap={COVER_IMAGE_MAP}
              defaultDisplayName={defaultDisplayName}
              defaultOwnerCode={defaultOwnerCode}
              loading={loading}
              onRefresh={() => {
                void fetchMallBooths(false);
                void fetchMallAnalytics(true);
              }}
              onEnterBoothLive={(booth, mode) => {
                setActiveLiveSession({ mode, booth });
              }}
              onEnterIndependentRoom={(room) => {
                setActiveIndependentRoom(room);
              }}
              onOpenBoothDetail={(booth) => {
                openBoothDetail(booth);
              }}
              onOrderCompleted={({ booths: nextBooths, liveCount: nextLive, youtubeLiveCount: nextYt, analytics: nextAnalytics }) => {
                if (nextBooths) setBooths(nextBooths);
                if (typeof nextLive === 'number') setLiveCount(nextLive);
                if (typeof nextYt === 'number') setYoutubeLiveCount(nextYt);
                if (nextAnalytics) setAnalytics(nextAnalytics);
              }}
            />
          ) : (
            <>
              {/* Directory Heading & Controls */}
              <div className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#F4F1EA]">
                      {currentFloorMeta.fullTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#A59F93] mt-1">
                      {currentFloorMeta.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 sm:flex-initial sm:w-64">
                      <Search className="w-4 h-4 text-[#8E887C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜尋專櫃名稱、櫃號或商品..."
                        className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs sm:text-sm text-[#F4F1EA] placeholder:text-[#7E786E]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchMallBooths(false)}
                      title="重新偵測各專櫃開播狀態"
                      className="h-10 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2128] border border-white/10 text-xs text-[#D6D1C7] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>同步亮燈狀態</span>
                    </button>
                  </div>
                </div>

                {/* Floor Segmented Bar (mobile + desktop unified) & Live-Only Switch */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                  <div className="flex items-center gap-1 p-1 bg-[#16181D] border border-white/10 rounded-lg overflow-x-auto max-w-full">
                    {FLOOR_DIRECTORY.map((fl) => {
                      const active = selectedFloor === fl.id;
                      const floorLiveCount =
                        fl.id === 'ALL'
                          ? liveCount + youtubeLiveCount
                          : booths.filter(
                              (b) => b.floorId === fl.id && (b.isLive || b.youtubeLive?.enabled)
                            ).length;
                      return (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() => setSelectedFloor(fl.id)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                            active
                              ? 'bg-[#D4A553] text-[#0E0F12] font-semibold'
                              : 'text-[#B8B2A6] hover:text-white'
                          }`}
                        >
                          <span>{fl.navLabel}</span>
                          {floorLiveCount > 0 && (
                            <span
                              className={`font-mono text-[10px] tabular-nums ${
                                active ? 'text-[#0E0F12]' : 'text-rose-400'
                              }`}
                            >
                              ({floorLiveCount} LIVE)
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#16181D] border border-white/10 rounded-lg shrink-0">
                    <button
                      type="button"
                      onClick={() => setLiveOnly(false)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        !liveOnly
                          ? 'bg-white/15 text-white font-semibold'
                          : 'text-[#A59F93] hover:text-white'
                      }`}
                    >
                      全部專櫃
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveOnly(true)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        liveOnly
                          ? 'bg-rose-600 text-white font-semibold'
                          : 'text-[#A59F93] hover:text-white'
                      }`}
                    >
                      僅看直播中（{liveCount + youtubeLiveCount}）
                    </button>
                  </div>
                </div>
              </div>

              {loadError && (
                <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-3">
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchMallBooths(false)}
                    className="px-3 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    重試
                  </button>
                </div>
              )}

              {/* Counter Grid: 3 columns desktop / 2 tablet / 1 mobile */}
              {filteredBooths.length === 0 ? (
                <div className="py-16 text-center rounded-2xl bg-[#16181D] border border-white/10 space-y-3">
                  <Store className="w-8 h-8 text-[#D4A553] mx-auto" />
                  <div className="text-base font-semibold text-[#F4F1EA]">
                    {liveOnly
                      ? '目前此樓層尚未有專櫃開燈或綁定 YouTube 直播'
                      : '找不到符合條件的品牌專櫃'}
                  </div>
                  <p className="text-xs sm:text-sm text-[#A59F93]">
                    {liveOnly
                      ? '您可以先切換「全部專櫃」逛 24H 櫥窗，或在專櫃詳情中綁定 YouTube 直播網址／開啟視訊直播！'
                      : '請清除搜尋關鍵字或切換其他樓層瀏覽。'}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setLiveOnly(false);
                        setSearchQuery('');
                        setSelectedFloor('ALL');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#D4A553] text-[#0E0F12] text-xs font-bold cursor-pointer"
                    >
                      顯示全館專櫃
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredBooths.map((booth) => {
                    const coverSrc = COVER_IMAGE_MAP[booth.coverKey] || mallBeautyImg;
                    const hasYoutubeLive = Boolean(
                      booth.youtubeLive?.enabled && booth.youtubeLive.videoId
                    );
                    return (
                      <article
                        key={booth.boothId}
                        className="group rounded-2xl overflow-hidden bg-[#16181D] border border-white/10 hover:border-[#D4A553]/50 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col"
                      >
                        {/* 4:3 Counter Showcase Photo */}
                        <button
                          type="button"
                          onClick={() =>
                            hasYoutubeLive ? setActiveYoutubeBooth(booth) : openBoothDetail(booth)
                          }
                          className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E0F12] text-left cursor-pointer"
                        >
                          <img
                            src={coverSrc}
                            alt={`${booth.floorId} ${booth.name}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                          {/* Real-time LIVE signals ONLY when actual WebRTC or YouTube stream is active */}
                          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                            {booth.isLive && (
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-bold shadow-md">
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                <span>LIVE 視訊中</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {booth.liveParticipantCount} 人
                                </span>
                              </div>
                            )}
                            {hasYoutubeLive && (
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/80 border border-rose-500/70 text-rose-300 text-xs font-bold shadow-md">
                                <Tv className="w-3.5 h-3.5 text-rose-400" />
                                <span>YouTube 直播</span>
                              </div>
                            )}
                          </div>

                          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-xs text-white/90">
                            <span className="font-mono tabular-nums font-semibold">
                              {booth.floorId} · {booth.boothId}
                            </span>
                            <span className="truncate text-white/80">{booth.hostName}</span>
                          </div>
                        </button>

                        {/* Uniform Card Body */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div className="space-y-2">
                            {/* Clean Unboxed Metadata */}
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#A59F93]">
                              <span>{booth.floorId}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{booth.ownerCode}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {booth.isLive
                                  ? '1 對 1 視訊中'
                                  : hasYoutubeLive
                                  ? 'YouTube 公開直播中'
                                  : '24H 櫥窗展示'}
                              </span>
                              {(booth.totalSalesNtd || 0) > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums text-[#D4A553]">
                                    業績 NT$ {(booth.totalSalesNtd || 0).toLocaleString()}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="text-base font-semibold text-[#F4F1EA] leading-snug">
                              {booth.name}
                            </h3>
                            <p className="text-xs text-[#B8B2A6] leading-relaxed line-clamp-2">
                              {booth.tagline}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-white/10 space-y-3">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-xs text-[#D6D1C7] truncate">
                                {booth.livePinnedProduct?.title || booth.signatureItem.title}
                              </span>
                              <span className="font-mono tabular-nums text-sm font-bold text-[#D4A553] whitespace-nowrap shrink-0">
                                NT${' '}
                                {(
                                  booth.livePinnedProduct?.price ?? booth.signatureItem.priceNtd
                                ).toLocaleString()}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              {hasYoutubeLive ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveYoutubeBooth(booth)}
                                  className="h-10 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Tv className="w-3.5 h-3.5" />
                                  <span>看 YT 直播下單</span>
                                </button>
                              ) : booth.isLive ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveLiveSession({ mode: 'viewer', booth })
                                  }
                                  className="h-10 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Radio className="w-3.5 h-3.5" />
                                  <span>進入直播專櫃</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openBoothDetail(booth)}
                                  className="h-10 px-3 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Store className="w-3.5 h-3.5" />
                                  <span>逛專櫃櫥窗</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  if (hasYoutubeLive || booth.isLive) {
                                    openBoothDetail(booth);
                                  } else if (
                                    booth.compliance &&
                                    booth.compliance.status !== 'approved'
                                  ) {
                                    setComplianceBooth(booth);
                                  } else {
                                    setActiveLiveSession({ mode: 'host', booth });
                                  }
                                }}
                                className="h-10 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[#E5E0D5] text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                              >
                                {hasYoutubeLive || booth.isLive ? (
                                  <Store className="w-3.5 h-3.5 text-[#D4A553]" />
                                ) : booth.compliance && booth.compliance.status !== 'approved' ? (
                                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                ) : (
                                  <Video className="w-3.5 h-3.5 text-[#D4A553]" />
                                )}
                                <span>
                                  {hasYoutubeLive || booth.isLive
                                    ? '專櫃與綁定'
                                    : booth.compliance && booth.compliance.status !== 'approved'
                                    ? getComplianceBadgeMeta(booth.compliance.status).label
                                    : '櫃長開燈開播'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 3: Concise Department Store Service Charter */}
        <section className="border-t border-white/10 bg-[#121419]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#D4A553]">01</div>
              <h3 className="text-sm font-semibold text-[#F4F1EA]">開燈即時看・關燈不打烊</h3>
              <p className="text-xs text-[#A59F93] leading-relaxed">
                專櫃人員開啟鏡頭後全館即時亮起 LIVE 營業中紅燈；下播時自動呈現光匣實拍影片與 1 對 1 視訊預約表單。
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#D4A553]">02</div>
              <h3 className="text-sm font-semibold text-[#F4F1EA]">固定專櫃門牌 QR Code</h3>
              <p className="text-xs text-[#A59F93] leading-relaxed">
                每間品牌專櫃擁有固定網址與專屬櫃號，可印在名片、實體櫃位或 LINE 群組，客人掃碼直達您的專屬專櫃。
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#D4A553]">03</div>
              <h3 className="text-sm font-semibold text-[#F4F1EA]">營業店與會員體系無縫歸戶</h3>
              <p className="text-xs text-[#A59F93] leading-relaxed">
                每個專櫃皆綁定營業店編號或會員編號，為第二階段購物袋結帳與單軌轉雙軌分潤清算預留完整串接結構。
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#0E0F12] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7E786E]">
          <span>雲端星光百貨 · 線上直播專賣專櫃大廳</span>
          <span>支援 0～100 歲免登入掃碼逛街與 1 對 1 雙向視訊諮詢</span>
        </div>
      </footer>

      {/* Counter Detail & 24H Off-Air Showcase Modal */}
      {activeBooth && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeBooth.name} 專櫃詳情`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-[#16181D] border border-white/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#A59F93]">
                  <span className="font-mono text-[#D4A553] font-bold">
                    {activeBooth.floorId} · {activeBooth.boothId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBooth.hostName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBooth.businessHours}</span>
                </div>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-[#F4F1EA] truncate mt-0.5">
                  {activeBooth.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveBooth(null)}
                aria-label="關閉專櫃視窗"
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 text-[#F4F1EA] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Showcase Imagery, Flagship Product & Playable LightBox Videos */}
              <div className="lg:col-span-7 space-y-5">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#0E0F12]">
                  <img
                    src={COVER_IMAGE_MAP[activeBooth.coverKey] || mallBeautyImg}
                    alt={activeBooth.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {activeBooth.isLive && (
                    <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-rose-600 text-white text-xs font-bold">
                      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                      <span>LIVE 營業中 · {activeBooth.liveParticipantCount} 人在線</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-sm text-[#D6D1C7] leading-relaxed">{activeBooth.tagline}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A59F93]">
                    {activeBooth.highlights.map((h, i) => (
                      <span key={h} className="inline-flex items-center gap-1.5">
                        {i > 0 && <span aria-hidden="true">·</span>}
                        <span>{h}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Flagship Signature Item + Direct Order Module */}
                <div className="p-4 rounded-xl bg-[#0E0F12] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#D4A553] font-semibold">本櫃主打實拍商品</span>
                    {(activeBooth.totalOrders || 0) > 0 && (
                      <span className="text-[11px] font-mono tabular-nums text-[#8E887C]">
                        累計 {activeBooth.totalOrders} 單 · NT${' '}
                        {(activeBooth.totalSalesNtd || 0).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="text-base font-semibold text-[#F4F1EA]">
                      {activeBooth.signatureItem.title}
                    </div>
                    <div className="font-mono tabular-nums text-lg font-bold text-[#D4A553] whitespace-nowrap">
                      NT$ {activeBooth.signatureItem.priceNtd.toLocaleString()}
                    </div>
                  </div>
                  <p className="text-xs text-[#A59F93] leading-relaxed">
                    {activeBooth.signatureItem.note}
                  </p>

                  {quickOrderReceipt ? (
                    <div className="rounded-lg bg-emerald-950/50 border border-emerald-500/40 p-3 text-xs text-emerald-200 space-y-1 font-mono tabular-nums">
                      <div className="font-bold inline-flex items-center gap-1.5 text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>下單完成 · 單號 {quickOrderReceipt.orderId}</span>
                      </div>
                      <div>
                        成交 NT$ {quickOrderReceipt.amountNtd.toLocaleString()} · 櫃長分潤 NT${' '}
                        {quickOrderReceipt.hostCommissionNtd.toLocaleString()}
                      </div>
                    </div>
                  ) : quickOrderOpen ? (
                    <form
                      onSubmit={handleSubmitQuickOrder}
                      className="pt-2 border-t border-white/10 space-y-2.5"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={quickOrderName}
                          onChange={(e) => setQuickOrderName(e.target.value)}
                          placeholder="訂購人姓名"
                          className="h-9 px-2.5 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={quickOrderContact}
                          onChange={(e) => setQuickOrderContact(e.target.value)}
                          placeholder="手機或 LINE"
                          className="h-9 px-2.5 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={quickOrderQty}
                          onChange={(e) =>
                            setQuickOrderQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                          }
                          aria-label="購買數量"
                          className="h-9 px-2.5 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono tabular-nums text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={quickOrderRef}
                        onChange={(e) => setQuickOrderRef(e.target.value.toUpperCase())}
                        placeholder="推薦人會員編號（選填，自動計算推薦獎金）"
                        className="w-full h-9 px-2.5 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono text-white"
                      />
                      {quickOrderError && (
                        <div className="text-xs text-rose-400">{quickOrderError}</div>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQuickOrderOpen(false)}
                          className="h-9 px-3 rounded-lg bg-white/5 text-xs text-[#A59F93] cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          disabled={quickOrderSubmitting}
                          className="flex-1 h-9 rounded-lg bg-[#D4A553] hover:bg-[#C39341] disabled:opacity-50 text-[#0E0F12] text-xs font-extrabold cursor-pointer"
                        >
                          {quickOrderSubmitting
                            ? '建單入帳中...'
                            : `確認下單 NT$ ${(
                                activeBooth.signatureItem.priceNtd * quickOrderQty
                              ).toLocaleString()}`}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setQuickOrderOpen(true)}
                      className="w-full h-9 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[#F4F1EA] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-[#D4A553]" />
                      <span>立即下單購買（自動計入本櫃業績與獎金）</span>
                    </button>
                  )}
                </div>

                {/* 24H Playable LightBox Videos (if any recorded in this browser's LightBox library) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#E5E0D5]">
                      24H 光匣實拍影片櫥窗（下播時段也能看實物影片）
                    </h3>
                    <span className="text-[11px] text-[#8E887C] font-mono tabular-nums">
                      {lightBoxVideos.length} 支實拍影片
                    </span>
                  </div>
                  {lightBoxVideos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      {lightBoxVideos.slice(0, 4).map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() =>
                            setPlayingVideo({ id: vid.id, title: vid.name || activeBooth.name })
                          }
                          className="group relative aspect-video rounded-lg overflow-hidden bg-[#0E0F12] border border-white/10 hover:border-[#D4A553] text-left cursor-pointer"
                        >
                          {vid.thumbnailDataUrl ? (
                            <img
                              src={vid.thumbnailDataUrl}
                              alt={vid.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#8E887C] text-xs">
                              光匣實拍影片
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/45 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                            <span className="w-9 h-9 rounded-full bg-[#D4A553] text-[#0E0F12] flex items-center justify-center shadow-lg">
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </span>
                          </div>
                          <div className="absolute bottom-1.5 left-2 right-2 text-[11px] text-white truncate">
                            {vid.name}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#0E0F12] border border-white/10 text-xs text-[#8E887C]">
                      您目前尚未於「光匣相機」錄製商品短片；未來用光匣錄影後，短片會自動出現在此 24H 櫥窗供客人隨時點擊播放。
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBooth(null);
                      setReplayModalOpen(true);
                    }}
                    className="w-full h-10 px-3.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/50 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Film className="w-4 h-4 text-emerald-300" />
                    <span>
                      開啟購物直播間錄影回放專區{recordingCount > 0 ? ` (${recordingCount} 部)` : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Right 5 cols: Enter Live / Host Broadcast + Fixed QR Door + 1-on-1 Appointment */}
              <div className="lg:col-span-5 space-y-5">
                {/* Primary Live Actions */}
                <div className="space-y-2.5">
                  {activeBooth.youtubeLive?.enabled && activeBooth.youtubeLive.videoId && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeBooth;
                        setActiveBooth(null);
                        setActiveYoutubeBooth(target);
                      }}
                      className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Tv className="w-4 h-4" />
                      <span>開啟 YouTube 直播劇院＆現場下單</span>
                    </button>
                  )}

                  {activeBooth.isLive ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeBooth;
                        setActiveBooth(null);
                        setActiveLiveSession({ mode: 'viewer', booth: target });
                      }}
                      className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Radio className="w-4 h-4" />
                      <span>立即進入直播間＆1 對 1 視訊看貨</span>
                    </button>
                  ) : !activeBooth.youtubeLive?.enabled ? (
                    <div className="p-3.5 rounded-xl bg-[#0E0F12] border border-white/10 text-xs text-[#B8B2A6]">
                      本專櫃目前為 <strong className="text-[#F4F1EA]">24H 櫥窗展示中</strong>，您可立即下單、預約 1 對 1 視訊看貨，或綁定 YouTube 直播引流。
                    </div>
                  ) : null}

                  {activeBooth.compliance && activeBooth.compliance.status !== 'approved' ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeBooth;
                        setActiveBooth(null);
                        setComplianceBooth(target);
                      }}
                      className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0E0F12] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        前往完成簽約／培訓認證（目前：
                        {getComplianceBadgeMeta(activeBooth.compliance.status).label}）
                      </span>
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          const target = activeBooth;
                          setActiveBooth(null);
                          setActiveLiveSession({ mode: 'host', booth: target });
                        }}
                        className="w-full h-11 rounded-xl bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <Video className="w-4 h-4" />
                        <span>我是櫃長：開啟 1080p 低延遲視訊直播</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = activeBooth;
                          setActiveBooth(null);
                          setComplianceBooth(target);
                        }}
                        className="w-full h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[#B8B2A6] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>檢視簽約規範、培訓成績與總部認證紀錄</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Host YouTube Live Stream Binding Card */}
                <form
                  onSubmit={(e) => void handleSaveBoothYouTube(e, false)}
                  className="p-4 rounded-xl bg-[#0E0F12] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                      <Tv className="w-4 h-4 text-rose-400" />
                      <span>綁定 YouTube 公開直播</span>
                    </div>
                    <span className="text-[11px] text-[#8E887C]">千人觀看免費引流</span>
                  </div>
                  <input
                    type="text"
                    value={ytUrlInput}
                    onChange={(e) => setYtUrlInput(e.target.value)}
                    placeholder="貼上 YouTube 直播網址或 11 碼影片 ID"
                    className="w-full h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    value={ytTitleInput}
                    onChange={(e) => setYtTitleInput(e.target.value)}
                    placeholder="劇院顯示標題（選填）"
                    className="w-full h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                  />
                  <label className="flex items-center justify-between text-xs text-[#B8B2A6] cursor-pointer">
                    <span>於全館專櫃卡亮起「YouTube 直播」燈號</span>
                    <input
                      type="checkbox"
                      checked={ytEnabledInput}
                      onChange={(e) => setYtEnabledInput(e.target.checked)}
                      className="w-4 h-4 accent-[#D4A553] cursor-pointer"
                    />
                  </label>
                  {ytError && <div className="text-xs text-rose-400">{ytError}</div>}
                  {ytMessage && <div className="text-xs text-emerald-400">{ytMessage}</div>}
                  <div className="flex items-center gap-2 pt-0.5">
                    {activeBooth.youtubeLive?.videoId && (
                      <button
                        type="button"
                        disabled={ytSaving}
                        onClick={(e) => void handleSaveBoothYouTube(e, true)}
                        className="h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-rose-300 cursor-pointer shrink-0"
                      >
                        解除綁定
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={ytSaving}
                      className="flex-1 h-9 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[#F4F1EA] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {ytSaving ? '驗證並儲存中...' : '儲存 YouTube 直播連結'}
                    </button>
                  </div>
                </form>

                {/* Fixed Counter Door QR Code */}
                <div className="p-4 rounded-xl bg-[#0E0F12] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#D4A553]" />
                      <span>專櫃固定門牌 QR Code</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#A59F93]">
                      {activeBooth.roomId}
                    </span>
                  </div>

                  {isDevPreview && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200 bg-amber-950/50 border border-amber-500/40 rounded-lg px-2.5 py-2">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>已自動切為公開正式站網址（防手機 403）</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setUsePublicQrOrigin((v) => !v)}
                        className="underline text-amber-300 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        {usePublicQrOrigin ? '改本機' : '改公開站'}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-3.5">
                    <div className="bg-white rounded-lg p-2 shrink-0">
                      {boothQrDataUrl ? (
                        <img
                          src={boothQrDataUrl}
                          alt={`${activeBooth.boothId} 專櫃門牌 QR Code`}
                          className="w-24 h-24 block"
                        />
                      ) : (
                        <div className="w-24 h-24 bg-slate-100" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-2 flex-1">
                      <p className="text-[11px] text-[#A59F93] leading-relaxed">
                        印在名片或傳至 LINE 群組，客人掃碼免登入直達本專櫃（開播看直播、休息看櫥窗）。
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyDoorUrl}
                        className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-[#F4F1EA] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedDoorUrl ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedDoorUrl ? '已複製門牌網址' : '複製專櫃連結'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 24H Off-Air 1-on-1 Video Consultation Reservation Form */}
                <div className="p-4 rounded-xl bg-[#0E0F12] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F4F1EA] inline-flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-[#D4A553]" />
                      <span>預約 1 對 1 視訊看貨</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[#8E887C]">
                      已預約 {activeBooth.reservationCount} 筆
                    </span>
                  </div>

                  {resReceipt ? (
                    <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 space-y-1">
                      <div className="font-bold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>預約成功 · 單號 {resReceipt.reservationId}</span>
                      </div>
                      <p className="text-emerald-100/80">
                        已通知「{resReceipt.boothName}」，專員將於「{resReceipt.preferredTime}」與您聯繫開啟 1 對 1 視訊。
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitReservation} className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={resName}
                          onChange={(e) => setResName(e.target.value)}
                          placeholder="您的稱呼"
                          className="h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={resContact}
                          onChange={(e) => setResContact(e.target.value)}
                          placeholder="手機或 LINE ID"
                          className="h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={resTime}
                        onChange={(e) => setResTime(e.target.value)}
                        placeholder="方便視訊時段（例如：今晚 8 點）"
                        className="w-full h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                      />
                      <input
                        type="text"
                        value={resTopic}
                        onChange={(e) => setResTopic(e.target.value)}
                        placeholder="想看的商品或詢問事項"
                        className="w-full h-9 px-3 rounded-lg bg-[#16181D] border border-white/10 focus:border-[#D4A553] focus:outline-none text-xs text-white"
                      />
                      {resError && <div className="text-xs text-rose-400">{resError}</div>}
                      <button
                        type="submit"
                        disabled={resSubmitting}
                        className="w-full h-9 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[#F4F1EA] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {resSubmitting ? '送出預約中...' : '送出 1 對 1 視訊看貨預約'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Apply / Open Brand Counter Modal */}
      {applyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="申請品牌專櫃進駐"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#16181D] border border-white/15 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#F4F1EA]">
                  申請線上直播專櫃進駐
                </h2>
                <p className="text-xs text-[#A59F93] mt-0.5">
                  立即配發固定專櫃門牌、QR Code 與專屬直播室，上架後馬上可開燈開播
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                aria-label="關閉視窗"
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBooth} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">進駐樓層</span>
                  <select
                    value={newFloor}
                    onChange={(e) => setNewFloor(e.target.value as MallFloorId)}
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs text-white focus:border-[#D4A553] focus:outline-none"
                  >
                    <option value="1F">1F 美妝香氛・美髮沙龍</option>
                    <option value="2F">2F 產地蔬果・茶葉精品</option>
                    <option value="3F">3F 晨光美食・手工輕食</option>
                    <option value="4F">4F 漢方養生・樂齡關懷</option>
                    <option value="VIP">VIP 1 對 1 私人採買室</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">歸屬營業店／會員編號</span>
                  <input
                    type="text"
                    value={newOwnerCode}
                    onChange={(e) => setNewOwnerCode(e.target.value.toUpperCase())}
                    placeholder="例如 S-TAIPEI-01 或 A-00064"
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs font-mono text-white focus:border-[#D4A553] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#D6D1C7]">專櫃品牌名稱（必填）</span>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：阿公手工花生糖專賣櫃"
                  className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-sm text-white focus:border-[#D4A553] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">櫃長／主理人稱呼</span>
                  <input
                    type="text"
                    value={newHostName}
                    onChange={(e) => setNewHostName(e.target.value)}
                    placeholder="例如：陳店長"
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs text-white focus:border-[#D4A553] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">預計營業時間</span>
                  <input
                    type="text"
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs text-white focus:border-[#D4A553] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#D6D1C7]">專櫃特色簡介</span>
                <input
                  type="text"
                  value={newTagline}
                  onChange={(e) => setNewTagline(e.target.value)}
                  placeholder="例如：每日現炒手工拌糖，現場實拍試吃並提供禮盒宅配"
                  className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs text-white focus:border-[#D4A553] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">招牌主打商品</span>
                  <input
                    type="text"
                    value={newSigTitle}
                    onChange={(e) => setNewSigTitle(e.target.value)}
                    placeholder="例如：招牌古早味花生糖禮盒"
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs text-white focus:border-[#D4A553] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D6D1C7]">售價 (NT$)</span>
                  <input
                    type="number"
                    min={0}
                    value={newSigPrice}
                    onChange={(e) => setNewSigPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#0E0F12] border border-white/15 text-xs font-mono text-white focus:border-[#D4A553] focus:outline-none"
                  />
                </label>
              </div>

              {applyError && (
                <div className="text-xs text-rose-400 font-medium">{applyError}</div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="h-10 px-4 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#D6D1C7] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={applySubmitting}
                  className="h-10 px-5 rounded-lg bg-[#D4A553] hover:bg-[#C39341] text-[#0E0F12] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {applySubmitting ? '建立專櫃中...' : '立即成立專屬專櫃'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* YouTube Live Theater & Live Checkout Modal */}
      {activeYoutubeBooth && (
        <MallYouTubeTheaterModal
          booth={{
            boothId: activeYoutubeBooth.boothId,
            roomId: activeYoutubeBooth.roomId,
            floorId: activeYoutubeBooth.floorId,
            name: activeYoutubeBooth.name,
            hostName: activeYoutubeBooth.hostName,
            businessHours: activeYoutubeBooth.businessHours,
            isLive: activeYoutubeBooth.isLive,
            totalOrders: activeYoutubeBooth.totalOrders || 0,
            totalSalesNtd: activeYoutubeBooth.totalSalesNtd || 0,
            signatureItem: activeYoutubeBooth.signatureItem,
            youtubeLive: activeYoutubeBooth.youtubeLive || null,
          }}
          defaultDisplayName={defaultDisplayName}
          defaultReferrerCode={defaultOwnerCode}
          hostCommissionRatePct={analytics?.config.hostCommissionRatePct ?? 12}
          referrerBonusRatePct={analytics?.config.referrerBonusRatePct ?? 5}
          onClose={() => setActiveYoutubeBooth(null)}
          onSwitchToWebRtc={() => {
            const target = activeYoutubeBooth;
            setActiveYoutubeBooth(null);
            setActiveLiveSession({
              mode: target.isLive ? 'viewer' : 'host',
              booth: target,
            });
          }}
          onOrderRecorded={({ booths: nextBooths, analytics: nextAnalytics }) => {
            if (Array.isArray(nextBooths)) {
              const list = nextBooths as LiveMallBoothItem[];
              setBooths(list);
              const updated = list.find((b) => b.boothId === activeYoutubeBooth.boothId);
              if (updated) setActiveYoutubeBooth(updated);
            } else {
              void fetchMallBooths(true);
            }
            if (nextAnalytics) {
              setAnalytics(nextAnalytics as MallAnalyticsSummaryClient);
            } else {
              void fetchMallAnalytics(true);
            }
          }}
        />
      )}

      {/* 3-Gate Mall Contract, Training Exam & HQ Approval Modal */}
      {complianceBooth && (
        <BoothComplianceModal
          booth={{
            boothId: complianceBooth.boothId,
            name: complianceBooth.name,
            hostName: complianceBooth.hostName,
            compliance: complianceBooth.compliance || {
              status: 'pending_contract',
              contractSigned: false,
              contractNumber: '',
              contractSignerName: '',
              trainingCompleted: false,
              trainingScore: 0,
              warningCount: 0,
            },
          }}
          onClose={() => setComplianceBooth(null)}
          onUpdated={() => {
            void fetchMallBooths(true);
          }}
          onOpenTutorialAcademy={() => {
            setTutorialLesson('qrcode_mall');
            setTutorialTab('interactive');
            setTutorialOpen(true);
          }}
        />
      )}

      {/* Inline Video Playback Modal for 24H Off-Air Counter Showcase */}
      {playingVideo && (
        <InlineLightBoxVideoModal
          videoMediaId={playingVideo.id}
          title={playingVideo.title}
          onClose={() => setPlayingVideo(null)}
        />
      )}

      <LiveTutorialAcademyModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        initialLessonId={tutorialLesson}
        initialTab={tutorialTab}
      />
      <SessionReplayCenter
        mode="modal"
        open={replayModalOpen}
        onClose={() => setReplayModalOpen(false)}
        defaultFilter="shopping_live"
      />
      <PersonalMonthlyBundleModal
        open={personalBundleOpen}
        onClose={() => setPersonalBundleOpen(false)}
      />
    </div>
  );
};
