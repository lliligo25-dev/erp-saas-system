/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BREAKFAST_POS_THEMES,
  BreakfastPosThemeId,
  DEFAULT_CRUD_PASSCODE,
} from './breakfastPosEngine.ts';

export { BREAKFAST_POS_THEMES, DEFAULT_CRUD_PASSCODE };
export type { BreakfastPosThemeId };

export type SalonServiceCategory =
  | '洗剪造型'
  | '質感染髮'
  | '韓系燙髮'
  | '深層護髮'
  | '頭皮養護'
  | '店販髮品'
  | '超值套組';

export const SALON_SERVICE_CATEGORIES: SalonServiceCategory[] = [
  '洗剪造型',
  '質感染髮',
  '韓系燙髮',
  '深層護髮',
  '頭皮養護',
  '店販髮品',
  '超值套組',
];

export type SalonWorkStation = 'STYLIST' | 'ASSISTANT';

export type SalonHairLengthKey = 'SHORT' | 'MEDIUM' | 'LONG' | 'EXTRA_LONG';

export interface SalonHairLengthOption {
  key: SalonHairLengthKey;
  label: string;
  shortLabel: string;
  surcharge: number;
}

export const SALON_HAIR_LENGTH_OPTIONS: SalonHairLengthOption[] = [
  { key: 'SHORT', label: '短髮（耳上／齊肩）', shortLabel: '短髮', surcharge: 0 },
  { key: 'MEDIUM', label: '中長髮（鎖骨下）', shortLabel: '中長髮', surcharge: 200 },
  { key: 'LONG', label: '長髮（過胸）', shortLabel: '長髮', surcharge: 400 },
  { key: 'EXTRA_LONG', label: '過胸及腰超長髮', shortLabel: '及腰長髮', surcharge: 600 },
];

export interface SalonAddonOption {
  id: string;
  label: string;
  priceDelta: number;
}

export const SALON_ADDON_OPTIONS: SalonAddonOption[] = [
  { id: 'addon-amino', label: '胺基酸結構護髮', priceDelta: 300 },
  { id: 'addon-scalp-detox', label: '頭皮去角質淨化', priceDelta: 250 },
  { id: 'addon-milbon', label: '日本哥德式藥水升級', priceDelta: 400 },
  { id: 'addon-massage', label: '肩頸精油紓壓加時', priceDelta: 150 },
  { id: 'addon-steam', label: '微霧蒸氣導入護髮', priceDelta: 200 },
  { id: 'addon-brow', label: '質感霧面修眉', priceDelta: 150 },
  { id: 'addon-mini-oil', label: '居家旅行修護髮油', priceDelta: 180 },
];

export interface SalonStylist {
  id: string;
  name: string;
  title: string;
  commissionRate: number; // e.g. 0.45 = 45%
  designationFee: number;
  active: boolean;
}

export const DEFAULT_SALON_STYLISTS: SalonStylist[] = [
  {
    id: 'sty-kevin',
    name: 'Kevin 總監',
    title: '創意總監・結構剪裁',
    commissionRate: 0.45,
    designationFee: 200,
    active: true,
  },
  {
    id: 'sty-mila',
    name: 'Mila 資深',
    title: '資深設計師・韓系染燙',
    commissionRate: 0.4,
    designationFee: 100,
    active: true,
  },
  {
    id: 'sty-leo',
    name: 'Leo 設計師',
    title: '人氣設計師・男仕/質感造型',
    commissionRate: 0.38,
    designationFee: 0,
    active: true,
  },
  {
    id: 'sty-any',
    name: '現場不指定',
    title: '依現場輪序安排',
    commissionRate: 0.35,
    designationFee: 0,
    active: true,
  },
];

export interface SalonBomUsage {
  consumableId: string;
  qtyPerUnit: number;
}

export interface SalonServiceItem {
  id: string;
  name: string;
  category: SalonServiceCategory;
  price: number;
  durationMin: number;
  station: SalonWorkStation;
  lengthSensitive: boolean;
  available: boolean;
  isHot?: boolean;
  imageUrl?: string;
  lightBoxVideoId?: string;
  description?: string;
  allowedAddons?: string[];
  bom: SalonBomUsage[];
}

export interface SalonConsumableItem {
  id: string;
  name: string;
  category: '染膏與雙氧' | '燙髮藥水' | '護髮與頭療' | '洗護消耗品' | '店販商品';
  unit: string;
  stock: number;
  minStock: number;
  unitCost: number;
  supplier: string;
  lastRestockAt?: string;
}

export interface SalonStockMovement {
  id: string;
  createdAt: string;
  consumableId: string;
  consumableName: string;
  type: 'RESTOCK' | 'DEDUCT' | 'ADJUST';
  delta: number;
  unit: string;
  note: string;
}

export interface SalonOrderLine {
  lineId: string;
  serviceId: string;
  serviceName: string;
  category: SalonServiceCategory;
  station: SalonWorkStation;
  basePrice: number;
  hairLengthKey: SalonHairLengthKey;
  hairLengthLabel: string;
  lengthSurcharge: number;
  stylistId: string;
  stylistName: string;
  designationFee: number;
  addons: { id: string; label: string; priceDelta: number }[];
  unitPrice: number;
  qty: number;
  subtotal: number;
  durationMin: number;
  note?: string;
}

export type SalonVisitType = 'WALK_IN' | 'APPOINTMENT';

export type SalonServiceStage =
  | 'CHECKED_IN'
  | 'WASHING'
  | 'SERVICING'
  | 'STYLING'
  | 'DONE';

export type SalonPaymentMethod = 'CASH' | 'LINE_PAY' | 'CARD' | 'STORED_VALUE';

export interface SalonServiceTicket {
  id: string;
  ticketNo: string;
  createdAt: string;
  visitType: SalonVisitType;
  seatLabel: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  stylistId: string;
  stylistName: string;
  items: SalonOrderLine[];
  subtotal: number;
  discount: number;
  total: number;
  note?: string;
  formulaNote?: string;
  stage: SalonServiceStage;
  paymentStatus: 'UNPAID' | 'PAID';
  paymentMethod?: SalonPaymentMethod;
  cashReceived?: number;
  cashChange?: number;
  storedValueDeducted?: number;
  paidAt?: string;
  bomDeducted?: boolean;
}

export interface SalonHeldTicket {
  id: string;
  label: string;
  createdAt: string;
  visitType: SalonVisitType;
  seatLabel: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  stylistId: string;
  items: SalonOrderLine[];
  note: string;
}

export interface SalonClientLookPhoto {
  id: string;
  date: string;
  title: string;
  formula: string;
  stylistName: string;
  imageDataUrl: string;
}

export interface SalonClientProfile {
  id: string;
  name: string;
  phone: string;
  preferredStylistId: string;
  storedValueBalance: number;
  hairType: string;
  colorFormula: string;
  lastVisitDate: string;
  visitCount: number;
  totalSpent: number;
  notes: string;
  photos: SalonClientLookPhoto[];
}

export interface SalonCustomTexts {
  systemSubtitle: string;
  tabService: string;
  tabStation: string;
  tabCheckout: string;
  tabInventory: string;
  searchPlaceholder: string;
}

export const DEFAULT_SALON_CUSTOM_TEXTS: SalonCustomTexts = {
  systemSubtitle: '美髮沙龍 POS 智慧系統',
  tabService: '服務點選',
  tabStation: '現場進度',
  tabCheckout: '結帳業績',
  tabInventory: '染膏履歷',
  searchPlaceholder: '搜尋洗剪、染燙、護髮、髮品...',
};

export const SALON_STORAGE_KEYS = {
  SHOP_NAME: 'hair_salon_pos_shop_name_v1',
  BG_THEME: 'hair_salon_pos_bg_theme_v1',
  SERVICES: 'hair_salon_pos_services_v1',
  STYLISTS: 'hair_salon_pos_stylists_v1',
  TICKETS: 'hair_salon_pos_tickets_v1',
  HELD: 'hair_salon_pos_held_v1',
  CONSUMABLES: 'hair_salon_pos_consumables_v1',
  MOVEMENTS: 'hair_salon_pos_movements_v1',
  CLIENTS: 'hair_salon_pos_clients_v1',
  TICKET_SEQ: 'hair_salon_pos_ticket_seq_v1',
  CUSTOM_TEXTS: 'hair_salon_pos_custom_texts_v1',
} as const;

export const DEFAULT_SALON_CONSUMABLES: SalonConsumableItem[] = [
  {
    id: 'cons-dye-brown',
    name: '日本質感染膏（茶棕／霧灰系）',
    category: '染膏與雙氧',
    unit: 'g',
    stock: 1200,
    minStock: 300,
    unitCost: 2.8,
    supplier: '日系美髮代理',
  },
  {
    id: 'cons-ox',
    name: '雙氧乳 6% / 9%',
    category: '染膏與雙氧',
    unit: 'ml',
    stock: 2400,
    minStock: 500,
    unitCost: 0.45,
    supplier: '日系美髮代理',
  },
  {
    id: 'cons-perm',
    name: '韓系溫塑冷燙一二劑藥水',
    category: '燙髮藥水',
    unit: 'ml',
    stock: 1500,
    minStock: 400,
    unitCost: 1.6,
    supplier: '首爾沙龍直營',
  },
  {
    id: 'cons-keratin',
    name: '京喚羽／角蛋白結構護髮素',
    category: '護髮與頭療',
    unit: 'ml',
    stock: 1600,
    minStock: 350,
    unitCost: 2.4,
    supplier: '東京沙龍嚴選',
  },
  {
    id: 'cons-scalp',
    name: '草本頭療去角質精華油',
    category: '護髮與頭療',
    unit: 'ml',
    stock: 920,
    minStock: 250,
    unitCost: 3.2,
    supplier: '植萃芳療工坊',
  },
  {
    id: 'cons-shampoo',
    name: '胺基酸舒壓洗髮精（工作用）',
    category: '洗護消耗品',
    unit: 'ml',
    stock: 3200,
    minStock: 800,
    unitCost: 0.35,
    supplier: '台灣沙龍耗材',
  },
  {
    id: 'cons-retail-shampoo',
    name: '店販・琥珀植萃保濕洗髮精 500ml',
    category: '店販商品',
    unit: '瓶',
    stock: 18,
    minStock: 5,
    unitCost: 420,
    supplier: '品牌總代理',
  },
  {
    id: 'cons-retail-oil',
    name: '店販・黃金堅果修護髮油 100ml',
    category: '店販商品',
    unit: '瓶',
    stock: 14,
    minStock: 4,
    unitCost: 510,
    supplier: '品牌總代理',
  },
];

export const DEFAULT_SALON_SERVICES: SalonServiceItem[] = [
  {
    id: 'srv-cut-women',
    name: '韓系質感精剪（含舒壓洗吹）',
    category: '洗剪造型',
    price: 850,
    durationMin: 60,
    station: 'STYLIST',
    lengthSensitive: false,
    available: true,
    isHot: true,
    description: '依臉型輪廓設計層次線條，附肩頸舒壓洗髮與韓系吹整。',
    allowedAddons: ['addon-massage', 'addon-scalp-detox', 'addon-brow', 'addon-amino'],
    bom: [{ consumableId: 'cons-shampoo', qtyPerUnit: 25 }],
  },
  {
    id: 'srv-cut-men',
    name: '質感男仕漸層理容洗剪',
    category: '洗剪造型',
    price: 700,
    durationMin: 45,
    station: 'STYLIST',
    lengthSensitive: false,
    available: true,
    description: '俐落漸層推剪與頭頂紋理打薄，含冰涼控油洗髮造型。',
    allowedAddons: ['addon-scalp-detox', 'addon-brow', 'addon-massage'],
    bom: [{ consumableId: 'cons-shampoo', qtyPerUnit: 20 }],
  },
  {
    id: 'srv-wash-blow',
    name: '純舒壓精油洗髮吹整',
    category: '洗剪造型',
    price: 450,
    durationMin: 40,
    station: 'ASSISTANT',
    lengthSensitive: false,
    available: true,
    description: '雙重胺基酸潔淨＋熱敷肩頸舒壓＋蓬鬆電棒造型。',
    allowedAddons: ['addon-massage', 'addon-scalp-detox', 'addon-steam'],
    bom: [{ consumableId: 'cons-shampoo', qtyPerUnit: 25 }],
  },
  {
    id: 'srv-bang-style',
    name: '八字瀏海精修＋造型電棒',
    category: '洗剪造型',
    price: 350,
    durationMin: 25,
    station: 'STYLIST',
    lengthSensitive: false,
    available: true,
    description: '修飾顴骨線條的空氣八字瀏海微調與光澤吹整。',
    allowedAddons: ['addon-brow', 'addon-mini-oil'],
    bom: [],
  },
  {
    id: 'srv-color-single',
    name: '單色霧感茶棕質感染髮',
    category: '質感染髮',
    price: 2200,
    durationMin: 120,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '日系低氨溫和染膏，含染前頭皮隔離與護色鎖色洗護。',
    allowedAddons: ['addon-milbon', 'addon-amino', 'addon-scalp-detox', 'addon-steam'],
    bom: [
      { consumableId: 'cons-dye-brown', qtyPerUnit: 75 },
      { consumableId: 'cons-ox', qtyPerUnit: 90 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 30 },
    ],
  },
  {
    id: 'srv-color-balayage',
    name: '手刷光感線條挑染（Balayage）',
    category: '質感染髮',
    price: 3600,
    durationMin: 180,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '立體歐美／日雜光線挑染，長出布丁頭依然自然柔美。',
    allowedAddons: ['addon-milbon', 'addon-amino', 'addon-steam', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-dye-brown', qtyPerUnit: 110 },
      { consumableId: 'cons-ox', qtyPerUnit: 140 },
      { consumableId: 'cons-keratin', qtyPerUnit: 40 },
    ],
  },
  {
    id: 'srv-color-root',
    name: '新生髮根補染（3公分內）',
    category: '質感染髮',
    price: 1300,
    durationMin: 75,
    station: 'STYLIST',
    lengthSensitive: false,
    available: true,
    description: '精準銜接原有髮色無色差，含頭皮隔離與鎖色洗吹。',
    allowedAddons: ['addon-milbon', 'addon-amino', 'addon-scalp-detox'],
    bom: [
      { consumableId: 'cons-dye-brown', qtyPerUnit: 45 },
      { consumableId: 'cons-ox', qtyPerUnit: 55 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-perm-cloud',
    name: '韓系雲朵氣墊溫塑燙',
    category: '韓系燙髮',
    price: 3200,
    durationMin: 160,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '鬆軟自然 S 型大波浪，吹乾繞捲即成型、好整理不顯老。',
    allowedAddons: ['addon-milbon', 'addon-amino', 'addon-steam', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-perm', qtyPerUnit: 120 },
      { consumableId: 'cons-keratin', qtyPerUnit: 35 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 30 },
    ],
  },
  {
    id: 'srv-perm-straight',
    name: '縮毛矯正水光柔順離子燙',
    category: '韓系燙髮',
    price: 2900,
    durationMin: 150,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    description: '撫平毛躁自然捲，保留髮根空氣感、打造水光直髮。',
    allowedAddons: ['addon-milbon', 'addon-amino', 'addon-steam'],
    bom: [
      { consumableId: 'cons-perm', qtyPerUnit: 110 },
      { consumableId: 'cons-keratin', qtyPerUnit: 40 },
    ],
  },
  {
    id: 'srv-perm-root',
    name: '法式慵懶髮根蓬鬆燙',
    category: '韓系燙髮',
    price: 1600,
    durationMin: 90,
    station: 'STYLIST',
    lengthSensitive: false,
    available: true,
    description: '拯救細軟扁塌頭頂，無痕墊高髮根增厚視覺髮量。',
    allowedAddons: ['addon-scalp-detox', 'addon-amino', 'addon-massage'],
    bom: [
      { consumableId: 'cons-perm', qtyPerUnit: 65 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-treat-tokio',
    name: '日本京喚羽五段結構護髮',
    category: '深層護髮',
    price: 1800,
    durationMin: 60,
    station: 'ASSISTANT',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '凝聚結合羽絨角蛋白深層修護受損髮芯，光澤維持 4 週。',
    allowedAddons: ['addon-steam', 'addon-scalp-detox', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-keratin', qtyPerUnit: 75 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-treat-keratin',
    name: '水光絲滑角蛋白瞬效護髮',
    category: '深層護髮',
    price: 1200,
    durationMin: 45,
    station: 'ASSISTANT',
    lengthSensitive: true,
    available: true,
    description: '快速補水閉合毛鱗片，染燙後必備柔順打底護理。',
    allowedAddons: ['addon-steam', 'addon-massage', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-keratin', qtyPerUnit: 50 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-scalp-spa',
    name: '日式草本微霧頭療 SPA（60分）',
    category: '頭皮養護',
    price: 1500,
    durationMin: 60,
    station: 'ASSISTANT',
    lengthSensitive: false,
    available: true,
    isHot: true,
    description: '精油嗅吸、角質軟化、溫熱微霧蒸氣與頭部經絡深層紓壓。',
    allowedAddons: ['addon-massage', 'addon-amino', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-scalp', qtyPerUnit: 35 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-scalp-detox',
    name: '控油去角質頭皮淨化護理',
    category: '頭皮養護',
    price: 950,
    durationMin: 45,
    station: 'ASSISTANT',
    lengthSensitive: false,
    available: true,
    description: '深層清除毛囊油脂堆積，改善出油悶熱與扁塌異味。',
    allowedAddons: ['addon-massage', 'addon-steam'],
    bom: [
      { consumableId: 'cons-scalp', qtyPerUnit: 25 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 25 },
    ],
  },
  {
    id: 'srv-retail-shampoo',
    name: '琥珀植萃保濕洗髮精 500ml',
    category: '店販髮品',
    price: 980,
    durationMin: 5,
    station: 'ASSISTANT',
    lengthSensitive: false,
    available: true,
    description: '沙龍專用弱酸性胺基酸配方，染燙護色居家首選。',
    allowedAddons: ['addon-mini-oil'],
    bom: [{ consumableId: 'cons-retail-shampoo', qtyPerUnit: 1 }],
  },
  {
    id: 'srv-retail-oil',
    name: '黃金摩洛哥堅果修護髮油 100ml',
    category: '店販髮品',
    price: 1180,
    durationMin: 5,
    station: 'ASSISTANT',
    lengthSensitive: false,
    available: true,
    description: '抗熱防護不油膩，吹整前抹兩滴即現鏡面絲滑光澤。',
    allowedAddons: [],
    bom: [{ consumableId: 'cons-retail-oil', qtyPerUnit: 1 }],
  },
  {
    id: 'srv-combo-cut-color',
    name: '【人氣】剪＋質感染＋瞬效護髮套組',
    category: '超值套組',
    price: 3380,
    durationMin: 150,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '原價 $4,250，一次完成質感剪裁、霧感染髮與水光護髮。',
    allowedAddons: ['addon-milbon', 'addon-scalp-detox', 'addon-steam', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-dye-brown', qtyPerUnit: 75 },
      { consumableId: 'cons-ox', qtyPerUnit: 90 },
      { consumableId: 'cons-keratin', qtyPerUnit: 45 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 30 },
    ],
  },
  {
    id: 'srv-combo-cut-perm',
    name: '【煥新】剪＋韓系溫塑燙＋京喚羽護髮',
    category: '超值套組',
    price: 4680,
    durationMin: 190,
    station: 'STYLIST',
    lengthSensitive: true,
    available: true,
    isHot: true,
    description: '原價 $5,850，韓系氣墊大波浪搭配五段結構修護最划算。',
    allowedAddons: ['addon-milbon', 'addon-scalp-detox', 'addon-steam', 'addon-mini-oil'],
    bom: [
      { consumableId: 'cons-perm', qtyPerUnit: 120 },
      { consumableId: 'cons-keratin', qtyPerUnit: 75 },
      { consumableId: 'cons-shampoo', qtyPerUnit: 30 },
    ],
  },
];

export const DEFAULT_SALON_CLIENTS: SalonClientProfile[] = [
  {
    id: 'cli-001',
    name: '林雅婷',
    phone: '0912-345-678',
    preferredStylistId: 'sty-mila',
    storedValueBalance: 6800,
    hairType: '細軟微自然捲・易毛躁',
    colorFormula: '8-77 霧感茶棕 50g + 7-11 冷灰 20g + 6%雙氧 70ml（停留 28 分）',
    lastVisitDate: '2026-11-18',
    visitCount: 8,
    totalSpent: 26400,
    notes: '喜歡蓬鬆八字瀏海、洗頭水溫偏溫熱，不喜歡太香的髮油。',
    photos: [],
  },
  {
    id: 'cli-002',
    name: '陳品妤',
    phone: '0928-612-903',
    preferredStylistId: 'sty-kevin',
    storedValueBalance: 3500,
    hairType: '粗硬健康髮・髮量多',
    colorFormula: '日系焦糖奶茶 9-55 60g + 9%雙氧 60ml（全頭 30 分）',
    lastVisitDate: '2026-11-24',
    visitCount: 5,
    totalSpent: 19200,
    notes: '習慣每 3 個月修層次＋補染髮根，咖啡要無糖熱美式。',
    photos: [],
  },
  {
    id: 'cli-003',
    name: '張凱文',
    phone: '0933-801-224',
    preferredStylistId: 'sty-leo',
    storedValueBalance: 1500,
    hairType: '油性頭皮・直髮偏硬',
    colorFormula: '未染燙，固定 4 週修剪兩側漸層＋控油去角質',
    lastVisitDate: '2026-11-29',
    visitCount: 11,
    totalSpent: 11800,
    notes: '兩側推 3mm 漸層，瀏海保留微蓋眉。',
    photos: [],
  },
];

export function readSalonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeSalonStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getNextSalonTicketNo(): string {
  const prev = readSalonStorage<number>(SALON_STORAGE_KEYS.TICKET_SEQ, 0);
  const next = prev + 1;
  writeSalonStorage(SALON_STORAGE_KEYS.TICKET_SEQ, next);
  return `S${String(next).padStart(3, '0')}`;
}

export function calculateServiceMaterialCost(
  service: SalonServiceItem,
  consumables: SalonConsumableItem[]
): number {
  const map = new Map(consumables.map((c) => [c.id, c]));
  let total = 0;
  for (const b of service.bom || []) {
    const item = map.get(b.consumableId);
    if (item) {
      total += item.unitCost * b.qtyPerUnit;
    }
  }
  return Math.round(total);
}

export function applySalonTicketBom(
  ticket: SalonServiceTicket,
  services: SalonServiceItem[],
  consumables: SalonConsumableItem[]
): {
  nextConsumables: SalonConsumableItem[];
  movements: SalonStockMovement[];
} {
  if (ticket.bomDeducted) {
    return { nextConsumables: consumables, movements: [] };
  }
  const srvMap = new Map(services.map((s) => [s.id, s]));
  const deltaById = new Map<string, number>();

  for (const line of ticket.items) {
    const srv = srvMap.get(line.serviceId);
    if (!srv || !srv.bom?.length) continue;
    const lengthMultiplier =
      srv.lengthSensitive && line.hairLengthKey === 'EXTRA_LONG'
        ? 1.4
        : srv.lengthSensitive && line.hairLengthKey === 'LONG'
          ? 1.25
          : srv.lengthSensitive && line.hairLengthKey === 'MEDIUM'
            ? 1.1
            : 1;
    for (const usage of srv.bom) {
      const used = Math.round(usage.qtyPerUnit * line.qty * lengthMultiplier * 10) / 10;
      deltaById.set(usage.consumableId, (deltaById.get(usage.consumableId) || 0) + used);
    }
  }

  const nowIso = new Date().toISOString();
  const movements: SalonStockMovement[] = [];
  const nextConsumables = consumables.map((c) => {
    const used = deltaById.get(c.id);
    if (!used) return c;
    const nextStock = Math.max(0, Math.round((c.stock - used) * 10) / 10);
    movements.push({
      id: `smov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      consumableId: c.id,
      consumableName: c.name,
      type: 'DEDUCT',
      delta: -used,
      unit: c.unit,
      note: `工單 ${ticket.ticketNo}（${ticket.clientName || '現場客'}）施作扣減`,
    });
    return { ...c, stock: nextStock };
  });

  return { nextConsumables, movements };
}

export async function compressSalonPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('無法解析圖片格式'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('瀏覽器不支援畫布壓縮'));
          return;
        }
        const MAX_CHARS = 43000;
        const attempts: Array<{ maxEdge: number; quality: number }> = [
          { maxEdge: 720, quality: 0.72 },
          { maxEdge: 600, quality: 0.62 },
          { maxEdge: 480, quality: 0.52 },
          { maxEdge: 380, quality: 0.45 },
        ];
        let best = '';
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxEdge / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
          best = dataUrl;
          if (dataUrl.length <= MAX_CHARS) {
            resolve(dataUrl);
            return;
          }
        }
        resolve(best);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const SALON_STAGE_META: Record<
  SalonServiceStage,
  { label: string; nextStage?: SalonServiceStage; nextLabel?: string }
> = {
  CHECKED_IN: { label: '預約報到', nextStage: 'WASHING', nextLabel: '進入洗髮' },
  WASHING: { label: '洗髮中', nextStage: 'SERVICING', nextLabel: '開始剪染燙' },
  SERVICING: { label: '剪染燙施作中', nextStage: 'STYLING', nextLabel: '進入吹整' },
  STYLING: { label: '吹整完成', nextStage: 'DONE', nextLabel: '標記完單' },
  DONE: { label: '已完單' },
};

export const SALON_PAYMENT_LABELS: Record<SalonPaymentMethod, string> = {
  CASH: '現金結帳',
  LINE_PAY: 'LINE Pay',
  CARD: '信用卡',
  STORED_VALUE: '會員儲值扣款',
};
