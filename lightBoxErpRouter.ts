/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LightBoxAspectId,
  LightBoxMediaItem,
  listLightBoxMedia,
} from './lightBoxMediaStore';
import {
  BreakfastPosMenuItem,
  POS_STORAGE_KEYS,
  getInitialPosMenuItems,
  readPosStorage,
  writePosStorage,
} from './breakfastPosEngine';

export interface SystemLightBoxAttachment {
  id: string;
  systemId: string; // e.g. 'breakfast_pos', 'hair_salon_pos', 'workspace:EVENT_M', 'workspace:NAIL_M'
  systemLabel: string; // e.g. '早餐店 POS 主頁', '美髮沙龍 POS 主頁', '活動花絮主頁'
  mediaId: string; // references IndexedDB media_items.id for full-res photo/video playback
  kind: 'photo' | 'video';
  name: string;
  mimeType: string;
  aspectId: LightBoxAspectId;
  aspectLabel: string;
  width: number;
  height: number;
  sizeBytes: number;
  durationSec?: number;
  watermarked: boolean;
  createdAt: string;
  thumbnailDataUrl: string;
  operatorName?: string;
  erpRecordRef?: string;
}

export type LightBoxSystemRoute =
  | 'breakfast_pos'
  | 'hair_salon_pos'
  | 'booking_system'
  | 'member_fivestar'
  | 'software_order';

export interface LightBoxSystemTargetMeta {
  id: string;
  label: string;
  badge: string;
  description: string;
  systemId: string;
  route: LightBoxSystemRoute;
  workspaceSysKey?: string;
  categoryLabel: string;
  titleLabel: string;
  priceLabel: string;
  unitLabel: string;
  locationLabel: string;
  supportsStation?: 'breakfast' | 'salon';
}

export const LIGHTBOX_ALL_SYSTEM_TARGET_META: LightBoxSystemTargetMeta[] = [
  {
    id: 'breakfast_pos',
    label: '專屬早餐店 POS 主頁',
    badge: '30天體驗 · 月租 500 元',
    description: '每拍一張直接建立早餐店 POS 原生餐點卡片（含照片、分類與售價）',
    systemId: 'breakfast_pos',
    route: 'breakfast_pos',
    categoryLabel: '餐點分類',
    titleLabel: '餐點名稱前綴',
    priceLabel: '預設售價 (NT$)',
    unitLabel: '份量規格',
    locationLabel: '餐點特色備註',
    supportsStation: 'breakfast',
  },
  {
    id: 'hair_salon_pos',
    label: '美髮沙龍 POS 主頁',
    badge: '體驗 · 月租 500 元',
    description: '每拍一張直接建立美髮沙龍 POS 原生服務／作品價目卡',
    systemId: 'hair_salon_pos',
    route: 'hair_salon_pos',
    categoryLabel: '服務項目分類',
    titleLabel: '服務／作品名稱前綴',
    priceLabel: '預設價位 (NT$)',
    unitLabel: '預估時長 (分鐘)',
    locationLabel: '主責設計師／風格',
    supportsStation: 'salon',
  },
  {
    id: 'booking_system',
    label: 'AI 個人預約系統主頁',
    badge: '30天體驗 · 月租 100 元',
    description: '每拍一張直接建立預約服務主檔卡片（含時長、費用與會面方式）',
    systemId: 'workspace:BOOKING',
    route: 'booking_system',
    workspaceSysKey: 'BOOKING_M',
    categoryLabel: '預約狀態',
    titleLabel: '預約服務名稱前綴',
    priceLabel: '預約費用 (NT$)',
    unitLabel: '服務時長 (分鐘)',
    locationLabel: '會面方式',
  },
  {
    id: 'workspace_event',
    label: '全能五星・活動花絮主頁',
    badge: '會員 1+1 AI 標配',
    description: '每拍一張直接寫入活動花絮主頁原生卡片，自動帶入分類與地點',
    systemId: 'workspace:EVENT',
    route: 'member_fivestar',
    workspaceSysKey: 'EVENT_M',
    categoryLabel: '活動分類',
    titleLabel: '活動主題前綴',
    priceLabel: '活動預算 (NT$)',
    unitLabel: '照片標題副標',
    locationLabel: '拍攝地點',
  },
  {
    id: 'workspace_contact',
    label: '全能五星・通訊錄 CRM 主頁',
    badge: '會員 1+1 AI 標配',
    description: '每拍一張名片或拜訪合照直接建立通訊錄主頁原生人脈卡片',
    systemId: 'workspace:CONTACT',
    route: 'member_fivestar',
    workspaceSysKey: 'CONTACT_M',
    categoryLabel: '關係分類',
    titleLabel: '聯絡人姓名／公司前綴',
    priceLabel: '預估商機 (NT$)',
    unitLabel: '聯絡手機預設',
    locationLabel: '地址／備註區域',
  },
  {
    id: 'software_order',
    label: '會員購買／體驗月租 AI 訂購主頁',
    badge: 'AI 軟體訂購與續約中心',
    description: '每拍一張推廣見證照直接同步至 AI 訂購推廣素材牆',
    systemId: 'workspace:ORDER_STORE',
    route: 'software_order',
    workspaceSysKey: 'ORDER_STORE',
    categoryLabel: '推廣方案類別',
    titleLabel: '推廣素材標題前綴',
    priceLabel: '方案月租 (NT$)',
    unitLabel: '推廣規格',
    locationLabel: '推廣對象說明',
  },
  {
    id: 'ind_atomy',
    label: '經銷組織主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立艾多美／經銷組織主頁卡片',
    systemId: 'workspace:ATOMY',
    route: 'member_fivestar',
    workspaceSysKey: 'ATOMY_M',
    categoryLabel: '經營狀態',
    titleLabel: '夥伴姓名／見證前綴',
    priceLabel: '預估 PV／金額',
    unitLabel: '線別 (左線/右線)',
    locationLabel: '推薦人／安置人',
  },
  {
    id: 'ind_elder',
    label: '銀髮關懷主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立長者關懷主頁原生紀錄卡片',
    systemId: 'workspace:ELDER',
    route: 'member_fivestar',
    workspaceSysKey: 'ELDER_M',
    categoryLabel: '所屬班別',
    titleLabel: '長者姓名／活動前綴',
    priceLabel: '關懷編號',
    unitLabel: '關懷進度',
    locationLabel: '班長／家屬聯絡人',
  },
  {
    id: 'ind_product',
    label: '產銷訂單主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立購物車產品主檔卡片（含類別、價格與單位）',
    systemId: 'workspace:PRODUCT',
    route: 'member_fivestar',
    workspaceSysKey: 'PRODUCT_M',
    categoryLabel: '產品類別',
    titleLabel: '產品品名前綴',
    priceLabel: '產品價格 (NT$)',
    unitLabel: '銷售單位 (盒/組/瓶)',
    locationLabel: '產銷來源／規格',
  },
  {
    id: 'ind_fruit',
    label: '生鮮蔬果主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立水果店管理主檔卡片（含單價、產地與庫存）',
    systemId: 'workspace:FRUIT',
    route: 'member_fivestar',
    workspaceSysKey: 'FRUIT_M',
    categoryLabel: '水果分類',
    titleLabel: '生鮮品名前綴',
    priceLabel: '預設單價 (NT$)',
    unitLabel: '計價單位 (斤/箱/盒)',
    locationLabel: '產地／供應商',
  },
  {
    id: 'ind_grocery',
    label: '居家庫存主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立家庭食材 FIFO 庫存卡片（含存放位置與數量）',
    systemId: 'workspace:GROCERY',
    route: 'member_fivestar',
    workspaceSysKey: 'GROCERY_M',
    categoryLabel: '庫存狀態',
    titleLabel: '食材物品名稱前綴',
    priceLabel: '入庫數量',
    unitLabel: '計量單位 (包/盒/瓶)',
    locationLabel: '存放位置 (冷藏/冷凍/常溫)',
  },
  {
    id: 'ind_nail',
    label: '美甲預約主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立美甲醫美預約作品／客戶卡片',
    systemId: 'workspace:NAIL',
    route: 'member_fivestar',
    workspaceSysKey: 'NAIL_M',
    categoryLabel: '預約狀態',
    titleLabel: '客戶／作品標題前綴',
    priceLabel: '預估金額 (NT$)',
    unitLabel: '施作項目',
    locationLabel: '指定美甲師',
  },
  {
    id: 'ind_assoc',
    label: '公會聯誼主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立聯誼會診所單位／活動留影卡片',
    systemId: 'workspace:ASSOC',
    route: 'member_fivestar',
    workspaceSysKey: 'ASSOC_M',
    categoryLabel: '會籍狀態',
    titleLabel: '診所／單位名稱前綴',
    priceLabel: '會費金額 (NT$)',
    unitLabel: '擔任職務',
    locationLabel: '代表／負責人姓名',
  },
  {
    id: 'ind_tcm',
    label: '推拿養生主頁',
    badge: '月租 AI 模組',
    description: '每拍一張直接建立推拿養生調理紀錄主檔卡片',
    systemId: 'workspace:TCM',
    route: 'member_fivestar',
    workspaceSysKey: 'TCM_M',
    categoryLabel: '預約狀態',
    titleLabel: '客戶／調理項目前綴',
    priceLabel: '調理費用 (NT$)',
    unitLabel: '調理部位／節數',
    locationLabel: '負責推拿師',
  },
];

export interface LightBoxSystemFormOutline {
  targetId: string;
  titlePrefix: string;
  category: string;
  price: number;
  unitOrDuration: string;
  locationOrStaff: string;
  badgeTag: string;
  notes: string;
  kitchenOrStation: 'GRILL' | 'DRINK' | 'STYLIST' | 'ASSISTANT';
  autoSequence: boolean;
  nextSeq: number;
}

export interface LightBoxAutoPublishConfig {
  enabled: boolean;
  activeTargetId: string;
  outlines: Record<string, LightBoxSystemFormOutline>;
  publishedCount: number;
  lastPublishedTitle?: string;
  lastPublishedAt?: string;
}

export interface LightBoxNativePublishPayload {
  targetId: string;
  systemId: string;
  systemLabel: string;
  workspaceSysKey?: string;
  createdTitle: string;
  memberMid: string;
  operatorName: string;
  category: string;
  price: number;
  unitOrDuration: string;
  locationOrStaff: string;
  notes: string;
  photoDataUrl: string;
  date: string;
  recordId?: string;
  dynamicRecord?: Record<string, unknown>;
}

const STORAGE_KEY = 'erp_system_lightbox_media_v1';
const UPDATE_EVENT = 'erp-system-lightbox-media-updated';
const OUTLINE_STORAGE_KEY = 'erp_lightbox_auto_publish_outline_v1';
const OUTLINE_UPDATE_EVENT = 'erp-lightbox-outline-updated';
const PENDING_ERP_BRIDGE_KEY = 'erp_lightbox_pending_erp_records_v1';
const FIVESTAR_STORAGE_PREFIX = 'AIS_FIVESTAR_MODULES_V1_';
const SALON_SERVICES_STORAGE_KEY = 'hair_salon_pos_services_v1';
export const NATIVE_PUBLISHED_EVENT = 'erp-lightbox-native-published';
const MAX_STORED_ATTACHMENTS = 160;

const SALON_CATEGORIES_FALLBACK = [
  '洗剪造型',
  '質感染髮',
  '韓系燙髮',
  '深層護髮',
  '頭皮養護',
  '店販髮品',
  '超值套組',
];

const WORKSPACE_MODULE_SCHEMA: Record<
  string,
  { catField: string; nameField: string; cats: string[] }
> = {
  BOOKING_M: { catField: '狀態', nameField: '服務名稱', cats: ['開放預約', '暫停受理'] },
  EVENT_M: {
    catField: '活動分類',
    nameField: '活動主題',
    cats: ['會議', '展覽', '聚餐', '旅遊', '其他'],
  },
  CONTACT_M: {
    catField: '類別',
    nameField: '姓名',
    cats: ['親朋好友', '公司', '廠商', '社團', '宮廟'],
  },
  ATOMY_M: {
    catField: '經營狀態',
    nameField: '姓名',
    cats: ['經營者', '愛用者', '潛在對象', '停止活動'],
  },
  ELDER_M: {
    catField: '所屬班別',
    nameField: '姓名',
    cats: ['一班', '二班', '三班', '關懷中', '結案'],
  },
  PRODUCT_M: {
    catField: '類別',
    nameField: '品名',
    cats: ['保健食品', '美容保養', '生活用品', '食品', '其他'],
  },
  FRUIT_M: {
    catField: '類別',
    nameField: '品名',
    cats: ['當季水果', '進口水果', '禮盒包裝', '促銷特賣', '已斷貨'],
  },
  GROCERY_M: {
    catField: '狀態',
    nameField: '品名',
    cats: ['庫存中', '快過期', '已吃完', '過期丟棄'],
  },
  NAIL_M: {
    catField: '狀態',
    nameField: '客戶姓名',
    cats: ['預約中', '已報到', '施作中', '已完成', '取消'],
  },
  ASSOC_M: {
    catField: '會籍狀態',
    nameField: '診所與單位',
    cats: ['正常會員', '理監事', '榮譽會員', '停權/退會'],
  },
  TCM_M: {
    catField: '狀態',
    nameField: '客戶姓名',
    cats: ['預約中', '初診', '複診', '已完成', '取消'],
  },
};

export function getSystemTargetMeta(targetId: string): LightBoxSystemTargetMeta {
  return (
    LIGHTBOX_ALL_SYSTEM_TARGET_META.find((t) => t.id === targetId) ||
    LIGHTBOX_ALL_SYSTEM_TARGET_META[0]
  );
}

export function getCategoryOptionsForTarget(targetId: string): string[] {
  if (targetId === 'breakfast_pos') {
    const stored = readPosStorage<string[]>(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, []);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const menuCats = Array.from(
      new Set(
        readPosStorage<BreakfastPosMenuItem[]>(POS_STORAGE_KEYS.MENU, getInitialPosMenuItems())
          .map((m) => m.category)
          .filter(Boolean)
      )
    );
    return menuCats.length > 0
      ? menuCats
      : ['人氣推薦', '蛋餅系列', '吐司漢堡', '鐵板麵食', '精選飲品', '點心套餐'];
  }
  if (targetId === 'hair_salon_pos') {
    return [...SALON_CATEGORIES_FALLBACK];
  }
  if (targetId === 'software_order') {
    return ['早餐店 POS 月租', '美髮沙龍 POS 月租', 'AI 個人預約月租', '全能五星雙軌推廣'];
  }
  const meta = getSystemTargetMeta(targetId);
  if (meta.workspaceSysKey && WORKSPACE_MODULE_SCHEMA[meta.workspaceSysKey]) {
    return [...WORKSPACE_MODULE_SCHEMA[meta.workspaceSysKey].cats];
  }
  return ['預設分類', '新品上架', '重點紀錄'];
}

export function getDefaultOutlineForTarget(targetId: string): LightBoxSystemFormOutline {
  const cats = getCategoryOptionsForTarget(targetId);
  const firstCat = cats[0] || '新品上架';

  switch (targetId) {
    case 'breakfast_pos':
      return {
        targetId,
        titlePrefix: '招牌早午餐新品',
        category: firstCat,
        price: 65,
        unitOrDuration: '份',
        locationOrStaff: '熱煎現做・可回主頁微調加料',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣自動排版上架，有空再回早餐店 POS 微調品名與售價。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'hair_salon_pos':
      return {
        targetId,
        titlePrefix: '質感造型作品',
        category: firstCat,
        price: 800,
        unitOrDuration: '60',
        locationOrStaff: 'Kevin 總監',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣自動上架作品卡，有空再回美髮沙龍 POS 微調價位與時長。',
        kitchenOrStation: 'STYLIST',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'booking_system':
      return {
        targetId,
        titlePrefix: 'AI 預約服務項目',
        category: firstCat,
        price: 500,
        unitOrDuration: '60',
        locationOrStaff: '實體面談 / 門店',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍建檔，詳細服務簡介可回預約系統主頁修改。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'workspace_event':
      return {
        targetId,
        titlePrefix: '活動花絮實拍',
        category: firstCat,
        price: 0,
        unitOrDuration: '現場精彩瞬間',
        locationOrStaff: '活動主會場',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍自動寫入活動花絮主頁，有空再補詳細心得。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'workspace_contact':
      return {
        targetId,
        titlePrefix: '新結緣聯絡人',
        category: firstCat,
        price: 0,
        unitOrDuration: '0900-000-000',
        locationOrStaff: '拜訪現場名片實拍',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣名片速拍建檔，有空再回通訊錄主頁補填電話與地址。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_product':
      return {
        targetId,
        titlePrefix: '產銷嚴選商品',
        category: firstCat,
        price: 390,
        unitOrDuration: '盒',
        locationOrStaff: '產地直送',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣自動上架商品卡，有空再回產銷訂單主頁修改細節。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_fruit':
      return {
        targetId,
        titlePrefix: '產地現採鮮果',
        category: firstCat,
        price: 180,
        unitOrDuration: '斤',
        locationOrStaff: '台灣在地果園',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣自動建檔，有空再回生鮮蔬果主頁微調單價與庫存。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_grocery':
      return {
        targetId,
        titlePrefix: '居家入庫食材',
        category: firstCat,
        price: 1,
        unitOrDuration: '包',
        locationOrStaff: '冷藏',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍入庫，有空再回居家庫存主頁補填有效期限。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_nail':
      return {
        targetId,
        titlePrefix: '美甲造型作品',
        category: firstCat,
        price: 1200,
        unitOrDuration: '造型設計',
        locationOrStaff: '主理美甲師',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍建檔，有空再回美甲預約主頁微調款式與報價。',
        kitchenOrStation: 'STYLIST',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_tcm':
      return {
        targetId,
        titlePrefix: '推拿養生調理',
        category: firstCat,
        price: 1000,
        unitOrDuration: '肩頸舒壓',
        locationOrStaff: '駐店理療師',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍紀錄，有空再回推拿養生主頁補寫調理處置。',
        kitchenOrStation: 'STYLIST',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_atomy':
      return {
        targetId,
        titlePrefix: '經銷夥伴見證',
        category: firstCat,
        price: 0,
        unitOrDuration: '左線',
        locationOrStaff: '直推團隊',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍建檔，有空再回經銷組織主頁補填會員編號。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_elder':
      return {
        targetId,
        titlePrefix: '長輩關懷留影',
        category: firstCat,
        price: 0,
        unitOrDuration: '健康良好',
        locationOrStaff: '社區關懷班長',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍建檔，有空再回銀髮關懷主頁補填家屬聯絡資訊。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    case 'ind_assoc':
      return {
        targetId,
        titlePrefix: '聯誼會單位留影',
        category: firstCat,
        price: 0,
        unitOrDuration: '一般會員',
        locationOrStaff: '診所代表',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍建檔，有空再回公會聯誼主頁補填細節。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
    default:
      return {
        targetId,
        titlePrefix: 'AI 推廣見證素材',
        category: firstCat,
        price: 500,
        unitOrDuration: '月租體驗',
        locationOrStaff: '直銷推廣團隊',
        badgeTag: '光匣速拍・待微調',
        notes: '光匣速拍自動同步至系統主頁。',
        kitchenOrStation: 'GRILL',
        autoSequence: true,
        nextSeq: 1,
      };
  }
}

export function loadLightBoxAutoPublishConfig(): LightBoxAutoPublishConfig {
  const defaultTargetId = 'breakfast_pos';
  const fallback: LightBoxAutoPublishConfig = {
    enabled: false,
    activeTargetId: defaultTargetId,
    outlines: {
      [defaultTargetId]: getDefaultOutlineForTarget(defaultTargetId),
    },
    publishedCount: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(OUTLINE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LightBoxAutoPublishConfig>;
    const activeTargetId = parsed.activeTargetId || defaultTargetId;
    const outlines = { ...(parsed.outlines || {}) };
    if (!outlines[activeTargetId]) {
      outlines[activeTargetId] = getDefaultOutlineForTarget(activeTargetId);
    }
    return {
      enabled: Boolean(parsed.enabled),
      activeTargetId,
      outlines,
      publishedCount: Number(parsed.publishedCount) || 0,
      lastPublishedTitle: parsed.lastPublishedTitle,
      lastPublishedAt: parsed.lastPublishedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveLightBoxAutoPublishConfig(config: LightBoxAutoPublishConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OUTLINE_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(OUTLINE_UPDATE_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeLightBoxAutoPublishConfig(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key === OUTLINE_STORAGE_KEY) listener();
  };
  window.addEventListener(OUTLINE_UPDATE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(OUTLINE_UPDATE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function consumePendingErpBridgeRecords(): LightBoxNativePublishPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_ERP_BRIDGE_KEY);
    if (!raw) return [];
    window.localStorage.removeItem(PENDING_ERP_BRIDGE_KEY);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LightBoxNativePublishPayload[]) : [];
  } catch {
    return [];
  }
}

function enqueuePendingErpBridgeRecord(payload: LightBoxNativePublishPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PENDING_ERP_BRIDGE_KEY);
    const existing = raw ? (JSON.parse(raw) as LightBoxNativePublishPayload[]) : [];
    const next = Array.isArray(existing) ? [...existing.slice(-24), payload] : [payload];
    window.localStorage.setItem(PENDING_ERP_BRIDGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface AutoPublishNativeResult {
  targetMeta: LightBoxSystemTargetMeta;
  createdTitle: string;
  nextConfig: LightBoxAutoPublishConfig;
}

/**
 * Automatically publishes a captured photo/video directly into the target system's
 * native card/list data store using the locked uniform form outline, so every shot
 * immediately renders with the exact same layout as native cards on that system's main page.
 */
export async function publishLightBoxMediaToNativeSystem(
  mediaItem: LightBoxMediaItem,
  config: LightBoxAutoPublishConfig,
  options?: { memberMid?: string; operatorName?: string }
): Promise<AutoPublishNativeResult> {
  const targetMeta = getSystemTargetMeta(config.activeTargetId);
  const outline: LightBoxSystemFormOutline =
    config.outlines[targetMeta.id] || getDefaultOutlineForTarget(targetMeta.id);

  const seqNum = Math.max(1, Number(outline.nextSeq) || 1);
  const seqSuffix = outline.autoSequence ? ` #${String(seqNum).padStart(2, '0')}` : '';
  const baseTitle = outline.titlePrefix.trim() || targetMeta.label;
  const createdTitle = `${baseTitle}${seqSuffix}`;
  const noteWithBadge = `${outline.badgeTag ? `[${outline.badgeTag}] ` : ''}${outline.notes.trim()}`.trim();
  const operatorName = options?.operatorName?.trim() || '光匣快拍';
  const memberMid = options?.memberMid?.trim() || 'A-00064';
  const today = getTodayIsoDate();
  const nowStr = new Date().toLocaleDateString();

  // 1. Always save full-res/video reference into the system's LightBox Showcase Strip
  saveSystemLightBoxAttachment(targetMeta.systemId, targetMeta.label, mediaItem, {
    operatorName,
    erpRecordRef: `${outline.category} · ${createdTitle}`,
  });

  // 2. Prepare crisp native card image Data URL (compressed photo or video poster frame)
  let photoDataUrl = mediaItem.thumbnailDataUrl;
  if (mediaItem.kind === 'photo' && mediaItem.blob) {
    try {
      photoDataUrl = await compressLightBoxPhotoToDataUrl(mediaItem.blob, 960, 42000);
    } catch {
      photoDataUrl = mediaItem.thumbnailDataUrl;
    }
  }

  let createdRecordId: string | undefined;
  let dynamicRecord: Record<string, unknown> | undefined;

  // 3. Inject directly into the target system's native data store so main-page card layout matches 100%
  if (targetMeta.id === 'breakfast_pos') {
    const existingMenu = readPosStorage<BreakfastPosMenuItem[]>(
      POS_STORAGE_KEYS.MENU,
      getInitialPosMenuItems()
    );
    const chosenCat = outline.category.trim() || '人氣推薦';
    createdRecordId = `lbx-dish-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newDish: BreakfastPosMenuItem = {
      id: createdRecordId,
      category: chosenCat,
      name: createdTitle,
      price: Math.max(0, Number(outline.price) || 0),
      station: outline.kitchenOrStation === 'DRINK' ? 'DRINK' : 'GRILL',
      available: true,
      imageUrl: photoDataUrl,
      ...(mediaItem.kind === 'video' ? { lightBoxVideoId: mediaItem.id } : {}),
      bom: [],
    };
    writePosStorage(POS_STORAGE_KEYS.MENU, [newDish, ...existingMenu]);

    const existingCats = readPosStorage<string[]>(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, []);
    if (existingCats.length > 0 && !existingCats.includes(chosenCat)) {
      writePosStorage(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, [chosenCat, ...existingCats]);
    }
    writePosStorage(POS_STORAGE_KEYS.LOCAL_CUSTOMIZED, true);
  } else if (targetMeta.id === 'hair_salon_pos') {
    const validCat = SALON_CATEGORIES_FALLBACK.includes(outline.category)
      ? outline.category
      : SALON_CATEGORIES_FALLBACK[0];
    createdRecordId = `lbx-svc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newService = {
      id: createdRecordId,
      name: createdTitle,
      category: validCat,
      price: Math.max(0, Number(outline.price) || 0),
      durationMin: Math.max(15, Number(outline.unitOrDuration) || 60),
      station: outline.kitchenOrStation === 'ASSISTANT' ? 'ASSISTANT' : 'STYLIST',
      lengthSensitive: false,
      available: true,
      isHot: true,
      imageUrl: photoDataUrl,
      ...(mediaItem.kind === 'video' ? { lightBoxVideoId: mediaItem.id } : {}),
      description: [outline.locationOrStaff, noteWithBadge].filter(Boolean).join(' · '),
      bom: [],
    };
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(SALON_SERVICES_STORAGE_KEY);
        const existing = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
        const nextList = Array.isArray(existing) ? [newService, ...existing] : [newService];
        window.localStorage.setItem(SALON_SERVICES_STORAGE_KEY, JSON.stringify(nextList));
      } catch {
        // ignore quota errors
      }
    }
  } else if (
    targetMeta.workspaceSysKey &&
    targetMeta.workspaceSysKey !== 'EVENT_M' &&
    targetMeta.workspaceSysKey !== 'CONTACT_M' &&
    WORKSPACE_MODULE_SCHEMA[targetMeta.workspaceSysKey]
  ) {
    const sysKey = targetMeta.workspaceSysKey;
    const schema = WORKSPACE_MODULE_SCHEMA[sysKey];
    const prefix = sysKey.slice(0, 2) + (sysKey.endsWith('_M') ? 'M' : 'T');
    createdRecordId = `${prefix}-${String(Date.now()).slice(-5)}`;

    const rec: Record<string, unknown> = {
      ID: createdRecordId,
      [schema.catField]: outline.category || schema.cats[0],
      [schema.nameField]: createdTitle,
      照片連結: photoDataUrl,
      ...(mediaItem.kind === 'video' ? { 光匣影片ID: mediaItem.id } : {}),
      更新時間: nowStr,
    };

    switch (sysKey) {
      case 'BOOKING_M':
        rec['服務時長'] = Math.max(15, Number(outline.unitOrDuration) || 60);
        rec['費用'] = Math.max(0, Number(outline.price) || 0);
        rec['會面方式'] = outline.locationOrStaff || '實體面談 / 門店';
        rec['簡介'] = noteWithBadge;
        break;
      case 'PRODUCT_M':
        rec['價格'] = Math.max(0, Number(outline.price) || 0);
        rec['單位'] = outline.unitOrDuration || '盒';
        rec['備註'] = [outline.locationOrStaff, noteWithBadge].filter(Boolean).join(' · ');
        break;
      case 'FRUIT_M':
        rec['單價'] = Math.max(0, Number(outline.price) || 0);
        rec['單位'] = outline.unitOrDuration || '斤';
        rec['庫存量'] = 10;
        rec['產地'] = outline.locationOrStaff || '台灣在地';
        rec['供應商'] = operatorName;
        rec['備註'] = noteWithBadge;
        break;
      case 'GROCERY_M':
        rec['物品類別'] = '蔬菜水果';
        rec['存放位置'] = outline.locationOrStaff || '冷藏';
        rec['數量'] = Math.max(1, Number(outline.price) || 1);
        rec['單位'] = outline.unitOrDuration || '包';
        rec['購買日期'] = today;
        rec['有效期限'] = today;
        rec['備註'] = noteWithBadge;
        break;
      case 'NAIL_M':
        rec['指定美甲師'] = outline.locationOrStaff || operatorName;
        rec['預約日期'] = today;
        rec['預約時段'] = '14:00';
        rec['施作項目'] = outline.unitOrDuration || '造型設計';
        rec['預估金額'] = Math.max(0, Number(outline.price) || 0);
        rec['備註與需求'] = noteWithBadge;
        break;
      case 'TCM_M':
        rec['預約日期'] = today;
        rec['預約時段'] = '14:00';
        rec['負責推拿師'] = outline.locationOrStaff || operatorName;
        rec['部位與症狀'] = outline.unitOrDuration || '肩頸舒壓';
        rec['處置與備註'] = noteWithBadge;
        break;
      case 'ATOMY_M':
        rec['會員編號'] = `LBX-${String(seqNum).padStart(3, '0')}`;
        rec['推薦人'] = outline.locationOrStaff || operatorName;
        rec['線別'] = outline.unitOrDuration || '左線';
        rec['備註與需求'] = noteWithBadge;
        break;
      case 'ELDER_M':
        rec['長者編號'] = `EL-${String(seqNum).padStart(3, '0')}`;
        rec['班長'] = outline.locationOrStaff || operatorName;
        rec['關懷進度'] = outline.unitOrDuration || '健康良好';
        rec['健康與備註'] = noteWithBadge;
        break;
      case 'ASSOC_M':
        rec['負責人姓名'] = outline.locationOrStaff || operatorName;
        rec['擔任職務'] = outline.unitOrDuration || '一般會員';
        rec['繳費狀態'] = '本年度已繳';
        rec['備註'] = noteWithBadge;
        break;
      default:
        rec['備註'] = noteWithBadge;
        break;
    }

    dynamicRecord = rec;
    if (typeof window !== 'undefined') {
      try {
        const storageKey = `${FIVESTAR_STORAGE_PREFIX}${memberMid}_${sysKey}`;
        const raw = window.localStorage.getItem(storageKey);
        const existing = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
        const nextList = Array.isArray(existing) ? [rec, ...existing] : [rec];
        window.localStorage.setItem(storageKey, JSON.stringify(nextList));
      } catch {
        // ignore quota errors
      }
    }
  }

  const bridgePayload: LightBoxNativePublishPayload = {
    targetId: targetMeta.id,
    systemId: targetMeta.systemId,
    systemLabel: targetMeta.label,
    workspaceSysKey: targetMeta.workspaceSysKey,
    createdTitle,
    memberMid,
    operatorName,
    category: outline.category,
    price: Math.max(0, Number(outline.price) || 0),
    unitOrDuration: outline.unitOrDuration,
    locationOrStaff: outline.locationOrStaff,
    notes: noteWithBadge,
    photoDataUrl,
    date: today,
    recordId: createdRecordId,
    dynamicRecord,
  };

  if (
    targetMeta.workspaceSysKey === 'EVENT_M' ||
    targetMeta.workspaceSysKey === 'CONTACT_M' ||
    dynamicRecord
  ) {
    enqueuePendingErpBridgeRecord(bridgePayload);
  }

  // 4. Advance sequence counter and persist updated auto-publish config
  const nextOutline: LightBoxSystemFormOutline = {
    ...outline,
    nextSeq: seqNum + 1,
  };
  const nextConfig: LightBoxAutoPublishConfig = {
    ...config,
    outlines: {
      ...config.outlines,
      [targetMeta.id]: nextOutline,
    },
    publishedCount: (config.publishedCount || 0) + 1,
    lastPublishedTitle: createdTitle,
    lastPublishedAt: new Date().toISOString(),
  };
  saveLightBoxAutoPublishConfig(nextConfig);

  // 5. Broadcast native-published event so open main pages & ERP bridge sync immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(NATIVE_PUBLISHED_EVENT, {
        detail: bridgePayload,
      })
    );
  }

  return { targetMeta, createdTitle, nextConfig };
}

function readAllAttachments(): SystemLightBoxAttachment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SystemLightBoxAttachment[]) : [];
  } catch {
    return [];
  }
}

function writeAllAttachments(items: SystemLightBoxAttachment[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_STORED_ATTACHMENTS)));
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  } catch {
    // If localStorage is tight, trim oldest items and retry once
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
    } catch {
      // ignore quota failure
    }
  }
}

export function listSystemLightBoxAttachments(systemId?: string): SystemLightBoxAttachment[] {
  const all = readAllAttachments();
  if (!systemId) return all;
  return all.filter((item) => item.systemId === systemId);
}

export function saveSystemLightBoxAttachment(
  systemId: string,
  systemLabel: string,
  mediaItem: LightBoxMediaItem,
  options?: { operatorName?: string; erpRecordRef?: string }
): SystemLightBoxAttachment {
  const entry: SystemLightBoxAttachment = {
    id: `sysatt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    systemId,
    systemLabel,
    mediaId: mediaItem.id,
    kind: mediaItem.kind,
    name: mediaItem.name,
    mimeType: mediaItem.mimeType,
    aspectId: mediaItem.aspectId,
    aspectLabel: mediaItem.aspectLabel,
    width: mediaItem.width,
    height: mediaItem.height,
    sizeBytes: mediaItem.sizeBytes,
    durationSec: mediaItem.durationSec,
    watermarked: mediaItem.watermarked,
    createdAt: mediaItem.createdAt || new Date().toISOString(),
    thumbnailDataUrl: mediaItem.thumbnailDataUrl,
    operatorName: options?.operatorName,
    erpRecordRef: options?.erpRecordRef || mediaItem.erpRecordRef,
  };

  const existing = readAllAttachments().filter(
    (item) => !(item.systemId === systemId && item.mediaId === mediaItem.id)
  );
  writeAllAttachments([entry, ...existing]);
  return entry;
}

export function removeSystemLightBoxAttachment(attachmentId: string): void {
  const next = readAllAttachments().filter((item) => item.id !== attachmentId);
  writeAllAttachments(next);
}

export function subscribeSystemLightBoxAttachments(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener(UPDATE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(UPDATE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Hydrates the original high-res photo or playable video Blob from IndexedDB by mediaId.
 */
export async function loadLightBoxMediaById(mediaId: string): Promise<LightBoxMediaItem | null> {
  const all = await listLightBoxMedia();
  return all.find((item) => item.id === mediaId) || null;
}

/**
 * Converts a LightBox photo Blob into a crisp, Google-Sheets & localStorage safe JPEG Data URL
 * (default <= 42,000 chars) so purchased systems can save it directly into product/service/event records.
 */
export async function compressLightBoxPhotoToDataUrl(
  blob: Blob,
  maxLongEdge = 960,
  maxChars = 42000
): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法讀取光匣照片'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxLongEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    let w = Math.max(160, Math.round((img.naturalWidth || 800) * scale));
    let h = Math.max(120, Math.round((img.naturalHeight || 600) * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 不可用');

    let quality = 0.84;
    let result = '';

    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      result = canvas.toDataURL('image/jpeg', quality);
      if (result.length <= maxChars) return result;
      quality = Math.max(0.45, quality - 0.12);
      w = Math.max(240, Math.round(w * 0.84));
      h = Math.max(180, Math.round(h * 0.84));
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
