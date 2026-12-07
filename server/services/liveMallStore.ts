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

export interface LiveMallBoothView extends MallBoothRecord {
  isLive: boolean;
  liveParticipantCount: number;
  liveCohostCount: number;
  liveTitle?: string;
  liveHostName?: string;
  livePinnedProduct?: LivePinnedProduct | null;
  liveStartedAt?: string;
  reservationCount: number;
}

interface PersistedMallState {
  customBooths: MallBoothRecord[];
  reservations: MallBoothReservation[];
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

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

class LiveMallStore {
  private customBooths: MallBoothRecord[] = [];
  private reservations: MallBoothReservation[] = [];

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
      };
      fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // ignore disk write failures on read-only mounts
    }
  }

  private getAllBoothRecords(): MallBoothRecord[] {
    return [...DEFAULT_FLAGSHIP_BOOTHS, ...this.customBooths];
  }

  public listBoothsWithLiveStatus(): {
    booths: LiveMallBoothView[];
    liveCount: number;
    totalViewers: number;
  } {
    const activeRooms = listActiveLiveRooms();
    const roomMap = new Map(activeRooms.map((r) => [r.roomId.toUpperCase(), r]));
    const resCountMap = new Map<string, number>();
    for (const r of this.reservations) {
      resCountMap.set(r.boothId, (resCountMap.get(r.boothId) || 0) + 1);
    }

    let liveCount = 0;
    let totalViewers = 0;

    const booths: LiveMallBoothView[] = this.getAllBoothRecords().map((b) => {
      const liveRoom = roomMap.get(b.roomId.toUpperCase());
      const isLive = Boolean(liveRoom);
      const liveParticipantCount = liveRoom ? liveRoom.participantCount : 0;
      if (isLive) {
        liveCount += 1;
        totalViewers += liveParticipantCount;
      }
      return {
        ...b,
        isLive,
        liveParticipantCount,
        liveCohostCount: liveRoom ? liveRoom.cohostCount : 0,
        liveTitle: liveRoom?.title,
        liveHostName: liveRoom?.hostName,
        livePinnedProduct: liveRoom?.pinnedProduct ?? null,
        liveStartedAt: liveRoom?.createdAt,
        reservationCount: resCountMap.get(b.boothId) || 0,
      };
    });

    // Sort LIVE counters first within natural order so shoppers immediately spot active counters
    booths.sort((a, b) => Number(b.isLive) - Number(a.isLive));

    return { booths, liveCount, totalViewers };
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
}

export const liveMallStore = new LiveMallStore();
