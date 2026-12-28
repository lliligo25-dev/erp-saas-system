/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BREAKFAST_POS_MASTER_DEFAULT } from '../data/breakfastPosMasterDefault.ts';

export type BreakfastMenuCategory = string;

export type KitchenStation = 'GRILL' | 'DRINK';

export type PosPaymentMethod = '現金' | 'LINE Pay' | '街口支付' | '台灣 Pay / 刷卡';

export type TicketPaymentStatus = 'UNPAID' | 'PAID' | 'VOIDED';

export type TicketKitchenStatus = 'PENDING' | 'COOKING' | 'READY' | 'DONE' | 'VOIDED';

export interface BomIngredientUsage {
  ingredientId: string;
  qty: number;
}

export interface BreakfastPosMenuItem {
  id: string;
  category: BreakfastMenuCategory;
  name: string;
  price: number;
  station: KitchenStation;
  available: boolean;
  /** 餐點照片（未指定時自動依分類／品名套用內建免費實拍圖庫） */
  imageUrl?: string;
  /** 若由光匣錄影自動建立，儲存本機 IndexedDB 影片 ID 供卡片直接點擊播放 */
  lightBoxVideoId?: string;
  /** 產品專屬直播或影片網址（支援 YouTube Live / MP4 / WebM，可直接於商品卡片相片框播放） */
  liveVideoUrl?: string;
  /** 此品項允許顯示的客製加料快選標籤（未設定時顯示全部已啟用快選） */
  allowedModifiers?: string[];
  /** 餐點標準配方（BOM）：點餐／出餐時自動依此扣減進銷存庫存 */
  bom: BomIngredientUsage[];
}

export interface BreakfastIngredient {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  safetyStock: number;
  unitCost: number;
  supplier: string;
  updatedAt: string;
}

export const DEFAULT_INGREDIENT_CATEGORIES: string[] = [
  '主食麵粉',
  '肉品蛋類',
  '乳品醬料',
  '飲品茶包',
  '外帶包材',
];

export const DEFAULT_INGREDIENT_UNITS: string[] = [
  '片',
  '顆',
  '份',
  '杯份',
  '組',
  '包',
  '盒',
  '罐',
  '瓶',
  '斤',
  '公斤',
];

export type StockMovementType =
  | 'PURCHASE_IN'
  | 'POS_SALE_OUT'
  | 'VOID_RESTOCK'
  | 'WASTE_OUT'
  | 'AUDIT_ADJUST';

export interface StockMovementRecord {
  id: string;
  createdAt: string;
  ingredientId: string;
  ingredientName: string;
  unit: string;
  type: StockMovementType;
  deltaQty: number;
  afterStock: number;
  unitCost: number;
  totalCost: number;
  refCode: string;
  note: string;
}

export interface PosOrderLine {
  lineId: string;
  itemId: string;
  name: string;
  category: BreakfastMenuCategory;
  station: KitchenStation;
  unitPrice: number;
  unitCost: number;
  qty: number;
  modifiers: string[];
  extraPrice: number;
  cookedDone?: boolean;
}

export type PosOrderType = '內用' | '外用' | '外帶' | '預約自取';

export interface PosOrderTicket {
  id: string;
  queueNo: number;
  createdAt: string;
  shopName: string;
  orderType: PosOrderType;
  tableLabel: string;
  customerName?: string;
  customerPhone?: string;
  lines: PosOrderLine[];
  subtotal: number;
  discountAmount: number;
  discountLabel: string;
  totalAmount: number;
  estimatedFoodCost: number;
  paymentStatus: TicketPaymentStatus;
  paymentMethod?: PosPaymentMethod;
  cashReceived?: number;
  cashChange?: number;
  paidAt?: string;
  taxId?: string;
  kitchenStatus: TicketKitchenStatus;
  note: string;
  stockDeducted: boolean;
}

export interface PosHeldOrder {
  id: string;
  savedAt: string;
  orderType: PosOrderType;
  tableLabel: string;
  customerName?: string;
  customerPhone?: string;
  lines: PosOrderLine[];
  note: string;
}

export interface PosShiftClosureRecord {
  id: string;
  closedAt: string;
  shiftLabel: string;
  openingCashFloat: number;
  cashSales: number;
  linePaySales: number;
  jkoPaySales: number;
  cardSales: number;
  totalRevenue: number;
  totalFoodCost: number;
  grossProfit: number;
  grossMarginPct: number;
  orderCount: number;
  voidCount: number;
  expectedDrawerCash: number;
  actualDrawerCash: number;
  cashVariance: number;
  note: string;
}

export const POS_MENU_CATEGORIES: BreakfastMenuCategory[] = [
  '蛋餅',
  '吐司',
  '漢堡',
  '鐵板麵',
  '點心炸物',
  '飲品',
  '超值套餐',
];

export const POS_PAYMENT_METHODS: PosPaymentMethod[] = [
  '現金',
  'LINE Pay',
  '街口支付',
  '台灣 Pay / 刷卡',
];

export const POS_QUICK_MODIFIERS = [
  { label: '半熟蛋', extra: 0 },
  { label: '全熟蛋', extra: 0 },
  { label: '不加蔥', extra: 0 },
  { label: '吐司去邊', extra: 0 },
  { label: '切對半', extra: 0 },
  { label: '加起司 +10', extra: 10 },
  { label: '加蛋 +15', extra: 15 },
  { label: '加薯餅 +20', extra: 20 },
  { label: '升級大杯 +10', extra: 10 },
  { label: '微糖去冰', extra: 0 },
  { label: '無糖溫熱', extra: 0 },
  { label: '醬油膏分開', extra: 0 },
] as const;

export const POS_DINING_TABLES = [
  '1 號桌',
  '2 號桌',
  '3 號桌',
  '4 號桌',
  '5 號桌',
  '6 號桌',
  '7 號桌',
  '8 號桌',
  '9 號桌',
  '10 號桌',
  '11 號桌',
  '12 號桌',
];

const nowIso = () => new Date().toISOString();

export const DEFAULT_BREAKFAST_INGREDIENTS: BreakfastIngredient[] = [
  {
    id: 'ING-01',
    sku: 'BF-SKIN',
    name: '手工蛋餅皮',
    category: '主食麵粉',
    unit: '片',
    stock: 120,
    safetyStock: 40,
    unitCost: 6,
    supplier: '大發早點食材行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-02',
    sku: 'BF-EGG',
    name: 'CAS 洗選紅殼蛋',
    category: '肉品蛋類',
    unit: '顆',
    stock: 180,
    safetyStock: 60,
    unitCost: 6,
    supplier: '安心牧場鮮蛋配送',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-03',
    sku: 'BF-TOAST',
    name: '晨光鮮奶白吐司',
    category: '主食麵粉',
    unit: '片',
    stock: 140,
    safetyStock: 48,
    unitCost: 5,
    supplier: '金穗烘焙工廠',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-04',
    sku: 'BF-BUN',
    name: '芝麻漢堡麵包',
    category: '主食麵粉',
    unit: '顆',
    stock: 60,
    safetyStock: 24,
    unitCost: 10,
    supplier: '金穗烘焙工廠',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-05',
    sku: 'BF-CHEESE',
    name: '切達起司片',
    category: '乳品醬料',
    unit: '片',
    stock: 96,
    safetyStock: 30,
    unitCost: 7,
    supplier: '大發早點食材行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-06',
    sku: 'BF-HAM',
    name: '煙燻火腿片',
    category: '肉品蛋類',
    unit: '片',
    stock: 80,
    safetyStock: 25,
    unitCost: 8,
    supplier: '台灣良心肉品行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-07',
    sku: 'BF-PORK',
    name: '醃漬里肌豬排',
    category: '肉品蛋類',
    unit: '片',
    stock: 45,
    safetyStock: 20,
    unitCost: 19,
    supplier: '台灣良心肉品行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-08',
    sku: 'BF-CHICK',
    name: '原味卡啦雞腿排',
    category: '肉品蛋類',
    unit: '片',
    stock: 36,
    safetyStock: 18,
    unitCost: 26,
    supplier: '台灣良心肉品行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-09',
    sku: 'BF-NOODLE',
    name: '鐵板油麵＋醬包',
    category: '主食麵粉',
    unit: '份',
    stock: 50,
    safetyStock: 18,
    unitCost: 20,
    supplier: '大發早點食材行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-10',
    sku: 'BF-HASH',
    name: '黃金酥脆薯餅',
    category: '主食麵粉',
    unit: '片',
    stock: 70,
    safetyStock: 25,
    unitCost: 9,
    supplier: '大發早點食材行',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-11',
    sku: 'BF-TEA',
    name: '古早味決明子紅茶基底',
    category: '飲品茶包',
    unit: '杯份',
    stock: 160,
    safetyStock: 50,
    unitCost: 4,
    supplier: '寶島茶業批發',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-12',
    sku: 'BF-MILK',
    name: '營業用鮮乳 / 奶精基底',
    category: '乳品醬料',
    unit: '杯份',
    stock: 110,
    safetyStock: 35,
    unitCost: 7,
    supplier: '牧場直送冷鏈',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-13',
    sku: 'BF-SOY',
    name: '非基改原味豆漿',
    category: '飲品茶包',
    unit: '杯份',
    stock: 75,
    safetyStock: 25,
    unitCost: 7,
    supplier: '在地手工豆漿坊',
    updatedAt: nowIso(),
  },
  {
    id: 'ING-14',
    sku: 'BF-CUP',
    name: '500cc 早餐杯＋封口膜＋吸管',
    category: '外帶包材',
    unit: '組',
    stock: 220,
    safetyStock: 80,
    unitCost: 2,
    supplier: '宏泰餐飲包材',
    updatedAt: nowIso(),
  },
];

export const DEFAULT_POS_MENU_ITEMS: BreakfastPosMenuItem[] = [
  {
    id: 'M-01',
    category: '蛋餅',
    name: '原味手工蛋餅',
    price: 35,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-01', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-02',
    category: '蛋餅',
    name: '雙倍起司蛋餅',
    price: 50,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-01', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
      { ingredientId: 'ING-05', qty: 2 },
    ],
  },
  {
    id: 'M-03',
    category: '蛋餅',
    name: '火腿起司蛋餅',
    price: 55,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-01', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
      { ingredientId: 'ING-06', qty: 1 },
      { ingredientId: 'ING-05', qty: 1 },
    ],
  },
  {
    id: 'M-04',
    category: '蛋餅',
    name: '薯餅塔起司蛋餅',
    price: 60,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-01', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
      { ingredientId: 'ING-10', qty: 1 },
      { ingredientId: 'ING-05', qty: 1 },
    ],
  },
  {
    id: 'M-05',
    category: '吐司',
    name: '招牌火腿蛋吐司',
    price: 45,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-03', qty: 2 },
      { ingredientId: 'ING-06', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-06',
    category: '吐司',
    name: '嫩煎豬排蛋吐司',
    price: 65,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-03', qty: 2 },
      { ingredientId: 'ING-07', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-07',
    category: '吐司',
    name: '花生厚片吐司',
    price: 35,
    station: 'GRILL',
    available: true,
    bom: [{ ingredientId: 'ING-03', qty: 2 }],
  },
  {
    id: 'M-08',
    category: '漢堡',
    name: '香煎卡啦雞腿堡',
    price: 75,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-04', qty: 1 },
      { ingredientId: 'ING-08', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-09',
    category: '漢堡',
    name: '豬排起司蛋漢堡',
    price: 70,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-04', qty: 1 },
      { ingredientId: 'ING-07', qty: 1 },
      { ingredientId: 'ING-05', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-10',
    category: '鐵板麵',
    name: '蘑菇鐵板麵加蛋',
    price: 65,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-09', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-11',
    category: '鐵板麵',
    name: '黑胡椒鐵板麵加豬排蛋',
    price: 95,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-09', qty: 1 },
      { ingredientId: 'ING-07', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
    ],
  },
  {
    id: 'M-12',
    category: '點心炸物',
    name: '黃金酥脆薯餅（2片）',
    price: 40,
    station: 'GRILL',
    available: true,
    bom: [{ ingredientId: 'ING-10', qty: 2 }],
  },
  {
    id: 'M-13',
    category: '飲品',
    name: '招牌大冰奶',
    price: 30,
    station: 'DRINK',
    available: true,
    bom: [
      { ingredientId: 'ING-11', qty: 1 },
      { ingredientId: 'ING-12', qty: 1 },
      { ingredientId: 'ING-14', qty: 1 },
    ],
  },
  {
    id: 'M-14',
    category: '飲品',
    name: '古早味決明子紅茶',
    price: 20,
    station: 'DRINK',
    available: true,
    bom: [
      { ingredientId: 'ING-11', qty: 1 },
      { ingredientId: 'ING-14', qty: 1 },
    ],
  },
  {
    id: 'M-15',
    category: '飲品',
    name: '非基改豆漿紅茶',
    price: 30,
    station: 'DRINK',
    available: true,
    bom: [
      { ingredientId: 'ING-11', qty: 1 },
      { ingredientId: 'ING-13', qty: 1 },
      { ingredientId: 'ING-14', qty: 1 },
    ],
  },
  {
    id: 'M-16',
    category: '超值套餐',
    name: 'A 餐｜豬排蛋吐司＋薯餅＋大冰奶',
    price: 105,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-03', qty: 2 },
      { ingredientId: 'ING-07', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
      { ingredientId: 'ING-10', qty: 1 },
      { ingredientId: 'ING-11', qty: 1 },
      { ingredientId: 'ING-12', qty: 1 },
      { ingredientId: 'ING-14', qty: 1 },
    ],
  },
  {
    id: 'M-17',
    category: '超值套餐',
    name: 'B 餐｜雙倍起司蛋餅＋大冰奶',
    price: 75,
    station: 'GRILL',
    available: true,
    bom: [
      { ingredientId: 'ING-01', qty: 1 },
      { ingredientId: 'ING-02', qty: 1 },
      { ingredientId: 'ING-05', qty: 2 },
      { ingredientId: 'ING-11', qty: 1 },
      { ingredientId: 'ING-12', qty: 1 },
      { ingredientId: 'ING-14', qty: 1 },
    ],
  },
];

export const POS_STORAGE_KEYS = {
  MENU: 'breakfast_pos_menu_v2',
  TICKETS: 'breakfast_pos_tickets_v2',
  INGREDIENTS: 'breakfast_pos_ingredients_v2',
  MOVEMENTS: 'breakfast_pos_stock_movements_v2',
  HELD_ORDERS: 'breakfast_pos_held_orders_v2',
  SHIFT_CLOSURES: 'breakfast_pos_shift_closures_v2',
  QUEUE_SEQ: 'breakfast_pos_queue_seq_v2',
  CUSTOM_MENU_CATEGORIES: 'breakfast_pos_custom_menu_categories_v1',
  CUSTOM_MODIFIERS: 'breakfast_pos_custom_modifiers_v1',
  CUSTOM_TABLES: 'breakfast_pos_custom_tables_v1',
  CUSTOM_ING_CATEGORIES: 'breakfast_pos_custom_ing_categories_v1',
  CUSTOM_SUPPLIERS: 'breakfast_pos_custom_suppliers_v1',
  CUSTOM_UNITS: 'breakfast_pos_custom_units_v1',
  MENU_CATEGORIES_LIST: 'breakfast_pos_menu_categories_v2',
  MODIFIERS_LIST: 'breakfast_pos_modifiers_v2',
  TABLES_LIST: 'breakfast_pos_tables_v2',
  ING_CATEGORIES_LIST: 'breakfast_pos_ing_categories_v2',
  SUPPLIERS_LIST: 'breakfast_pos_suppliers_v2',
  UNITS_LIST: 'breakfast_pos_units_v2',
  BG_THEME: 'breakfast_pos_bg_theme_v1',
  CRUD_PASSCODE: 'breakfast_pos_crud_passcode_v1',
  SHOP_NAME: 'breakfast_pos_shop_name_v1',
  CUSTOM_TEXTS: 'breakfast_pos_custom_texts_v1',
  MOBILE_PHOTO_COLS: 'breakfast_pos_mobile_photo_cols_v1',
  MOBILE_PHOTO_COLS_USER_SET: 'breakfast_pos_mobile_photo_cols_user_set_v1',
  MASTER_VERSION: 'breakfast_pos_master_version_v1',
  LOCAL_CUSTOMIZED: 'breakfast_pos_local_customized_v1',
} as const;

export const DEFAULT_CRUD_PASSCODE = '8888';

export interface BreakfastPosCustomTexts {
  systemTitle: string;
  orderBannerTitle: string;
  orderBannerHint: string;
  receiptSubtitle: string;
  tabPos: string;
  tabKitchen: string;
  tabCheckout: string;
  tabInventory: string;
  tabPlans: string;
}

export const DEFAULT_POS_CUSTOM_TEXTS: BreakfastPosCustomTexts = {
  systemTitle: '專屬早餐店 POS 系統',
  orderBannerTitle: '櫃檯點餐與桌況總覽',
  orderBannerHint: '點選桌號立即開單或加點',
  receiptSubtitle: '電子交易明細憑證',
  tabPos: '點餐 POS',
  tabKitchen: '廚房出餐',
  tabCheckout: '結帳日結',
  tabInventory: '進銷存',
  tabPlans: '方案與立牌',
};

export function loadBreakfastPosCustomTexts(): BreakfastPosCustomTexts {
  const base = BREAKFAST_POS_MASTER_DEFAULT?.customTexts || DEFAULT_POS_CUSTOM_TEXTS;
  const saved = readPosStorage<Partial<BreakfastPosCustomTexts>>(
    POS_STORAGE_KEYS.CUSTOM_TEXTS,
    {}
  );
  return {
    systemTitle: saved.systemTitle?.trim() || base.systemTitle || DEFAULT_POS_CUSTOM_TEXTS.systemTitle,
    orderBannerTitle:
      saved.orderBannerTitle?.trim() || base.orderBannerTitle || DEFAULT_POS_CUSTOM_TEXTS.orderBannerTitle,
    orderBannerHint:
      saved.orderBannerHint?.trim() || base.orderBannerHint || DEFAULT_POS_CUSTOM_TEXTS.orderBannerHint,
    receiptSubtitle:
      saved.receiptSubtitle?.trim() || base.receiptSubtitle || DEFAULT_POS_CUSTOM_TEXTS.receiptSubtitle,
    tabPos: saved.tabPos?.trim() || base.tabPos || DEFAULT_POS_CUSTOM_TEXTS.tabPos,
    tabKitchen: saved.tabKitchen?.trim() || base.tabKitchen || DEFAULT_POS_CUSTOM_TEXTS.tabKitchen,
    tabCheckout: saved.tabCheckout?.trim() || base.tabCheckout || DEFAULT_POS_CUSTOM_TEXTS.tabCheckout,
    tabInventory:
      saved.tabInventory?.trim() || base.tabInventory || DEFAULT_POS_CUSTOM_TEXTS.tabInventory,
    tabPlans: saved.tabPlans?.trim() || base.tabPlans || DEFAULT_POS_CUSTOM_TEXTS.tabPlans,
  };
}

export function saveBreakfastPosCustomTexts(
  texts: BreakfastPosCustomTexts
): BreakfastPosCustomTexts {
  const normalized: BreakfastPosCustomTexts = {
    systemTitle: texts.systemTitle.trim() || DEFAULT_POS_CUSTOM_TEXTS.systemTitle,
    orderBannerTitle: texts.orderBannerTitle.trim() || DEFAULT_POS_CUSTOM_TEXTS.orderBannerTitle,
    orderBannerHint: texts.orderBannerHint.trim() || DEFAULT_POS_CUSTOM_TEXTS.orderBannerHint,
    receiptSubtitle: texts.receiptSubtitle.trim() || DEFAULT_POS_CUSTOM_TEXTS.receiptSubtitle,
    tabPos: texts.tabPos.trim() || DEFAULT_POS_CUSTOM_TEXTS.tabPos,
    tabKitchen: texts.tabKitchen.trim() || DEFAULT_POS_CUSTOM_TEXTS.tabKitchen,
    tabCheckout: texts.tabCheckout.trim() || DEFAULT_POS_CUSTOM_TEXTS.tabCheckout,
    tabInventory: texts.tabInventory.trim() || DEFAULT_POS_CUSTOM_TEXTS.tabInventory,
    tabPlans: texts.tabPlans.trim() || DEFAULT_POS_CUSTOM_TEXTS.tabPlans,
  };
  writePosStorage(POS_STORAGE_KEYS.CUSTOM_TEXTS, normalized);
  return normalized;
}

export type BreakfastPosThemeId =
  | 'midnight'
  | 'obsidian'
  | 'espresso'
  | 'cocoa'
  | 'wine'
  | 'plum'
  | 'indigo'
  | 'ocean'
  | 'teal'
  | 'forest'
  | 'olive'
  | 'bronze'
  | 'snow'
  | 'cream'
  | 'latte'
  | 'butter'
  | 'apricot'
  | 'sakura'
  | 'lavender'
  | 'sky'
  | 'glacier'
  | 'matcha'
  | 'sage'
  | 'sand';

export interface BreakfastPosThemeOption {
  id: BreakfastPosThemeId;
  label: string;
  canvasHex: string;
  cardHex: string;
  isLight: boolean;
}

export const BREAKFAST_POS_THEMES: BreakfastPosThemeOption[] = [
  // 12 Dark Themes
  { id: 'midnight', label: '深夜炭黑', canvasHex: '#020617', cardHex: '#0f172a', isLight: false },
  { id: 'obsidian', label: '黑曜純墨', canvasHex: '#09090b', cardHex: '#18181b', isLight: false },
  { id: 'espresso', label: '烘培咖啡', canvasHex: '#160e0a', cardHex: '#231711', isLight: false },
  { id: 'cocoa', label: '暖棕可可', canvasHex: '#1e1510', cardHex: '#2e2119', isLight: false },
  { id: 'wine', label: '勃根地紅', canvasHex: '#1b0a10', cardHex: '#2c121c', isLight: false },
  { id: 'plum', label: '暮色梅紫', canvasHex: '#160b21', cardHex: '#251436', isLight: false },
  { id: 'indigo', label: '星夜靛紫', canvasHex: '#0b0d26', cardHex: '#161940', isLight: false },
  { id: 'ocean', label: '海洋靛藍', canvasHex: '#051126', cardHex: '#0c1f3d', isLight: false },
  { id: 'teal', label: '深海孔雀', canvasHex: '#04181c', cardHex: '#0a292f', isLight: false },
  { id: 'forest', label: '森林墨綠', canvasHex: '#051611', cardHex: '#0b241c', isLight: false },
  { id: 'olive', label: '橄欖軍綠', canvasHex: '#111609', cardHex: '#1d2511', isLight: false },
  { id: 'bronze', label: '古銅琥珀', canvasHex: '#1a1308', cardHex: '#2b200e', isLight: false },
  // 12 Light Themes
  { id: 'snow', label: '極簡純白', canvasHex: '#eef2f6', cardHex: '#ffffff', isLight: true },
  { id: 'cream', label: '晨光奶油', canvasHex: '#f4ede1', cardHex: '#fffdf8', isLight: true },
  { id: 'latte', label: '焦糖拿鐵', canvasHex: '#eee2d1', cardHex: '#fcf8f1', isLight: true },
  { id: 'butter', label: '蜂蜜奶油', canvasHex: '#f8efd4', cardHex: '#fffdf2', isLight: true },
  { id: 'apricot', label: '日出杏桃', canvasHex: '#f8e7d9', cardHex: '#fffaf5', isLight: true },
  { id: 'sakura', label: '櫻花淡粉', canvasHex: '#f7e6ec', cardHex: '#fff9fb', isLight: true },
  { id: 'lavender', label: '薰衣草霧', canvasHex: '#ede7fb', cardHex: '#fbf9ff', isLight: true },
  { id: 'sky', label: '晴空蔚藍', canvasHex: '#e3f0fc', cardHex: '#f8fbff', isLight: true },
  { id: 'glacier', label: '冰川薄荷', canvasHex: '#e0f2f3', cardHex: '#f6fcfc', isLight: true },
  { id: 'matcha', label: '抹茶晴空', canvasHex: '#e6f0e8', cardHex: '#f9fcf9', isLight: true },
  { id: 'sage', label: '鼠尾草綠', canvasHex: '#e9ecdf', cardHex: '#fafbf6', isLight: true },
  { id: 'sand', label: '暖灰亞麻', canvasHex: '#eae7e1', cardHex: '#faf9f7', isLight: true },
];

export function readPosStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writePosStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

/** 讀取可完整增訂、修改與刪除的字串選項清單（自動相容舊版自訂清單） */
export function loadEditableStringList(
  v2Key: string,
  legacyCustomKey: string,
  defaults: string[]
): string[] {
  if (typeof window === 'undefined') return [...defaults];
  try {
    const rawV2 = window.localStorage.getItem(v2Key);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
      }
    }
  } catch {
    // fallback to merge
  }
  const legacyCustom = readPosStorage<string[]>(legacyCustomKey, []);
  return Array.from(new Set([...defaults, ...legacyCustom]));
}

/** 計算餐點標準食材成本（依目前進銷存單位進價） */
export function calculateDishFoodCost(
  dish: BreakfastPosMenuItem,
  ingredients: BreakfastIngredient[]
): number {
  const map = new Map(ingredients.map((i) => [i.id, i]));
  return dish.bom.reduce((sum, u) => {
    const ing = map.get(u.ingredientId);
    return sum + (ing ? ing.unitCost * u.qty : 0);
  }, 0);
}

/** 檢查某道餐點是否因原物料不足而無法供應（或預警） */
export function getDishStockWarning(
  dish: BreakfastPosMenuItem,
  ingredients: BreakfastIngredient[]
): { outOfStock: boolean; lowStock: boolean; missingNames: string[] } {
  const map = new Map(ingredients.map((i) => [i.id, i]));
  const missingNames: string[] = [];
  let lowStock = false;
  for (const u of dish.bom) {
    const ing = map.get(u.ingredientId);
    if (!ing) continue;
    if (ing.stock < u.qty) {
      missingNames.push(ing.name);
    } else if (ing.stock <= ing.safetyStock) {
      lowStock = true;
    }
  }
  return { outOfStock: missingNames.length > 0, lowStock, missingNames };
}

/** 依點餐明細自動扣減（direction=-1）或退單回補（direction=+1）原物料庫存並產生進銷存流水 */
export function applyOrderBomToInventory(params: {
  ticketId: string;
  lines: PosOrderLine[];
  menuItems: BreakfastPosMenuItem[];
  ingredients: BreakfastIngredient[];
  direction: -1 | 1;
}): {
  nextIngredients: BreakfastIngredient[];
  newMovements: StockMovementRecord[];
} {
  const { ticketId, lines, menuItems, ingredients, direction } = params;
  const menuMap = new Map(menuItems.map((m) => [m.id, m]));
  const usageByIng = new Map<string, number>();

  for (const line of lines) {
    const dish = menuMap.get(line.itemId);
    if (dish && dish.bom.length > 0) {
      for (const bomItem of dish.bom) {
        usageByIng.set(
          bomItem.ingredientId,
          (usageByIng.get(bomItem.ingredientId) || 0) + bomItem.qty * line.qty
        );
      }
    }
    // 加料客製自動連動扣蛋／起司／薯餅
    for (const mod of line.modifiers) {
      if (mod.includes('加蛋')) {
        usageByIng.set('ING-02', (usageByIng.get('ING-02') || 0) + line.qty);
      }
      if (mod.includes('加起司')) {
        usageByIng.set('ING-05', (usageByIng.get('ING-05') || 0) + line.qty);
      }
      if (mod.includes('加薯餅')) {
        usageByIng.set('ING-10', (usageByIng.get('ING-10') || 0) + line.qty);
      }
    }
  }

  const ts = nowIso();
  const newMovements: StockMovementRecord[] = [];
  const nextIngredients = ingredients.map((ing) => {
    const totalQty = usageByIng.get(ing.id);
    if (!totalQty) return ing;
    const delta = totalQty * direction;
    const afterStock = Math.max(0, Math.round((ing.stock + delta) * 100) / 100);
    newMovements.push({
      id: `MV-${Date.now().toString().slice(-6)}-${ing.id.slice(-2)}`,
      createdAt: ts,
      ingredientId: ing.id,
      ingredientName: ing.name,
      unit: ing.unit,
      type: direction === -1 ? 'POS_SALE_OUT' : 'VOID_RESTOCK',
      deltaQty: delta,
      afterStock,
      unitCost: ing.unitCost,
      totalCost: Math.abs(delta) * ing.unitCost,
      refCode: ticketId,
      note: direction === -1 ? `POS 點餐自動扣料 (${ticketId})` : `退單作廢庫存回補 (${ticketId})`,
    });
    return {
      ...ing,
      stock: afterStock,
      updatedAt: ts,
    };
  });

  return { nextIngredients, newMovements };
}

export function exportPosCsvDownload(filename: string, rows: string[][]): void {
  const csv =
    '\uFEFF' +
    rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface BreakfastPosModifierOption {
  label: string;
  extra: number;
  enabled?: boolean;
}

export interface BreakfastPosMasterSnapshot {
  version: string;
  updatedAt: string;
  shopName: string;
  customTexts: BreakfastPosCustomTexts;
  bgTheme: BreakfastPosThemeId;
  menu: BreakfastPosMenuItem[];
  ingredients: BreakfastIngredient[];
  menuCategories: string[];
  modifiers: BreakfastPosModifierOption[];
  tables: string[];
  ingCategories: string[];
  suppliers: string[];
  units: string[];
  mobilePhotoCols: 1 | 2;
}

export function getBakedInMasterDefault(): BreakfastPosMasterSnapshot | null {
  return BREAKFAST_POS_MASTER_DEFAULT;
}

export function getInitialPosShopName(): string {
  return BREAKFAST_POS_MASTER_DEFAULT?.shopName || '晨光手作早餐店';
}

export function getInitialPosMenuItems(): BreakfastPosMenuItem[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.menu && BREAKFAST_POS_MASTER_DEFAULT.menu.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.menu
    : DEFAULT_POS_MENU_ITEMS;
}

export function getInitialPosIngredients(): BreakfastIngredient[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.ingredients &&
    BREAKFAST_POS_MASTER_DEFAULT.ingredients.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.ingredients
    : DEFAULT_BREAKFAST_INGREDIENTS;
}

export function getInitialPosBgTheme(): BreakfastPosThemeId {
  const candidate = BREAKFAST_POS_MASTER_DEFAULT?.bgTheme;
  return candidate && BREAKFAST_POS_THEMES.some((t) => t.id === candidate)
    ? candidate
    : 'midnight';
}

export function getInitialPosMenuCategories(): string[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.menuCategories &&
    BREAKFAST_POS_MASTER_DEFAULT.menuCategories.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.menuCategories
    : POS_MENU_CATEGORIES;
}

export function getInitialPosModifiers(): BreakfastPosModifierOption[] {
  if (
    BREAKFAST_POS_MASTER_DEFAULT?.modifiers &&
    BREAKFAST_POS_MASTER_DEFAULT.modifiers.length > 0
  ) {
    return BREAKFAST_POS_MASTER_DEFAULT.modifiers.map((m) => ({
      label: m.label,
      extra: m.extra,
      enabled: m.enabled !== false,
    }));
  }
  return POS_QUICK_MODIFIERS.map((m) => ({ label: m.label, extra: m.extra, enabled: true }));
}

export function getInitialPosTables(): string[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.tables && BREAKFAST_POS_MASTER_DEFAULT.tables.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.tables
    : POS_DINING_TABLES;
}

export function getInitialPosIngCategories(): string[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.ingCategories &&
    BREAKFAST_POS_MASTER_DEFAULT.ingCategories.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.ingCategories
    : DEFAULT_INGREDIENT_CATEGORIES;
}

export function getInitialPosUnits(): string[] {
  return BREAKFAST_POS_MASTER_DEFAULT?.units && BREAKFAST_POS_MASTER_DEFAULT.units.length > 0
    ? BREAKFAST_POS_MASTER_DEFAULT.units
    : DEFAULT_INGREDIENT_UNITS;
}

export function getInitialPosSuppliers(fallbackSuppliers: string[]): string[] {
  if (
    BREAKFAST_POS_MASTER_DEFAULT?.suppliers &&
    BREAKFAST_POS_MASTER_DEFAULT.suppliers.length > 0
  ) {
    return BREAKFAST_POS_MASTER_DEFAULT.suppliers;
  }
  return fallbackSuppliers;
}

export function getInitialMobilePhotoCols(): 1 | 2 {
  return BREAKFAST_POS_MASTER_DEFAULT?.mobilePhotoCols === 1 ? 1 : 2;
}

export function isLocalPosCustomized(): boolean {
  return readPosStorage<boolean>(POS_STORAGE_KEYS.LOCAL_CUSTOMIZED, false);
}

export function markLocalPosCustomized(customized = true): void {
  writePosStorage(POS_STORAGE_KEYS.LOCAL_CUSTOMIZED, customized);
}

export function getAppliedMasterVersion(): string {
  return readPosStorage<string>(POS_STORAGE_KEYS.MASTER_VERSION, '');
}

/** 收集目前瀏覽器已完成修改的早餐店 POS 完整設定（不含即時點餐／掛單／流水帳，讓新會員開機乾淨一致） */
export function collectCurrentBreakfastMasterSnapshot(overrides?: {
  shopName?: string;
  customTexts?: BreakfastPosCustomTexts;
  bgTheme?: BreakfastPosThemeId;
  menu?: BreakfastPosMenuItem[];
  ingredients?: BreakfastIngredient[];
}): BreakfastPosMasterSnapshot {
  const now = new Date().toISOString();
  const menu =
    overrides?.menu ?? readPosStorage<BreakfastPosMenuItem[]>(POS_STORAGE_KEYS.MENU, getInitialPosMenuItems());
  const ingredients =
    overrides?.ingredients ??
    readPosStorage<BreakfastIngredient[]>(POS_STORAGE_KEYS.INGREDIENTS, getInitialPosIngredients());
  const shopName = (
    overrides?.shopName ?? readPosStorage<string>(POS_STORAGE_KEYS.SHOP_NAME, getInitialPosShopName())
  ).trim() || '晨光手作早餐店';
  const customTexts = overrides?.customTexts ?? loadBreakfastPosCustomTexts();
  const savedTheme =
    overrides?.bgTheme ?? readPosStorage<string>(POS_STORAGE_KEYS.BG_THEME, getInitialPosBgTheme());
  const bgTheme: BreakfastPosThemeId = BREAKFAST_POS_THEMES.some((t) => t.id === savedTheme)
    ? (savedTheme as BreakfastPosThemeId)
    : 'midnight';

  const menuCategories = loadEditableStringList(
    POS_STORAGE_KEYS.MENU_CATEGORIES_LIST,
    POS_STORAGE_KEYS.CUSTOM_MENU_CATEGORIES,
    getInitialPosMenuCategories()
  );

  const savedModifiersV2 = readPosStorage<BreakfastPosModifierOption[] | null>(
    POS_STORAGE_KEYS.MODIFIERS_LIST,
    null
  );
  let modifiers: BreakfastPosModifierOption[];
  if (savedModifiersV2 && savedModifiersV2.length > 0) {
    modifiers = savedModifiersV2.map((m) => ({
      label: m.label,
      extra: Number(m.extra) || 0,
      enabled: m.enabled !== false,
    }));
  } else {
    const legacyCustom = readPosStorage<Array<{ label: string; extra: number }>>(
      POS_STORAGE_KEYS.CUSTOM_MODIFIERS,
      []
    );
    const merged = [...getInitialPosModifiers()];
    for (const item of legacyCustom) {
      if (!merged.some((m) => m.label === item.label)) {
        merged.push({ label: item.label, extra: Number(item.extra) || 0, enabled: true });
      }
    }
    modifiers = merged;
  }

  const tables = loadEditableStringList(
    POS_STORAGE_KEYS.TABLES_LIST,
    POS_STORAGE_KEYS.CUSTOM_TABLES,
    getInitialPosTables()
  );

  const ingCategories = loadEditableStringList(
    POS_STORAGE_KEYS.ING_CATEGORIES_LIST,
    POS_STORAGE_KEYS.CUSTOM_ING_CATEGORIES,
    getInitialPosIngCategories()
  );

  const baseSuppliers = Array.from(new Set(ingredients.map((i) => i.supplier).filter(Boolean)));
  const suppliers = loadEditableStringList(
    POS_STORAGE_KEYS.SUPPLIERS_LIST,
    POS_STORAGE_KEYS.CUSTOM_SUPPLIERS,
    getInitialPosSuppliers(baseSuppliers.length > 0 ? baseSuppliers : ['大發早點食材行'])
  );

  const units = loadEditableStringList(
    POS_STORAGE_KEYS.UNITS_LIST,
    POS_STORAGE_KEYS.CUSTOM_UNITS,
    getInitialPosUnits()
  );

  const savedCols = readPosStorage<number>(
    POS_STORAGE_KEYS.MOBILE_PHOTO_COLS,
    getInitialMobilePhotoCols()
  );
  const mobilePhotoCols: 1 | 2 = savedCols === 1 ? 1 : 2;

  return {
    version: now,
    updatedAt: now,
    shopName,
    customTexts,
    bgTheme,
    menu,
    ingredients,
    menuCategories,
    modifiers,
    tables,
    ingCategories,
    suppliers,
    units,
    mobilePhotoCols,
  };
}

/** 將總部發布的開機初始值套用至本機設定（新會員開機或手動同步套用） */
export function applyBreakfastMasterSnapshotToStorage(
  snapshot: BreakfastPosMasterSnapshot,
  options?: { clearLocalCustomized?: boolean }
): void {
  writePosStorage(POS_STORAGE_KEYS.SHOP_NAME, snapshot.shopName);
  saveBreakfastPosCustomTexts(snapshot.customTexts);
  writePosStorage(POS_STORAGE_KEYS.BG_THEME, snapshot.bgTheme);
  writePosStorage(POS_STORAGE_KEYS.MENU, snapshot.menu);
  writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, snapshot.ingredients);
  writePosStorage(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, snapshot.menuCategories);
  writePosStorage(POS_STORAGE_KEYS.MODIFIERS_LIST, snapshot.modifiers);
  writePosStorage(POS_STORAGE_KEYS.TABLES_LIST, snapshot.tables);
  writePosStorage(POS_STORAGE_KEYS.ING_CATEGORIES_LIST, snapshot.ingCategories);
  writePosStorage(POS_STORAGE_KEYS.SUPPLIERS_LIST, snapshot.suppliers);
  writePosStorage(POS_STORAGE_KEYS.UNITS_LIST, snapshot.units);
  const userPinnedCols = readPosStorage<boolean>(POS_STORAGE_KEYS.MOBILE_PHOTO_COLS_USER_SET, false);
  if (!userPinnedCols || options?.clearLocalCustomized) {
    writePosStorage(POS_STORAGE_KEYS.MOBILE_PHOTO_COLS, snapshot.mobilePhotoCols === 1 ? 1 : 2);
  }
  writePosStorage(POS_STORAGE_KEYS.MASTER_VERSION, snapshot.version || snapshot.updatedAt || '');
  if (options?.clearLocalCustomized) {
    writePosStorage(POS_STORAGE_KEYS.LOCAL_CUSTOMIZED, false);
    writePosStorage(POS_STORAGE_KEYS.MOBILE_PHOTO_COLS_USER_SET, false);
  }
}

