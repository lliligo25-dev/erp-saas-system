/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import type { LivePinnedProduct, LiveRoomScenario } from './liveRoomHub.ts';
import { listActiveLiveRooms } from './liveRoomHub.ts';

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

export interface MallSignatureItem {
  title: string;
  priceNtd: number;
  unitLabel: string;
  note: string;
}

export interface MallBoothRecord {
  boothId: string;
  roomId: string;
  floorId: MallFloorId;
  name: string;
  brandSubtitle: string;
  tagline: string;
  hostName: string;
  ownerCode: string; // Store ID (S-TAIPEI-01) or Member MID (A-00008)
  businessHours: string;
  coverKey: MallCoverKey;
  defaultScenario: LiveRoomScenario;
  signatureItem: MallSignatureItem;
  highlights: string[];
  createdAt: string;
}

export interface MallBoothReservation {
  reservationId: string;
  boothId: string;
  boothName: string;
  customerName: string;
  contactInfo: string;
  topic: string;
  preferredTime: string;
  createdAt: string;
}

export interface BoothYouTubeLiveConfig {
  videoId: string;
  streamTitle: string;
  channelLabel: string;
  enabled: boolean;
  updatedAt: string;
}

export type MallOrderSource = 'youtube_live' | 'webrtc_live' | 'showcase';

export interface MallSalesOrder {
  orderId: string;
  boothId: string;
  boothName: string;
  floorId: MallFloorId;
  source: MallOrderSource;
  itemTitle: string;
  unitPriceNtd: number;
  quantity: number;
  amountNtd: number;
  customerName: string;
  contactInfo: string;
  referrerCode: string;
  platformFeeNtd: number;
  hostCommissionNtd: number;
  referrerBonusNtd: number;
  netBoothPayoutNtd: number;
  createdAt: string;
}

export interface PublicMallSalesOrder extends Omit<MallSalesOrder, 'contactInfo'> {
  contactMasked: string;
}

export interface MallMonetizationConfig {
  platformFeeRatePct: number;
  hostCommissionRatePct: number;
  referrerBonusRatePct: number;
  monthlyTargetNtd: number;
  targetBonusNtd: number;
  youtubeChannelName: string;
  youtubeSubscribers: number;
  youtubeWatchHours365d: number;
  updatedAt: string;
}

export interface BoothPerformanceRow {
  boothId: string;
  name: string;
  floorId: MallFloorId;
  hostName: string;
  youtubeActive: boolean;
  webrtcLive: boolean;
  orderCount: number;
  totalSalesNtd: number;
  hostCommissionNtd: number;
  platformFeeNtd: number;
  referrerBonusNtd: number;
  targetReached: boolean;
  milestoneBonusNtd: number;
}

export interface MallAnalyticsSummary {
  config: MallMonetizationConfig;
  totals: {
    totalSalesNtd: number;
    totalOrders: number;
    youtubeOrders: number;
    youtubeSalesNtd: number;
    totalPlatformFeeNtd: number;
    totalHostCommissionNtd: number;
    totalReferrerBonusNtd: number;
    totalMilestoneBonusNtd: number;
    activeYoutubeBooths: number;
  };
  yppProgress: {
    tier1SubsTarget: number;
    tier1HoursTarget: number;
    tier2SubsTarget: number;
    tier2HoursTarget: number;
    tier1SubsPct: number;
    tier1HoursPct: number;
    tier2SubsPct: number;
    tier2HoursPct: number;
    tier1Unlocked: boolean;
    tier2Unlocked: boolean;
  };
  boothLeaderboard: BoothPerformanceRow[];
  recentOrders: PublicMallSalesOrder[];
}

export type MallComplianceStatus =
  | 'pending_contract'
  | 'pending_training'
  | 'pending_hq'
  | 'approved'
  | 'suspended';

export interface MallBoothComplianceRecord {
  boothId: string;
  status: MallComplianceStatus;
  contractSigned: boolean;
  contractNumber: string;
  contractSignerName: string;
  contractBusinessRefMasked: string;
  contractSignedAt?: string;
  contractVersion: string;
  trainingCompleted: boolean;
  trainingScore: number;
  trainingPassedAt?: string;
  trainingModulesCompleted: string[];
  hqApprovedAt?: string;
  hqApprovedBy?: string;
  suspensionReason?: string;
  warningCount: number;
  lastWarningAt?: string;
  updatedAt: string;
}

export interface PublicMallBoothCompliance {
  status: MallComplianceStatus;
  contractSigned: boolean;
  contractNumber: string;
  contractSignerName: string;
  contractSignedAt?: string;
  trainingCompleted: boolean;
  trainingScore: number;
  trainingPassedAt?: string;
  hqApprovedAt?: string;
  hqApprovedBy?: string;
  suspensionReason?: string;
  warningCount: number;
  lastWarningAt?: string;
}

export interface MallSupervisionLogEntry {
  logId: string;
  boothId: string;
  boothName: string;
  action:
    | 'contract_signed'
    | 'training_passed'
    | 'hq_approved'
    | 'hq_suspended'
    | 'hq_restored'
    | 'hq_warning'
    | 'hq_force_end';
  actorName: string;
  detail: string;
  createdAt: string;
}

export interface LiveMallBoothView extends MallBoothRecord {
  isLive: boolean;
  liveParticipantCount: number;
  liveCohostCount: number;
  liveTitle?: string;
  liveHostName?: string;
  livePinnedProduct?: LivePinnedProduct | null;
  liveStartedAt?: string;
  reservationCount: number;
  youtubeLive: BoothYouTubeLiveConfig | null;
  totalOrders: number;
  totalSalesNtd: number;
  hostCommissionNtd: number;
  compliance: PublicMallBoothCompliance;
}

interface PersistedMallState {
  customBooths: MallBoothRecord[];
  reservations: MallBoothReservation[];
  boothYoutubeMap?: Record<string, BoothYouTubeLiveConfig>;
  orders?: MallSalesOrder[];
  monetizationConfig?: Partial<MallMonetizationConfig>;
  complianceMap?: Record<string, MallBoothComplianceRecord>;
  supervisionLogs?: MallSupervisionLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.erp-server-data');
const DATA_FILE = path.join(DATA_DIR, 'live-mall-booths.json');

const ALLOWED_FLOORS = new Set<MallFloorId>(['1F', '2F', '3F', '4F', 'VIP']);
const ALLOWED_COVERS = new Set<MallCoverKey>([
  'mall_beauty',
  'mall_salon',
  'mall_produce',
  'mall_grocery',
  'mall_breakfast',
  'mall_tcm',
  'mall_elder',
  'mall_vip',
]);

const DEFAULT_FLAGSHIP_BOOTHS: MallBoothRecord[] = [
  {
    boothId: 'B-101',
    roomId: 'MALL-B101',
    floorId: '1F',
    name: '晨露植萃香氛美妝專櫃',
    brandSubtitle: 'Botanical Skincare & Fragrance',
    tagline: '現場試色試質地，櫃姐 1 對 1 視訊膚質諮詢與禮盒包裝展示',
    hostName: '林雅婷 美容顧問',
    ownerCode: 'S-TAIPEI-01',
    businessHours: '每日 10:00 – 22:00',
    coverKey: 'mall_beauty',
    defaultScenario: 'live_commerce',
    signatureItem: {
      title: '琥珀植萃修護精華 50ml 典藏組',
      priceNtd: 1680,
      unitLabel: '組',
      note: '直播專櫃限定加贈旅行小瓶組，支援 1 對 1 看瓶身批號',
    },
    highlights: ['現場實拍質地吸收度', '專櫃禮盒客製代寫卡片', '推薦會員自動歸戶'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-102',
    roomId: 'MALL-B102',
    floorId: '1F',
    name: '絲韻韓系沙龍頭皮養護櫃',
    brandSubtitle: 'Hair Salon & Scalp Spa',
    tagline: '設計師線上看髮況推薦洗護與造型預約，同步展示沙龍實拍作品',
    hostName: '陳柏翰 藝術總監',
    ownerCode: 'S-TAIPEI-01',
    businessHours: '週二至週日 11:00 – 21:00',
    coverKey: 'mall_salon',
    defaultScenario: 'personal_shop',
    signatureItem: {
      title: '極致柔順角蛋白居家護髮禮盒',
      priceNtd: 1280,
      unitLabel: '盒',
      note: '可連麥請設計師評估髮質，再決定購買與門市預約時段',
    },
    highlights: ['設計師 1 對 1 視訊健檢', '沙龍門市直發正品', '光匣實拍前後對照'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-201',
    roomId: 'MALL-B201',
    floorId: '2F',
    name: '寶島果園＆阿里山茶精品櫃',
    brandSubtitle: 'Taiwan Orchard & Alpine Tea',
    tagline: '產地直送當季紅心芭樂、愛文芒果與高海拔烏龍，現切現泡直播看得到',
    hostName: '張國華 產地選品長',
    ownerCode: 'S-TAICHUNG-01',
    businessHours: '每日 09:00 – 21:30',
    coverKey: 'mall_produce',
    defaultScenario: 'live_commerce',
    signatureItem: {
      title: '阿里山春茶金罐＋荔枝野花蜜禮盒',
      priceNtd: 1450,
      unitLabel: '組',
      note: '現泡看茶湯色澤，專櫃下單產地當日低溫封箱出貨',
    },
    highlights: ['當季鮮果現切甜度實測', '產地直送零中間加價', '企業送禮大宗接單'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-202',
    roomId: 'MALL-B202',
    floorId: '2F',
    name: '嚴選產銷履歷南北雜貨櫃',
    brandSubtitle: 'Traceable Pantry & Grocery',
    tagline: '家庭常備安心乾貨、手工釀造醬料與小農穀物，批號來源現場開箱',
    hostName: '黃淑芬 資深櫃長',
    ownerCode: 'S-KAOHSIUNG-01',
    businessHours: '每日 09:30 – 21:00',
    coverKey: 'mall_grocery',
    defaultScenario: 'live_commerce',
    signatureItem: {
      title: '黑豆古法純釀蔭油三入家庭組',
      priceNtd: 690,
      unitLabel: '組',
      note: '專櫃料理示範與保存期限實拍，買滿兩組免運宅配',
    },
    highlights: ['光匣浮水印產地溯源', '家庭團購 +1 喊單統計', '每週精選小農試吃'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-301',
    roomId: 'MALL-B301',
    floorId: '3F',
    name: '晨光現做早午餐美食專櫃',
    brandSubtitle: 'Artisanal Brunch & Kitchen',
    tagline: '鐵板酥皮蛋餅、鮮奶茶與冷凍宅配料理包，廚房實況直播現煎出爐',
    hostName: '王志明 主廚店長',
    ownerCode: 'S-TAIPEI-01',
    businessHours: '每日 06:00 – 14:00',
    coverKey: 'mall_breakfast',
    defaultScenario: 'live_commerce',
    signatureItem: {
      title: '招牌手工酥皮蛋餅冷凍分享包（10片）',
      priceNtd: 390,
      unitLabel: '包',
      note: '直播現場示範 3 分鐘免解凍煎出酥脆口感',
    },
    highlights: ['明廚實況安心看得見', '支援門市自取與宅配', '早餐店 POS 菜單同步'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-401',
    roomId: 'MALL-B401',
    floorId: '4F',
    name: '草本漢方養生調理專櫃',
    brandSubtitle: 'Herbal Wellness & Care',
    tagline: '四季養生茶飲、溫補藥膳包與居家舒壓指南，調理師面對面耐心解答',
    hostName: '吳明德 養生調理師',
    ownerCode: 'EDU-TAIPEI-01',
    businessHours: '每日 10:00 – 20:30',
    coverKey: 'mall_tcm',
    defaultScenario: 'personal_shop',
    signatureItem: {
      title: '四季元氣漢方養生茶禮盒（30包）',
      priceNtd: 980,
      unitLabel: '盒',
      note: '可申請語音或視訊連麥，依作息挑選合適茶包配方',
    },
    highlights: ['藥材原貌高畫質近拍', '1 對 1 語音／視訊諮詢', '長輩友善清晰字體'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-402',
    roomId: 'MALL-B402',
    floorId: '4F',
    name: '全齡樂齡輔具＆暖心關懷櫃',
    brandSubtitle: 'Senior Care & Family Support',
    tagline: '銀髮居家安全好物、照護教學與親友遠距視訊示範，0～100 歲都能安心逛',
    hostName: '李佩蓉 樂齡照護專員',
    ownerCode: 'EDU-GLOBAL-01',
    businessHours: '每日 09:00 – 20:00',
    coverKey: 'mall_elder',
    defaultScenario: 'elder_care',
    signatureItem: {
      title: '居家防滑夜間感應扶手照護組',
      priceNtd: 1580,
      unitLabel: '組',
      note: '專員現場示範安裝方式，子女與長輩可同時三方視訊確認',
    },
    highlights: ['支援三方親子同時連麥', '免登入掃碼即刻接通', '專人耐心操作教學'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    boothId: 'B-VIP1',
    roomId: 'MALL-BVIP1',
    floorId: 'VIP',
    name: 'VIP 尊榮 1 對 1 私人採買室',
    brandSubtitle: 'Private Concierge Shopping',
    tagline: '專人一對一帶看高單價精品、企業贈禮與專案採購，專屬隱密視訊選品體驗',
    hostName: '林執行總監 專屬顧問',
    ownerCode: 'A-00008',
    businessHours: '預約制 · 每日 10:00 – 22:00',
    coverKey: 'mall_vip',
    defaultScenario: 'personal_shop',
    signatureItem: {
      title: '企業 VIP 年度客製禮品專案選品',
      priceNtd: 3800,
      unitLabel: '套起',
      note: '一對一即時近拍細節、報價與出貨排程確認',
    },
    highlights: ['自動接通 1 對 1 視訊', '高解析細節實拍驗貨', '總部專人全程售後'],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Strictly validates and extracts an 11-character YouTube Video / Live ID from
 * an allowlisted YouTube URL or bare ID string. Never allows arbitrary URLs or HTML.
 */
export function extractSafeYouTubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

    let candidate = '';
    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v') || '';
    } else {
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (
        segs.length >= 2 &&
        (segs[0] === 'live' || segs[0] === 'embed' || segs[0] === 'shorts' || segs[0] === 'v')
      ) {
        candidate = segs[1] || '';
      }
    }
    return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function maskContactInfo(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '***';
  if (clean.length <= 4) return `${clean.slice(0, 1)}***`;
  if (clean.length <= 7) return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
  return `${clean.slice(0, 4)}***${clean.slice(-3)}`;
}

const DEFAULT_MONETIZATION_CONFIG: MallMonetizationConfig = {
  platformFeeRatePct: 8,
  hostCommissionRatePct: 12,
  referrerBonusRatePct: 5,
  monthlyTargetNtd: 100000,
  targetBonusNtd: 8000,
  youtubeChannelName: '雲端星光百貨官方直播頻道',
  youtubeSubscribers: 0,
  youtubeWatchHours365d: 0,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

export interface MallTrainingQuestionPublic {
  id: string;
  question: string;
  options: string[];
}

const MALL_TRAINING_BANK: Array<MallTrainingQuestionPublic & { correctIndex: number }> = [
  {
    id: 'Q1',
    question: '在雲端星光百貨直播介紹保健、美妝或食品時，下列哪一項話術符合公司合規標準？',
    options: [
      '宣稱產品三天保證根治慢性病與神奇療效',
      '如實展示成分、產地與使用方式，絕不誇大醫療療效',
      '直接保證買到一定賺錢、絕無任何風險',
    ],
    correctIndex: 1,
  },
  {
    id: 'Q2',
    question: '直播帶貨收到顧客「+1 喊單」與預約諮詢時，專櫃主理人應如何處理？',
    options: [
      '引導顧客走公司系統專櫃下單，確保業績分潤與售後保障透明可查',
      '請顧客私下轉帳到個人私人帳號以逃避平台紀錄',
      '收到款項後不必開立訂單紀錄',
    ],
    correctIndex: 0,
  },
  {
    id: 'Q3',
    question: '面對 60 歲以上長輩或家庭顧客連麥諮詢時，哪一項服務態度最正確？',
    options: [
      '催促長輩立刻刷卡高價商品，不給考慮時間',
      '清楚放慢語速、實拍商品細節並確認規格與退換貨權益後再下單',
      '不讓長輩提問直接關掉麥克風',
    ],
    correctIndex: 1,
  },
  {
    id: 'Q4',
    question: '若公司總部督導在巡房時發送「黃牌合規提醒」，櫃長應如何配合？',
    options: [
      '無視提醒繼續使用爭議話術',
      '立即修正直播內容或下架爭議商品，並配合總部稽核指示',
      '立刻要求觀眾轉移到未授權的私人帳號',
    ],
    correctIndex: 1,
  },
  {
    id: 'Q5',
    question: '關於「光匣會員自主直播」與「雲端星光百貨專櫃直播」的權責區別，何者正確？',
    options: [
      '兩者完全沒有差別，百貨專櫃不需要簽約也不受監督',
      '百貨專櫃代表公司品牌形象，必須完成簽約、教育培訓與總部核准並受公司監督',
      '百貨專櫃可以任意販售未經申報的違禁品',
    ],
    correctIndex: 1,
  },
];

export const MALL_TRAINING_PUBLIC_QUESTIONS: MallTrainingQuestionPublic[] = MALL_TRAINING_BANK.map(
  ({ id, question, options }) => ({ id, question, options })
);

const FLAGSHIP_BOOTH_IDS = new Set(DEFAULT_FLAGSHIP_BOOTHS.map((b) => b.boothId.toUpperCase()));

class LiveMallStore {
  private customBooths: MallBoothRecord[] = [];
  private reservations: MallBoothReservation[] = [];
  private boothYoutubeMap: Record<string, BoothYouTubeLiveConfig> = {};
  private orders: MallSalesOrder[] = [];
  private monetizationConfig: MallMonetizationConfig = { ...DEFAULT_MONETIZATION_CONFIG };
  private complianceMap: Record<string, MallBoothComplianceRecord> = {};
  private supervisionLogs: MallSupervisionLogEntry[] = [];

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Partial<PersistedMallState>;
      if (Array.isArray(parsed.customBooths)) {
        this.customBooths = parsed.customBooths.slice(0, 60);
      }
      if (Array.isArray(parsed.reservations)) {
        this.reservations = parsed.reservations.slice(0, 300);
      }
      if (parsed.boothYoutubeMap && typeof parsed.boothYoutubeMap === 'object') {
        const safeMap: Record<string, BoothYouTubeLiveConfig> = {};
        for (const [k, v] of Object.entries(parsed.boothYoutubeMap)) {
          if (!v || typeof v !== 'object') continue;
          const vid = extractSafeYouTubeVideoId((v as BoothYouTubeLiveConfig).videoId);
          if (!vid) continue;
          safeMap[k.toUpperCase()] = {
            videoId: vid,
            streamTitle: sanitizeText((v as BoothYouTubeLiveConfig).streamTitle, 80),
            channelLabel: sanitizeText((v as BoothYouTubeLiveConfig).channelLabel, 40),
            enabled: Boolean((v as BoothYouTubeLiveConfig).enabled),
            updatedAt:
              typeof (v as BoothYouTubeLiveConfig).updatedAt === 'string'
                ? (v as BoothYouTubeLiveConfig).updatedAt
                : new Date().toISOString(),
          };
        }
        this.boothYoutubeMap = safeMap;
      }
      if (Array.isArray(parsed.orders)) {
        this.orders = parsed.orders.slice(0, 500);
      }
      if (parsed.monetizationConfig && typeof parsed.monetizationConfig === 'object') {
        const mc = parsed.monetizationConfig;
        this.monetizationConfig = {
          platformFeeRatePct: clampNumber(mc.platformFeeRatePct, 0, 40, DEFAULT_MONETIZATION_CONFIG.platformFeeRatePct),
          hostCommissionRatePct: clampNumber(mc.hostCommissionRatePct, 0, 60, DEFAULT_MONETIZATION_CONFIG.hostCommissionRatePct),
          referrerBonusRatePct: clampNumber(mc.referrerBonusRatePct, 0, 30, DEFAULT_MONETIZATION_CONFIG.referrerBonusRatePct),
          monthlyTargetNtd: Math.round(clampNumber(mc.monthlyTargetNtd, 1000, 50_000_000, DEFAULT_MONETIZATION_CONFIG.monthlyTargetNtd)),
          targetBonusNtd: Math.round(clampNumber(mc.targetBonusNtd, 0, 5_000_000, DEFAULT_MONETIZATION_CONFIG.targetBonusNtd)),
          youtubeChannelName: sanitizeText(mc.youtubeChannelName, 40) || DEFAULT_MONETIZATION_CONFIG.youtubeChannelName,
          youtubeSubscribers: Math.round(clampNumber(mc.youtubeSubscribers, 0, 100_000_000, 0)),
          youtubeWatchHours365d: Math.round(clampNumber(mc.youtubeWatchHours365d, 0, 100_000_000, 0)),
          updatedAt: typeof mc.updatedAt === 'string' ? mc.updatedAt : DEFAULT_MONETIZATION_CONFIG.updatedAt,
        };
      }
      if (parsed.complianceMap && typeof parsed.complianceMap === 'object') {
        this.complianceMap = parsed.complianceMap;
      }
      if (Array.isArray(parsed.supervisionLogs)) {
        this.supervisionLogs = parsed.supervisionLogs.slice(0, 300);
      }
    } catch {
      // ignore corrupted file and start cleanly with defaults
    }
  }

  private persistToDisk(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const payload: PersistedMallState = {
        customBooths: this.customBooths,
        reservations: this.reservations,
        boothYoutubeMap: this.boothYoutubeMap,
        orders: this.orders,
        monetizationConfig: this.monetizationConfig,
        complianceMap: this.complianceMap,
        supervisionLogs: this.supervisionLogs.slice(0, 300),
      };
      fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // ignore disk write failures on read-only mounts
    }
  }

  private getOrCreateComplianceRecord(booth: MallBoothRecord): MallBoothComplianceRecord {
    const key = booth.boothId.toUpperCase();
    const existing = this.complianceMap[key];
    if (existing) return existing;

    const isFlagship = FLAGSHIP_BOOTH_IDS.has(key);
    const nowIso = new Date().toISOString();
    const initial: MallBoothComplianceRecord = isFlagship
      ? {
          boothId: booth.boothId,
          status: 'approved',
          contractSigned: true,
          contractNumber: `CTR-2026-${key.replace(/[^A-Z0-9]/g, '')}`,
          contractSignerName: booth.hostName,
          contractBusinessRefMasked: '總部旗艦認證',
          contractSignedAt: '2026-01-01T00:00:00.000Z',
          contractVersion: 'V2026.1',
          trainingCompleted: true,
          trainingScore: 100,
          trainingPassedAt: '2026-01-01T00:00:00.000Z',
          trainingModulesCompleted: ['品牌話術規範', '商品真實揭露', '退換貨與長輩友善服務', '總部督導合規守則'],
          hqApprovedAt: '2026-01-01T00:00:00.000Z',
          hqApprovedBy: '星光百貨總部稽核處',
          warningCount: 0,
          updatedAt: nowIso,
        }
      : {
          boothId: booth.boothId,
          status: 'pending_contract',
          contractSigned: false,
          contractNumber: '',
          contractSignerName: '',
          contractBusinessRefMasked: '',
          contractVersion: 'V2026.1',
          trainingCompleted: false,
          trainingScore: 0,
          trainingModulesCompleted: [],
          warningCount: 0,
          updatedAt: nowIso,
        };
    this.complianceMap[key] = initial;
    return initial;
  }

  private toPublicCompliance(rec: MallBoothComplianceRecord): PublicMallBoothCompliance {
    return {
      status: rec.status,
      contractSigned: rec.contractSigned,
      contractNumber: rec.contractNumber,
      contractSignerName: rec.contractSignerName,
      contractSignedAt: rec.contractSignedAt,
      trainingCompleted: rec.trainingCompleted,
      trainingScore: rec.trainingScore,
      trainingPassedAt: rec.trainingPassedAt,
      hqApprovedAt: rec.hqApprovedAt,
      hqApprovedBy: rec.hqApprovedBy,
      suspensionReason: rec.suspensionReason,
      warningCount: rec.warningCount,
      lastWarningAt: rec.lastWarningAt,
    };
  }

  private appendSupervisionLog(
    boothId: string,
    boothName: string,
    action: MallSupervisionLogEntry['action'],
    actorName: string,
    detail: string
  ): MallSupervisionLogEntry {
    const entry: MallSupervisionLogEntry = {
      logId: `LOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      boothId,
      boothName,
      action,
      actorName: sanitizeText(actorName, 40) || '系統',
      detail: sanitizeText(detail, 200),
      createdAt: new Date().toISOString(),
    };
    this.supervisionLogs.unshift(entry);
    if (this.supervisionLogs.length > 300) {
      this.supervisionLogs = this.supervisionLogs.slice(0, 300);
    }
    return entry;
  }

  private getAllBoothRecords(): MallBoothRecord[] {
    return [...DEFAULT_FLAGSHIP_BOOTHS, ...this.customBooths];
  }

  public listBoothsWithLiveStatus(): {
    booths: LiveMallBoothView[];
    liveCount: number;
    youtubeLiveCount: number;
    totalViewers: number;
  } {
    const activeRooms = listActiveLiveRooms();
    const roomMap = new Map(activeRooms.map((r) => [r.roomId.toUpperCase(), r]));
    const resCountMap = new Map<string, number>();
    for (const r of this.reservations) {
      resCountMap.set(r.boothId.toUpperCase(), (resCountMap.get(r.boothId.toUpperCase()) || 0) + 1);
    }

    const salesByBooth = new Map<string, { orders: number; salesNtd: number; hostCommNtd: number }>();
    for (const o of this.orders) {
      const key = o.boothId.toUpperCase();
      const prev = salesByBooth.get(key) || { orders: 0, salesNtd: 0, hostCommNtd: 0 };
      prev.orders += 1;
      prev.salesNtd += o.amountNtd;
      prev.hostCommNtd += o.hostCommissionNtd;
      salesByBooth.set(key, prev);
    }

    let liveCount = 0;
    let youtubeLiveCount = 0;
    let totalViewers = 0;

    const booths: LiveMallBoothView[] = this.getAllBoothRecords().map((b) => {
      const key = b.boothId.toUpperCase();
      const liveRoom = roomMap.get(b.roomId.toUpperCase());
      const isLive = Boolean(liveRoom);
      const liveParticipantCount = liveRoom ? liveRoom.participantCount : 0;
      const ytCfg = this.boothYoutubeMap[key] || null;
      const isYoutubeActive = Boolean(ytCfg && ytCfg.enabled && ytCfg.videoId);
      if (isLive) {
        liveCount += 1;
        totalViewers += liveParticipantCount;
      }
      if (isYoutubeActive) {
        youtubeLiveCount += 1;
      }
      const stats = salesByBooth.get(key) || { orders: 0, salesNtd: 0, hostCommNtd: 0 };
      const complianceRec = this.getOrCreateComplianceRecord(b);
      return {
        ...b,
        isLive,
        liveParticipantCount,
        liveCohostCount: liveRoom ? liveRoom.cohostCount : 0,
        liveTitle: liveRoom?.title,
        liveHostName: liveRoom?.hostName,
        livePinnedProduct: liveRoom?.pinnedProduct ?? null,
        liveStartedAt: liveRoom?.createdAt,
        reservationCount: resCountMap.get(key) || 0,
        youtubeLive: ytCfg,
        totalOrders: stats.orders,
        totalSalesNtd: stats.salesNtd,
        hostCommissionNtd: stats.hostCommNtd,
        compliance: this.toPublicCompliance(complianceRec),
      };
    });

    // Sort active WebRTC LIVE counters first, then active YouTube Live counters
    booths.sort((a, b) => {
      const aScore = (a.isLive ? 2 : 0) + (a.youtubeLive?.enabled ? 1 : 0);
      const bScore = (b.isLive ? 2 : 0) + (b.youtubeLive?.enabled ? 1 : 0);
      return bScore - aScore;
    });

    return { booths, liveCount, youtubeLiveCount, totalViewers };
  }

  public getBoothById(rawBoothId: string): LiveMallBoothView | null {
    const clean = sanitizeText(rawBoothId, 24).toUpperCase();
    if (!clean) return null;
    const { booths } = this.listBoothsWithLiveStatus();
    return booths.find((b) => b.boothId.toUpperCase() === clean) || null;
  }

  public createCustomBooth(input: {
    floorId: unknown;
    name: unknown;
    tagline: unknown;
    hostName: unknown;
    ownerCode: unknown;
    businessHours?: unknown;
    coverKey?: unknown;
    signatureTitle: unknown;
    signaturePrice: unknown;
    signatureNote?: unknown;
  }): { ok: true; booth: MallBoothRecord } | { ok: false; error: string } {
    if (this.customBooths.length >= 60) {
      return { ok: false, error: '自訂專櫃數量已達上限（60 間），請聯繫總部擴充樓層' };
    }
    const floorRaw = sanitizeText(input.floorId, 8).toUpperCase() as MallFloorId;
    const floorId: MallFloorId = ALLOWED_FLOORS.has(floorRaw) ? floorRaw : '1F';
    const name = sanitizeText(input.name, 40);
    if (name.length < 2) {
      return { ok: false, error: '請填寫專櫃品牌名稱（至少 2 個字）' };
    }
    const tagline = sanitizeText(input.tagline, 90) || '現場實拍介紹，支援 1 對 1 雙向視訊諮詢與推薦歸戶';
    const hostName = sanitizeText(input.hostName, 24) || '專櫃主理人';
    const ownerCode = sanitizeText(input.ownerCode, 24).toUpperCase() || 'A-00064';
    const businessHours = sanitizeText(input.businessHours, 36) || '每日 10:00 – 21:00';
    const coverRaw = sanitizeText(input.coverKey, 24) as MallCoverKey;
    const defaultCoverByFloor: Record<MallFloorId, MallCoverKey> = {
      '1F': 'mall_beauty',
      '2F': 'mall_produce',
      '3F': 'mall_breakfast',
      '4F': 'mall_elder',
      VIP: 'mall_vip',
    };
    const coverKey: MallCoverKey = ALLOWED_COVERS.has(coverRaw) ? coverRaw : defaultCoverByFloor[floorId];
    const signatureTitle = sanitizeText(input.signatureTitle, 50) || `${name} 招牌精選推薦`;
    const signaturePrice = Math.max(0, Math.min(1_000_000, Number(input.signaturePrice) || 680));
    const signatureNote =
      sanitizeText(input.signatureNote, 100) || '直播間限定優惠，可申請 1 對 1 視訊確認商品細節';

    const existingCountOnFloor = this.getAllBoothRecords().filter((b) => b.floorId === floorId).length;
    const floorNum = floorId === 'VIP' ? 'VIP' : floorId.replace('F', '');
    const seq = floorId === 'VIP' ? String(existingCountOnFloor + 1) : `${floorNum}${String(existingCountOnFloor + 1).padStart(2, '0')}`;
    let boothId = `B-${seq}`;
    const existingIds = new Set(this.getAllBoothRecords().map((b) => b.boothId.toUpperCase()));
    let suffix = 2;
    while (existingIds.has(boothId.toUpperCase())) {
      boothId = `B-${seq}${suffix}`;
      suffix += 1;
    }

    const roomId = `MALL-${boothId.replace(/[^A-Z0-9]/g, '')}`;
    const booth: MallBoothRecord = {
      boothId,
      roomId,
      floorId,
      name,
      brandSubtitle: `Floor ${floorId} Boutique Counter`,
      tagline,
      hostName,
      ownerCode,
      businessHours,
      coverKey,
      defaultScenario: floorId === 'VIP' ? 'personal_shop' : floorId === '4F' ? 'elder_care' : 'live_commerce',
      signatureItem: {
        title: signatureTitle,
        priceNtd: signaturePrice,
        unitLabel: '組',
        note: signatureNote,
      },
      highlights: ['專櫃固定門牌 QR Code', '1 對 1 雙向視訊看貨', '24H 櫥窗預約接單'],
      createdAt: new Date().toISOString(),
    };

    this.customBooths.push(booth);
    this.getOrCreateComplianceRecord(booth);
    this.persistToDisk();
    return { ok: true, booth };
  }

  public addReservation(
    rawBoothId: string,
    input: {
      customerName: unknown;
      contactInfo: unknown;
      topic?: unknown;
      preferredTime?: unknown;
    }
  ): { ok: true; reservation: MallBoothReservation } | { ok: false; error: string } {
    const booth = this.getBoothById(rawBoothId);
    if (!booth) {
      return { ok: false, error: '找不到指定的專櫃編號' };
    }
    const customerName = sanitizeText(input.customerName, 30);
    if (!customerName) {
      return { ok: false, error: '請填寫您的稱呼' };
    }
    const contactInfo = sanitizeText(input.contactInfo, 40);
    if (!contactInfo) {
      return { ok: false, error: '請填寫手機號碼或 LINE ID，方便櫃長聯繫您視訊看貨' };
    }
    const topic = sanitizeText(input.topic, 120) || `想看「${booth.signatureItem.title}」實拍細節`;
    const preferredTime = sanitizeText(input.preferredTime, 40) || '今天方便時段';

    const reservation: MallBoothReservation = {
      reservationId: `RES-${Date.now().toString(36).toUpperCase()}`,
      boothId: booth.boothId,
      boothName: booth.name,
      customerName,
      contactInfo,
      topic,
      preferredTime,
      createdAt: new Date().toISOString(),
    };

    this.reservations.unshift(reservation);
    if (this.reservations.length > 300) {
      this.reservations = this.reservations.slice(0, 300);
    }
    this.persistToDisk();
    return { ok: true, reservation };
  }

  public listReservationsForBooth(rawBoothId: string): MallBoothReservation[] {
    const clean = sanitizeText(rawBoothId, 24).toUpperCase();
    return this.reservations.filter((r) => r.boothId.toUpperCase() === clean).slice(0, 30);
  }

  public updateBoothYouTube(
    rawBoothId: string,
    input: {
      youtubeUrlOrId?: unknown;
      streamTitle?: unknown;
      channelLabel?: unknown;
      enabled?: unknown;
      clear?: unknown;
    }
  ): { ok: true; youtubeLive: BoothYouTubeLiveConfig | null } | { ok: false; error: string } {
    const booth = this.getBoothById(rawBoothId);
    if (!booth) {
      return { ok: false, error: '找不到指定的專櫃編號' };
    }
    const key = booth.boothId.toUpperCase();
    if (input.clear === true || String(input.youtubeUrlOrId ?? '').trim() === '') {
      delete this.boothYoutubeMap[key];
      this.persistToDisk();
      return { ok: true, youtubeLive: null };
    }

    const videoId = extractSafeYouTubeVideoId(input.youtubeUrlOrId);
    if (!videoId) {
      return {
        ok: false,
        error: '請貼上有效的 YouTube 直播網址（支援 youtube.com/watch?v=...、youtube.com/live/...、youtu.be/... 或 11 碼影片代碼）',
      };
    }

    const streamTitle =
      sanitizeText(input.streamTitle, 80) || `${booth.name} YouTube 公開同步直播`;
    const channelLabel =
      sanitizeText(input.channelLabel, 40) || this.monetizationConfig.youtubeChannelName;
    const enabled = input.enabled !== false;

    const cfg: BoothYouTubeLiveConfig = {
      videoId,
      streamTitle,
      channelLabel,
      enabled,
      updatedAt: new Date().toISOString(),
    };
    this.boothYoutubeMap[key] = cfg;
    this.persistToDisk();
    return { ok: true, youtubeLive: cfg };
  }

  public recordSalesOrder(
    rawBoothId: string,
    input: {
      source?: unknown;
      itemTitle?: unknown;
      unitPriceNtd?: unknown;
      quantity?: unknown;
      customerName: unknown;
      contactInfo: unknown;
      referrerCode?: unknown;
    }
  ): { ok: true; order: PublicMallSalesOrder } | { ok: false; error: string } {
    const booth = this.getBoothById(rawBoothId);
    if (!booth) {
      return { ok: false, error: '找不到指定的專櫃編號' };
    }
    const customerName = sanitizeText(input.customerName, 30);
    if (!customerName) {
      return { ok: false, error: '請填寫訂購人姓名或稱呼' };
    }
    const contactInfo = sanitizeText(input.contactInfo, 40);
    if (!contactInfo) {
      return { ok: false, error: '請填寫聯絡電話或 LINE ID 以便專櫃核單出貨' };
    }

    const rawSource = sanitizeText(input.source, 20);
    const source: MallOrderSource =
      rawSource === 'youtube_live' || rawSource === 'webrtc_live' || rawSource === 'showcase'
        ? rawSource
        : booth.youtubeLive?.enabled
        ? 'youtube_live'
        : booth.isLive
        ? 'webrtc_live'
        : 'showcase';

    const itemTitle = sanitizeText(input.itemTitle, 60) || booth.signatureItem.title;
    const unitPriceNtd = Math.round(
      clampNumber(input.unitPriceNtd, 1, 1_000_000, booth.signatureItem.priceNtd)
    );
    const quantity = Math.round(clampNumber(input.quantity, 1, 999, 1));
    const amountNtd = unitPriceNtd * quantity;
    const referrerCode = sanitizeText(input.referrerCode, 24).toUpperCase();

    const cfg = this.monetizationConfig;
    const platformFeeNtd = Math.round((amountNtd * cfg.platformFeeRatePct) / 100);
    const hostCommissionNtd = Math.round((amountNtd * cfg.hostCommissionRatePct) / 100);
    const referrerBonusNtd = referrerCode
      ? Math.round((amountNtd * cfg.referrerBonusRatePct) / 100)
      : 0;
    const netBoothPayoutNtd = Math.max(
      0,
      amountNtd - platformFeeNtd - hostCommissionNtd - referrerBonusNtd
    );

    const order: MallSalesOrder = {
      orderId: `ORD-${Date.now().toString(36).toUpperCase()}`,
      boothId: booth.boothId,
      boothName: booth.name,
      floorId: booth.floorId,
      source,
      itemTitle,
      unitPriceNtd,
      quantity,
      amountNtd,
      customerName,
      contactInfo,
      referrerCode,
      platformFeeNtd,
      hostCommissionNtd,
      referrerBonusNtd,
      netBoothPayoutNtd,
      createdAt: new Date().toISOString(),
    };

    this.orders.unshift(order);
    if (this.orders.length > 500) {
      this.orders = this.orders.slice(0, 500);
    }
    this.persistToDisk();

    const { contactInfo: _rawContact, ...rest } = order;
    return {
      ok: true,
      order: {
        ...rest,
        contactMasked: maskContactInfo(contactInfo),
      },
    };
  }

  public updateMonetizationConfig(input: {
    platformFeeRatePct?: unknown;
    hostCommissionRatePct?: unknown;
    referrerBonusRatePct?: unknown;
    monthlyTargetNtd?: unknown;
    targetBonusNtd?: unknown;
    youtubeChannelName?: unknown;
    youtubeSubscribers?: unknown;
    youtubeWatchHours365d?: unknown;
  }): MallMonetizationConfig {
    const cur = this.monetizationConfig;
    const nextPlatform = clampNumber(input.platformFeeRatePct, 0, 40, cur.platformFeeRatePct);
    const nextHost = clampNumber(input.hostCommissionRatePct, 0, 60, cur.hostCommissionRatePct);
    const nextRef = clampNumber(input.referrerBonusRatePct, 0, 30, cur.referrerBonusRatePct);

    this.monetizationConfig = {
      platformFeeRatePct: Number(nextPlatform.toFixed(1)),
      hostCommissionRatePct: Number(nextHost.toFixed(1)),
      referrerBonusRatePct: Number(nextRef.toFixed(1)),
      monthlyTargetNtd: Math.round(
        clampNumber(input.monthlyTargetNtd, 1000, 50_000_000, cur.monthlyTargetNtd)
      ),
      targetBonusNtd: Math.round(
        clampNumber(input.targetBonusNtd, 0, 5_000_000, cur.targetBonusNtd)
      ),
      youtubeChannelName:
        sanitizeText(input.youtubeChannelName, 40) || cur.youtubeChannelName,
      youtubeSubscribers: Math.round(
        clampNumber(input.youtubeSubscribers, 0, 100_000_000, cur.youtubeSubscribers)
      ),
      youtubeWatchHours365d: Math.round(
        clampNumber(input.youtubeWatchHours365d, 0, 100_000_000, cur.youtubeWatchHours365d)
      ),
      updatedAt: new Date().toISOString(),
    };
    this.persistToDisk();
    return { ...this.monetizationConfig };
  }

  public getAnalyticsSummary(): MallAnalyticsSummary {
    const { booths } = this.listBoothsWithLiveStatus();
    const cfg = this.monetizationConfig;

    const perBoothMap = new Map<
      string,
      {
        orderCount: number;
        totalSalesNtd: number;
        hostCommissionNtd: number;
        platformFeeNtd: number;
        referrerBonusNtd: number;
      }
    >();

    let totalSalesNtd = 0;
    let youtubeOrders = 0;
    let youtubeSalesNtd = 0;
    let totalPlatformFeeNtd = 0;
    let totalHostCommissionNtd = 0;
    let totalReferrerBonusNtd = 0;

    for (const o of this.orders) {
      totalSalesNtd += o.amountNtd;
      totalPlatformFeeNtd += o.platformFeeNtd;
      totalHostCommissionNtd += o.hostCommissionNtd;
      totalReferrerBonusNtd += o.referrerBonusNtd;
      if (o.source === 'youtube_live') {
        youtubeOrders += 1;
        youtubeSalesNtd += o.amountNtd;
      }
      const key = o.boothId.toUpperCase();
      const row = perBoothMap.get(key) || {
        orderCount: 0,
        totalSalesNtd: 0,
        hostCommissionNtd: 0,
        platformFeeNtd: 0,
        referrerBonusNtd: 0,
      };
      row.orderCount += 1;
      row.totalSalesNtd += o.amountNtd;
      row.hostCommissionNtd += o.hostCommissionNtd;
      row.platformFeeNtd += o.platformFeeNtd;
      row.referrerBonusNtd += o.referrerBonusNtd;
      perBoothMap.set(key, row);
    }

    let totalMilestoneBonusNtd = 0;
    let activeYoutubeBooths = 0;

    const boothLeaderboard: BoothPerformanceRow[] = booths.map((b) => {
      const key = b.boothId.toUpperCase();
      const stats = perBoothMap.get(key) || {
        orderCount: 0,
        totalSalesNtd: 0,
        hostCommissionNtd: 0,
        platformFeeNtd: 0,
        referrerBonusNtd: 0,
      };
      const youtubeActive = Boolean(b.youtubeLive?.enabled && b.youtubeLive.videoId);
      if (youtubeActive) activeYoutubeBooths += 1;
      const targetReached =
        cfg.monthlyTargetNtd > 0 && stats.totalSalesNtd >= cfg.monthlyTargetNtd;
      const milestoneBonusNtd = targetReached ? cfg.targetBonusNtd : 0;
      totalMilestoneBonusNtd += milestoneBonusNtd;

      return {
        boothId: b.boothId,
        name: b.name,
        floorId: b.floorId,
        hostName: b.hostName,
        youtubeActive,
        webrtcLive: b.isLive,
        orderCount: stats.orderCount,
        totalSalesNtd: stats.totalSalesNtd,
        hostCommissionNtd: stats.hostCommissionNtd,
        platformFeeNtd: stats.platformFeeNtd,
        referrerBonusNtd: stats.referrerBonusNtd,
        targetReached,
        milestoneBonusNtd,
      };
    });

    boothLeaderboard.sort(
      (a, b) =>
        b.totalSalesNtd - a.totalSalesNtd ||
        Number(b.youtubeActive) - Number(a.youtubeActive) ||
        a.boothId.localeCompare(b.boothId)
    );

    const tier1SubsTarget = 500;
    const tier1HoursTarget = 3000;
    const tier2SubsTarget = 1000;
    const tier2HoursTarget = 4000;

    const tier1SubsPct = Math.min(100, Math.round((cfg.youtubeSubscribers / tier1SubsTarget) * 100));
    const tier1HoursPct = Math.min(100, Math.round((cfg.youtubeWatchHours365d / tier1HoursTarget) * 100));
    const tier2SubsPct = Math.min(100, Math.round((cfg.youtubeSubscribers / tier2SubsTarget) * 100));
    const tier2HoursPct = Math.min(100, Math.round((cfg.youtubeWatchHours365d / tier2HoursTarget) * 100));

    const recentOrders: PublicMallSalesOrder[] = this.orders.slice(0, 30).map((o) => {
      const { contactInfo: _raw, ...rest } = o;
      return {
        ...rest,
        contactMasked: maskContactInfo(o.contactInfo),
      };
    });

    return {
      config: { ...cfg },
      totals: {
        totalSalesNtd,
        totalOrders: this.orders.length,
        youtubeOrders,
        youtubeSalesNtd,
        totalPlatformFeeNtd,
        totalHostCommissionNtd,
        totalReferrerBonusNtd,
        totalMilestoneBonusNtd,
        activeYoutubeBooths,
      },
      yppProgress: {
        tier1SubsTarget,
        tier1HoursTarget,
        tier2SubsTarget,
        tier2HoursTarget,
        tier1SubsPct,
        tier1HoursPct,
        tier2SubsPct,
        tier2HoursPct,
        tier1Unlocked:
          cfg.youtubeSubscribers >= tier1SubsTarget &&
          cfg.youtubeWatchHours365d >= tier1HoursTarget,
        tier2Unlocked:
          cfg.youtubeSubscribers >= tier2SubsTarget &&
          cfg.youtubeWatchHours365d >= tier2HoursTarget,
      },
      boothLeaderboard,
      recentOrders,
    };
  }

  /**
   * Server-authoritative gate called by liveRoomHub.ts before allowing a MALL-* booth room to go live.
   */
  public checkBoothCanGoLiveByRoomId(rawRoomId: string): {
    allowed: boolean;
    reason?: string;
    boothId?: string;
    status?: MallComplianceStatus;
  } {
    const cleanRoom = sanitizeText(rawRoomId, 32).toUpperCase();
    const booth = this.getAllBoothRecords().find((b) => b.roomId.toUpperCase() === cleanRoom);
    if (!booth) {
      return {
        allowed: false,
        reason: '找不到對應的雲端星光百貨專櫃，請先申請進駐專櫃並完成簽約與培訓審核。',
      };
    }
    const rec = this.getOrCreateComplianceRecord(booth);
    if (rec.status === 'suspended') {
      return {
        allowed: false,
        boothId: booth.boothId,
        status: rec.status,
        reason: `專櫃「${booth.name}」目前已被總部暫停開播${rec.suspensionReason ? `（原因：${rec.suspensionReason}）` : ''}，請聯繫總部督導處解除停權。`,
      };
    }
    if (!rec.contractSigned || rec.status === 'pending_contract') {
      return {
        allowed: false,
        boothId: booth.boothId,
        status: rec.status,
        reason: `專櫃「${booth.name}」尚未完成第 1 關《雲端星光百貨進駐暨直播規範合約》電子簽署，請先至專櫃詳情完成簽約。`,
      };
    }
    if (!rec.trainingCompleted || rec.status === 'pending_training') {
      return {
        allowed: false,
        boothId: booth.boothId,
        status: rec.status,
        reason: `專櫃「${booth.name}」尚未通過第 2 關「直播教育培訓測驗（須達 80 分以上）」，通過後方可申請開播。`,
      };
    }
    if (rec.status !== 'approved') {
      return {
        allowed: false,
        boothId: booth.boothId,
        status: rec.status,
        reason: `專櫃「${booth.name}」已完成簽約與培訓，目前等待第 3 關「總部審核核准上架」中，核准後立即解鎖開播。`,
      };
    }
    return { allowed: true, boothId: booth.boothId, status: 'approved' };
  }

  public signBoothContract(
    rawBoothId: string,
    input: {
      signerName: unknown;
      businessRef?: unknown;
      agreedClauses: unknown;
    }
  ): { ok: true; compliance: PublicMallBoothCompliance } | { ok: false; error: string } {
    const cleanId = sanitizeText(rawBoothId, 24).toUpperCase();
    const booth = this.getAllBoothRecords().find((b) => b.boothId.toUpperCase() === cleanId);
    if (!booth) return { ok: false, error: '找不到指定的百貨專櫃' };

    const signerName = sanitizeText(input.signerName, 32);
    if (signerName.length < 2) {
      return { ok: false, error: '請填寫簽署人真實姓名（至少 2 個字）' };
    }
    if (input.agreedClauses !== true) {
      return { ok: false, error: '請勾選同意《雲端星光百貨進駐暨直播規範合約》與公司督導條款' };
    }

    const rec = this.getOrCreateComplianceRecord(booth);
    if (rec.status === 'suspended') {
      return { ok: false, error: '此專櫃目前為停權狀態，請先聯繫總部解除停權' };
    }

    const nowIso = new Date().toISOString();
    rec.contractSigned = true;
    rec.contractNumber =
      rec.contractNumber ||
      `CTR-2026-${cleanId.replace(/[^A-Z0-9]/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    rec.contractSignerName = signerName;
    rec.contractBusinessRefMasked = maskContactInfo(sanitizeText(input.businessRef, 30) || '已驗證');
    rec.contractSignedAt = nowIso;
    rec.contractVersion = 'V2026.1';
    if (rec.status === 'pending_contract') {
      rec.status = rec.trainingCompleted ? 'pending_hq' : 'pending_training';
    }
    rec.updatedAt = nowIso;

    this.appendSupervisionLog(
      booth.boothId,
      booth.name,
      'contract_signed',
      signerName,
      `已簽署《雲端星光百貨進駐暨直播規範合約》(${rec.contractNumber})`
    );
    this.persistToDisk();
    return { ok: true, compliance: this.toPublicCompliance(rec) };
  }

  public submitTrainingExam(
    rawBoothId: string,
    input: {
      answers: unknown;
      completedModules?: unknown;
      candidateName?: unknown;
    }
  ):
    | {
        ok: true;
        passed: boolean;
        score: number;
        correctCount: number;
        totalQuestions: number;
        compliance: PublicMallBoothCompliance;
      }
    | { ok: false; error: string } {
    const cleanId = sanitizeText(rawBoothId, 24).toUpperCase();
    const booth = this.getAllBoothRecords().find((b) => b.boothId.toUpperCase() === cleanId);
    if (!booth) return { ok: false, error: '找不到指定的百貨專櫃' };

    const rec = this.getOrCreateComplianceRecord(booth);
    if (!rec.contractSigned) {
      return { ok: false, error: '請先完成第 1 關電子合約簽署，再進行教育培訓測驗' };
    }
    if (!Array.isArray(input.answers) || input.answers.length < MALL_TRAINING_BANK.length) {
      return { ok: false, error: `請完整作答全部 ${MALL_TRAINING_BANK.length} 題培訓測驗` };
    }
    const answerList = input.answers as unknown[];

    let correctCount = 0;
    MALL_TRAINING_BANK.forEach((q, idx) => {
      if (Number(answerList[idx]) === q.correctIndex) {
        correctCount += 1;
      }
    });
    const score = Math.round((correctCount / MALL_TRAINING_BANK.length) * 100);
    const passed = score >= 80;
    const nowIso = new Date().toISOString();

    const mods = Array.isArray(input.completedModules)
      ? input.completedModules.map((m) => sanitizeText(m, 40)).filter(Boolean).slice(0, 8)
      : ['品牌話術規範', '商品真實揭露', '退換貨與長輩友善服務', '總部督導合規守則'];

    rec.trainingScore = Math.max(rec.trainingScore, score);
    rec.trainingModulesCompleted = mods;
    rec.updatedAt = nowIso;

    if (passed) {
      rec.trainingCompleted = true;
      rec.trainingPassedAt = nowIso;
      if (rec.status === 'pending_training' || rec.status === 'pending_contract') {
        rec.status = 'pending_hq';
      }
      this.appendSupervisionLog(
        booth.boothId,
        booth.name,
        'training_passed',
        sanitizeText(input.candidateName, 32) || booth.hostName,
        `通過百貨直播主教育培訓測驗（${score} 分，答對 ${correctCount}/${MALL_TRAINING_BANK.length} 題），進入總部核准佇列`
      );
    }

    this.persistToDisk();
    return {
      ok: true,
      passed,
      score,
      correctCount,
      totalQuestions: MALL_TRAINING_BANK.length,
      compliance: this.toPublicCompliance(rec),
    };
  }

  public reviewBoothGovernanceByHq(
    rawBoothId: string,
    input: {
      action: 'approve' | 'suspend' | 'certify_training' | 'restore';
      actorName: string;
      note?: string;
    }
  ): { ok: true; compliance: PublicMallBoothCompliance } | { ok: false; error: string } {
    const cleanId = sanitizeText(rawBoothId, 24).toUpperCase();
    const booth = this.getAllBoothRecords().find((b) => b.boothId.toUpperCase() === cleanId);
    if (!booth) return { ok: false, error: '找不到指定的百貨專櫃' };

    const rec = this.getOrCreateComplianceRecord(booth);
    const nowIso = new Date().toISOString();
    const actor = sanitizeText(input.actorName, 40) || '總部督導';
    const note = sanitizeText(input.note, 160);

    if (input.action === 'certify_training') {
      rec.trainingCompleted = true;
      rec.trainingScore = Math.max(rec.trainingScore, 100);
      rec.trainingPassedAt = nowIso;
      if (rec.status === 'pending_training') {
        rec.status = 'pending_hq';
      }
      this.appendSupervisionLog(
        booth.boothId,
        booth.name,
        'training_passed',
        actor,
        note || '總部講師線下培訓結訓認證通過'
      );
    } else if (input.action === 'approve') {
      if (!rec.contractSigned) {
        return { ok: false, error: '此專櫃尚未完成合約簽署，無法核准上架開播' };
      }
      if (!rec.trainingCompleted) {
        return { ok: false, error: '此專櫃尚未通過教育培訓認證，無法核准上架開播' };
      }
      rec.status = 'approved';
      rec.hqApprovedAt = nowIso;
      rec.hqApprovedBy = actor;
      rec.suspensionReason = undefined;
      this.appendSupervisionLog(
        booth.boothId,
        booth.name,
        'hq_approved',
        actor,
        note || '總部完成合約與培訓複核，正式核准專櫃開播營業'
      );
    } else if (input.action === 'suspend') {
      rec.status = 'suspended';
      rec.suspensionReason = note || '違反雲端星光百貨直播規範，總部暫停開播權限';
      this.appendSupervisionLog(
        booth.boothId,
        booth.name,
        'hq_suspended',
        actor,
        rec.suspensionReason
      );
    } else if (input.action === 'restore') {
      rec.suspensionReason = undefined;
      rec.status =
        rec.contractSigned && rec.trainingCompleted
          ? 'approved'
          : rec.contractSigned
          ? 'pending_training'
          : 'pending_contract';
      this.appendSupervisionLog(
        booth.boothId,
        booth.name,
        'hq_restored',
        actor,
        note || '總部完成複查，解除專櫃停權並恢復營業資格'
      );
    }

    rec.updatedAt = nowIso;
    this.persistToDisk();
    return { ok: true, compliance: this.toPublicCompliance(rec) };
  }

  public recordSupervisionEvent(
    rawBoothId: string,
    action: 'hq_warning' | 'hq_force_end',
    actorName: string,
    detail: string,
    suspendBooth = false
  ): { ok: true; booth: MallBoothRecord; compliance: PublicMallBoothCompliance } | { ok: false; error: string } {
    const cleanId = sanitizeText(rawBoothId, 24).toUpperCase();
    const booth = this.getAllBoothRecords().find((b) => b.boothId.toUpperCase() === cleanId);
    if (!booth) return { ok: false, error: '找不到指定的百貨專櫃' };

    const rec = this.getOrCreateComplianceRecord(booth);
    const nowIso = new Date().toISOString();
    rec.warningCount += 1;
    rec.lastWarningAt = nowIso;
    if (suspendBooth) {
      rec.status = 'suspended';
      rec.suspensionReason = sanitizeText(detail, 160) || '總部督導強制下播並暫停專櫃';
    }
    rec.updatedAt = nowIso;

    this.appendSupervisionLog(booth.boothId, booth.name, action, actorName, detail);
    this.persistToDisk();
    return { ok: true, booth, compliance: this.toPublicCompliance(rec) };
  }

  public getGovernanceSummary(): {
    booths: LiveMallBoothView[];
    logs: MallSupervisionLogEntry[];
    totals: {
      totalBooths: number;
      approvedCount: number;
      pendingCount: number;
      suspendedCount: number;
      liveNowCount: number;
      totalWarnings: number;
    };
  } {
    const { booths } = this.listBoothsWithLiveStatus();
    let approvedCount = 0;
    let pendingCount = 0;
    let suspendedCount = 0;
    let liveNowCount = 0;
    let totalWarnings = 0;

    booths.forEach((b) => {
      if (b.isLive) liveNowCount += 1;
      totalWarnings += b.compliance.warningCount;
      if (b.compliance.status === 'approved') approvedCount += 1;
      else if (b.compliance.status === 'suspended') suspendedCount += 1;
      else pendingCount += 1;
    });

    return {
      booths,
      logs: this.supervisionLogs.slice(0, 80),
      totals: {
        totalBooths: booths.length,
        approvedCount,
        pendingCount,
        suspendedCount,
        liveNowCount,
        totalWarnings,
      },
    };
  }
}

export const liveMallStore = new LiveMallStore();
