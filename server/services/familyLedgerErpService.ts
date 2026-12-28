/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';

export type LedgerDirection = 'INCOME' | 'EXPENSE';
export type InventoryTxnType = 'IN' | 'OUT' | 'ADJUST';

export interface FamilyMemberMaster {
  id: string;
  code: string;
  name: string;
  role: string;
  monthlyBudgetNtd: number;
  note: string;
}

export interface FamilyAccountMaster {
  id: string;
  code: string;
  name: string;
  accountType: '現金' | '銀行存款' | '信用卡' | '電子支付';
  openingBalanceNtd: number;
  note: string;
}

export interface FamilyCategoryMaster {
  id: string;
  code: string;
  name: string;
  direction: LedgerDirection;
  monthlyBudgetNtd: number;
  examples: string;
}

export interface FamilyItemMaster {
  id: string;
  sku: string;
  name: string;
  groupName: '食品生鮮' | '日用消耗' | '醫療保健' | '居家耗材' | '衣物家電';
  unit: string;
  safetyStock: number;
  defaultUnitPriceNtd: number;
  preferredVendor: string;
  storageLocation: string;
  defaultCategoryCode: string;
}

export interface FamilyCategoryMasterRecord {
  id: string;
  code: string;
  categoryCode: string;
  direction: LedgerDirection;
  title: string;
  vendorOrOrg: string;
  memberId: string;
  memberName: string;
  defaultAccountId: string;
  defaultAmountNtd: number;
  cycleLabel: string;
  refCode: string;
  note: string;
  photoDataUrl?: string;
  createdAt: string;
}

export interface FamilyLedgerDetail {
  id: string;
  voucherNo: string;
  date: string; // YYYY-MM-DD
  direction: LedgerDirection;
  categoryCode: string;
  categoryName: string;
  subItem: string;
  memberId: string;
  memberName: string;
  accountId: string;
  accountName: string;
  vendorName: string;
  amountNtd: number;
  paymentRef: string;
  note: string;
  masterRecordId?: string;
  photoDataUrl?: string;
  linkedInventoryTxnId?: string;
  createdAt: string;
}

export interface FamilyInventoryTxnDetail {
  id: string;
  txnNo: string;
  date: string; // YYYY-MM-DD
  txnType: InventoryTxnType; // IN = 採買入庫, OUT = 日常領用消耗, ADJUST = 盤點修正
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  qtyDelta: number; // positive for IN, negative for OUT, signed for ADJUST
  unitPriceNtd: number;
  totalAmountNtd: number;
  expiryDate: string; // optional YYYY-MM-DD
  memberId: string;
  memberName: string;
  vendorName: string;
  note: string;
  linkedLedgerId?: string;
  createdAt: string;
}

export interface FamilyErpSubscription {
  planName: string;
  monthlyPriceNtd: number;
  freeTrialDays: number;
  status: 'trial' | 'active_monthly';
  trialStartedAt: string;
  trialEndsAt: string;
  monthlyActivatedAt: string | null;
  nextBillingDate: string | null;
  subscriberName: string;
  subscriberPhone: string;
  subscriberEmail: string;
  autoRenew: boolean;
  billingHistory: Array<{
    id: string;
    createdAt: string;
    label: string;
    amountNtd: number;
    status: string;
    note: string;
  }>;
}

export interface FamilyLedgerErpState {
  updatedAt: string;
  householdName: string;
  subscription: FamilyErpSubscription;
  members: FamilyMemberMaster[];
  accounts: FamilyAccountMaster[];
  categories: FamilyCategoryMaster[];
  categoryMasters: FamilyCategoryMasterRecord[];
  items: FamilyItemMaster[];
  ledgerEntries: FamilyLedgerDetail[];
  inventoryTxns: FamilyInventoryTxnDetail[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'family_ledger_erp.json');

function addDaysIso(baseDate: Date, days: number): string {
  return new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgoYmd(daysAgo: number): string {
  return formatYmd(new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000));
}

function daysAheadYmd(daysAhead: number): string {
  return formatYmd(new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000));
}

function createDefaultState(): FamilyLedgerErpState {
  const now = new Date();
  const nowIso = now.toISOString();
  const trialEndsAt = addDaysIso(now, 30);

  return {
    updatedAt: nowIso,
    householdName: '幸福一家人｜家庭總管帳本',
    subscription: {
      planName: '家庭日常生活收支明細＆進銷存雲端系統（30天免費・月租300元）',
      monthlyPriceNtd: 300,
      freeTrialDays: 30,
      status: 'trial',
      trialStartedAt: nowIso,
      trialEndsAt,
      monthlyActivatedAt: null,
      nextBillingDate: trialEndsAt,
      subscriberName: '家庭管家體驗戶',
      subscriberPhone: '',
      subscriberEmail: '',
      autoRenew: false,
      billingHistory: [
        {
          id: 'FAM-BILL-TRIAL-01',
          createdAt: nowIso,
          label: '30 天全功能免費體驗開通',
          amountNtd: 0,
          status: '體驗中',
          note: '包含食衣住行育樂醫療保險旅行全家收支明細、家庭日用品進銷存與多維度查詢匯出',
        },
      ],
    },
    members: [
      {
        id: 'MEM-01',
        code: 'M01',
        name: '全家公費',
        role: '家庭共同支出',
        monthlyBudgetNtd: 45000,
        note: '水電瓦斯、房貸租金、家庭採買、保費與家族旅行',
      },
      {
        id: 'MEM-02',
        code: 'M02',
        name: '爸爸（志明）',
        role: '主要收入與家長',
        monthlyBudgetNtd: 18000,
        note: '通勤油資、外食與個人進修',
      },
      {
        id: 'MEM-03',
        code: 'M03',
        name: '媽媽（淑芬）',
        role: '財務管家與採購',
        monthlyBudgetNtd: 18000,
        note: '超市生鮮採買、居家日用品與醫療安排',
      },
      {
        id: 'MEM-04',
        code: 'M04',
        name: '長輩（阿公阿嬤）',
        role: '銀髮照護',
        monthlyBudgetNtd: 15000,
        note: '慢性病門診、保健營養品與孝親津貼',
      },
      {
        id: 'MEM-05',
        code: 'M05',
        name: '孩子（小安）',
        role: '就學子女',
        monthlyBudgetNtd: 12000,
        note: '學費補習、才藝文具與校外活動',
      },
    ],
    accounts: [
      {
        id: 'ACC-01',
        code: 'A01',
        name: '家庭現金零用金',
        accountType: '現金',
        openingBalanceNtd: 25000,
        note: '菜市場、早餐店與零星日常現金開銷',
      },
      {
        id: 'ACC-02',
        code: 'A02',
        name: '台灣銀行家庭公庫戶',
        accountType: '銀行存款',
        openingBalanceNtd: 320000,
        note: '薪資轉入、房貸水電扣款與保費扣繳',
      },
      {
        id: 'ACC-03',
        code: 'A03',
        name: '國泰家庭聯名信用卡',
        accountType: '信用卡',
        openingBalanceNtd: 0,
        note: '賣場採買、加油、旅遊住宿與網購回饋',
      },
      {
        id: 'ACC-04',
        code: 'A04',
        name: 'LINE Pay 行動錢包',
        accountType: '電子支付',
        openingBalanceNtd: 12000,
        note: '超商、藥妝、外送與日常小額掃碼',
      },
    ],
    categories: [
      // 收入科目
      {
        id: 'CAT-INC-01',
        code: 'INC-SAL',
        name: '薪資獎金收入',
        direction: 'INCOME',
        monthlyBudgetNtd: 120000,
        examples: '每月薪水、績效獎金、年終獎金',
      },
      {
        id: 'CAT-INC-02',
        code: 'INC-INV',
        name: '股利利息與副業',
        direction: 'INCOME',
        monthlyBudgetNtd: 15000,
        examples: 'ETF 配息、定存利息、兼職或租金收入',
      },
      // 支出 11 大生活類別
      {
        id: 'CAT-EXP-01',
        code: 'EXP-FOOD',
        name: '食（餐飲生鮮）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 22000,
        examples: '三餐外食、菜市場、全聯生鮮、水果飲料、白米油鹽',
      },
      {
        id: 'CAT-EXP-02',
        code: 'EXP-CLOTH',
        name: '衣（服飾鞋包）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 5000,
        examples: '換季衣物、童裝、運動鞋、洗衣送洗',
      },
      {
        id: 'CAT-EXP-03',
        code: 'EXP-HOUSE',
        name: '住（房貸水電日用）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 28000,
        examples: '房貸房租、管理費、水電瓦斯、網路費、衛生紙洗衣精',
      },
      {
        id: 'CAT-EXP-04',
        code: 'EXP-TRANS',
        name: '行（交通油資保養）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 8000,
        examples: '加油費、停車費、高鐵捷運、汽車保養與牌照稅',
      },
      {
        id: 'CAT-EXP-05',
        code: 'EXP-EDU',
        name: '育（學費進修書籍）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 10000,
        examples: '學雜費、安親才藝、線上課程、參考書與文具',
      },
      {
        id: 'CAT-EXP-06',
        code: 'EXP-FUN',
        name: '樂（影音聚餐休閒）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 6000,
        examples: '電影展覽、週末聚餐、串流訂閱、球類運動',
      },
      {
        id: 'CAT-EXP-07',
        code: 'EXP-MED',
        name: '醫療（門診保健）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 6000,
        examples: '掛號診療、牙科、健檢、維他命與常備藥箱',
      },
      {
        id: 'CAT-EXP-08',
        code: 'EXP-INS',
        name: '保險（壽險醫療車險）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 12000,
        examples: '全家醫療險、意外險、重大傷病、汽機車強制與丙式險',
      },
      {
        id: 'CAT-EXP-09',
        code: 'EXP-TRAVEL',
        name: '旅行（國內外旅遊）',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 8000,
        examples: '家族旅行住宿、機票高鐵、門票與伴手禮',
      },
      {
        id: 'CAT-EXP-10',
        code: 'EXP-GIFT',
        name: '孝親與紅白人情',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 8000,
        examples: '長輩孝親費、婚喪喜慶紅白包、節慶伴手禮',
      },
      {
        id: 'CAT-EXP-11',
        code: 'EXP-OTHER',
        name: '稅捐與其他雜支',
        direction: 'EXPENSE',
        monthlyBudgetNtd: 4000,
        examples: '所得稅、愛心捐款、維修雜項與預備金',
      },
    ],
    categoryMasters: [
      {
        id: 'CM-FOOD-01',
        code: 'M-FOOD-01',
        categoryCode: 'EXP-FOOD',
        direction: 'EXPENSE',
        title: '全聯與菜市場每週生鮮主檔',
        vendorOrOrg: '全聯福利中心／傳統市場',
        memberId: 'MEM-03',
        memberName: '媽媽（雅婷）',
        defaultAccountId: 'ACC-03',
        defaultAmountNtd: 2500,
        cycleLabel: '每週採買',
        refCode: 'PX-PAY-8891',
        note: '家庭每週蔬菜、水果、肉品與常備米油採買基準',
        createdAt: nowIso,
      },
      {
        id: 'CM-CLOTH-01',
        code: 'M-CLOTH-01',
        categoryCode: 'EXP-CLOTH',
        direction: 'EXPENSE',
        title: '全家換季服飾與鞋包主檔',
        vendorOrOrg: 'UNIQLO／NET／乾洗店',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-03',
        defaultAmountNtd: 1800,
        cycleLabel: '換季採買',
        refCode: 'CL-SEASON-01',
        note: '春夏秋冬換季添購、童裝運動鞋與冬季外套送洗',
        createdAt: nowIso,
      },
      {
        id: 'CM-HOUSE-01',
        code: 'M-HOUSE-01',
        categoryCode: 'EXP-HOUSE',
        direction: 'EXPENSE',
        title: '住宅房貸、管理費與水電瓦斯主檔',
        vendorOrOrg: '台灣銀行房貸／社區管委會',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 22500,
        cycleLabel: '每月固定',
        refCode: 'MORT-2026-01',
        note: '每月 5 日自動扣繳房貸與水電瓦斯光纖寬頻',
        createdAt: nowIso,
      },
      {
        id: 'CM-TRANS-01',
        code: 'M-TRANS-01',
        categoryCode: 'EXP-TRANS',
        direction: 'EXPENSE',
        title: '家用休旅車油資、保養與停車主檔',
        vendorOrOrg: '中油直營站／原廠保養廠',
        memberId: 'MEM-02',
        memberName: '爸爸（志明）',
        defaultAccountId: 'ACC-03',
        defaultAmountNtd: 1500,
        cycleLabel: '每週加油／半年保養',
        refCode: 'CAR-ABC-8866',
        note: '記錄加油里程、eTag 儲值、定期換機油與輪胎',
        createdAt: nowIso,
      },
      {
        id: 'CM-EDU-01',
        code: 'M-EDU-01',
        categoryCode: 'EXP-EDU',
        direction: 'EXPENSE',
        title: '子女安親才藝與進修課程主檔',
        vendorOrOrg: '課後安親班／才藝教室',
        memberId: 'MEM-04',
        memberName: '大寶（小宇）',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 6800,
        cycleLabel: '每月學費',
        refCode: 'EDU-TERM-01',
        note: '每月課輔、美語才藝班與參考書文具費用',
        createdAt: nowIso,
      },
      {
        id: 'CM-FUN-01',
        code: 'M-FUN-01',
        categoryCode: 'EXP-FUN',
        direction: 'EXPENSE',
        title: '家庭聚餐與影音休閒訂閱主檔',
        vendorOrOrg: '家庭餐廳／串流平台',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-04',
        defaultAmountNtd: 1600,
        cycleLabel: '每週／每月訂閱',
        refCode: 'FUN-FAMILY-01',
        note: '週末聚餐、電影展覽門票與家庭共享影音會員',
        createdAt: nowIso,
      },
      {
        id: 'CM-MED-01',
        code: 'M-MED-01',
        categoryCode: 'EXP-MED',
        direction: 'EXPENSE',
        title: '家庭常用診所、牙科與常備保健主檔',
        vendorOrOrg: '社區聯合診所／大樹藥局',
        memberId: 'MEM-05',
        memberName: '阿公阿嬤孝親',
        defaultAccountId: 'ACC-04',
        defaultAmountNtd: 850,
        cycleLabel: '門診／回診追蹤',
        refCode: 'MED-CLINIC-01',
        note: '保留報稅列舉醫療收據、牙科定期洗牙與長輩慢箋',
        createdAt: nowIso,
      },
      {
        id: 'CM-INS-01',
        code: 'M-INS-01',
        categoryCode: 'EXP-INS',
        direction: 'EXPENSE',
        title: '全家醫療壽險與汽機車保單主檔',
        vendorOrOrg: '國泰人壽／富邦產險',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 10800,
        cycleLabel: '年繳／季繳續保',
        refCode: 'POL-2026-88901',
        note: '實支實付醫療險、意外險、重大傷病與汽車強制任意險',
        createdAt: nowIso,
      },
      {
        id: 'CM-TRAVEL-01',
        code: 'M-TRAVEL-01',
        categoryCode: 'EXP-TRAVEL',
        direction: 'EXPENSE',
        title: '年度家族國內外旅遊專案主檔',
        vendorOrOrg: '高鐵／國內外飯店民宿',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-03',
        defaultAmountNtd: 6500,
        cycleLabel: '專案旅遊',
        refCode: 'TRIP-2026-01',
        note: '集中管理旅遊住宿訂金、交通票券與伴手禮開銷',
        createdAt: nowIso,
      },
      {
        id: 'CM-GIFT-01',
        code: 'M-GIFT-01',
        categoryCode: 'EXP-GIFT',
        direction: 'EXPENSE',
        title: '長輩每月孝親費與親友紅白禮金主檔',
        vendorOrOrg: '父母孝親／親友往來名冊',
        memberId: 'MEM-05',
        memberName: '阿公阿嬤孝親',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 8000,
        cycleLabel: '每月孝親／節慶',
        refCode: 'GIFT-FAMILY-01',
        note: '每月固定奉養金與婚喪喜慶紅白包禮金往來備忘',
        createdAt: nowIso,
      },
      {
        id: 'CM-OTHER-01',
        code: 'M-OTHER-01',
        categoryCode: 'EXP-OTHER',
        direction: 'EXPENSE',
        title: '年度稅捐、愛心捐款與居家修繕主檔',
        vendorOrOrg: '國稅局／家扶基金會',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 2000,
        cycleLabel: '年度稅季／不定期',
        refCode: 'TAX-2026-01',
        note: '綜所稅、房屋地價牌照稅、定期公益捐款收據留存',
        createdAt: nowIso,
      },
      {
        id: 'CM-SAL-01',
        code: 'M-SAL-01',
        categoryCode: 'INC-SAL',
        direction: 'INCOME',
        title: '夫妻每月固定薪資與獎金入帳主檔',
        vendorOrOrg: '任職公司薪轉帳戶',
        memberId: 'MEM-01',
        memberName: '全家公費',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 128000,
        cycleLabel: '每月 5 日發薪',
        refCode: 'SAL-MAIN-01',
        note: '家庭主要月薪、績效獎金與年終獎金匯入基準',
        createdAt: nowIso,
      },
      {
        id: 'CM-INV-01',
        code: 'M-INV-01',
        categoryCode: 'INC-INV',
        direction: 'INCOME',
        title: 'ETF 季配股利、利息與副業收入主檔',
        vendorOrOrg: '元大證券／接案合作單位',
        memberId: 'MEM-02',
        memberName: '爸爸（志明）',
        defaultAccountId: 'ACC-02',
        defaultAmountNtd: 8500,
        cycleLabel: '每季配息／專案結案',
        refCode: 'ETF-0056-00878',
        note: '存股 ETF 配息、銀行利息與顧問副業入帳紀錄',
        createdAt: nowIso,
      },
    ],
    items: [
      {
        id: 'ITM-01',
        sku: 'HOME-RICE-5K',
        name: '台灣池上越光米 5kg',
        groupName: '食品生鮮',
        unit: '包',
        safetyStock: 2,
        defaultUnitPriceNtd: 349,
        preferredVendor: '全聯福利中心',
        storageLocation: '廚房儲米櫃',
        defaultCategoryCode: 'EXP-FOOD',
      },
      {
        id: 'ITM-02',
        sku: 'HOME-TISSUE-12',
        name: '抽取式衛生紙（12包／串）',
        groupName: '日用消耗',
        unit: '串',
        safetyStock: 2,
        defaultUnitPriceNtd: 219,
        preferredVendor: '好市多賣場',
        storageLocation: '陽台儲物櫃',
        defaultCategoryCode: 'EXP-HOUSE',
      },
      {
        id: 'ITM-03',
        sku: 'HOME-WASH-2L',
        name: '植萃濃縮洗衣精 2000ml',
        groupName: '日用消耗',
        unit: '瓶',
        safetyStock: 2,
        defaultUnitPriceNtd: 199,
        preferredVendor: '家樂福',
        storageLocation: '後陽台洗衣架',
        defaultCategoryCode: 'EXP-HOUSE',
      },
      {
        id: 'ITM-04',
        sku: 'MED-VITD-60',
        name: '長輩綜合維他命＋鈣片（60錠）',
        groupName: '醫療保健',
        unit: '瓶',
        safetyStock: 2,
        defaultUnitPriceNtd: 680,
        preferredVendor: '大樹連鎖藥局',
        storageLocation: '客廳保健藥箱',
        defaultCategoryCode: 'EXP-MED',
      },
      {
        id: 'ITM-05',
        sku: 'HOME-MILK-1L',
        name: '鮮乳家庭號 1857ml',
        groupName: '食品生鮮',
        unit: '瓶',
        safetyStock: 2,
        defaultUnitPriceNtd: 175,
        preferredVendor: '全聯福利中心',
        storageLocation: '冰箱門層',
        defaultCategoryCode: 'EXP-FOOD',
      },
      {
        id: 'ITM-06',
        sku: 'HOME-FILTER-01',
        name: '廚房淨水器活性碳濾心',
        groupName: '居家耗材',
        unit: '支',
        safetyStock: 1,
        defaultUnitPriceNtd: 1250,
        preferredVendor: '原廠淨水直營',
        storageLocation: '流理台下櫃',
        defaultCategoryCode: 'EXP-HOUSE',
      },
    ],
    ledgerEntries: [
      {
        id: 'LED-SEED-01',
        voucherNo: 'LED-2026-0001',
        date: daysAgoYmd(14),
        direction: 'INCOME',
        categoryCode: 'INC-SAL',
        categoryName: '薪資獎金收入',
        subItem: '夫妻本月薪資入帳',
        memberId: 'MEM-01',
        memberName: '全家公費',
        accountId: 'ACC-02',
        accountName: '台灣銀行家庭公庫戶',
        vendorName: '薪資轉帳',
        amountNtd: 128000,
        paymentRef: 'SAL-12',
        note: '本月家庭主要薪資收入',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-02',
        voucherNo: 'LED-2026-0002',
        date: daysAgoYmd(12),
        direction: 'EXPENSE',
        categoryCode: 'EXP-HOUSE',
        categoryName: '住（房貸水電日用）',
        subItem: '本月房貸與管理費',
        memberId: 'MEM-01',
        memberName: '全家公費',
        accountId: 'ACC-02',
        accountName: '台灣銀行家庭公庫戶',
        vendorName: '台灣銀行／管委會',
        amountNtd: 24500,
        paymentRef: 'AUTO-PAY',
        note: '銀行自動扣繳房貸 22,000 + 管理費 2,500',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-03',
        voucherNo: 'LED-2026-0003',
        date: daysAgoYmd(10),
        direction: 'EXPENSE',
        categoryCode: 'EXP-INS',
        categoryName: '保險（壽險醫療車險）',
        subItem: '全家實支實付醫療險月繳',
        memberId: 'MEM-01',
        memberName: '全家公費',
        accountId: 'ACC-03',
        accountName: '國泰家庭聯名信用卡',
        vendorName: '國泰人壽',
        amountNtd: 11200,
        paymentRef: 'POL-882910',
        note: '四大一小醫療險與意外險定期保單',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-04',
        voucherNo: 'LED-2026-0004',
        date: daysAgoYmd(8),
        direction: 'EXPENSE',
        categoryCode: 'EXP-FOOD',
        categoryName: '食（餐飲生鮮）',
        subItem: '週末賣場生鮮蔬果＋白米鮮奶補貨',
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        accountId: 'ACC-03',
        accountName: '國泰家庭聯名信用卡',
        vendorName: '全聯福利中心',
        amountNtd: 3680,
        paymentRef: 'INV-AB892311',
        note: '一週晚餐食材、水果與越光米 2 包',
        linkedInventoryTxnId: 'INV-SEED-01',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-05',
        voucherNo: 'LED-2026-0005',
        date: daysAgoYmd(6),
        direction: 'EXPENSE',
        categoryCode: 'EXP-MED',
        categoryName: '醫療（門診保健）',
        subItem: '阿公慢性病回診＋綜合維他命補貨',
        memberId: 'MEM-04',
        memberName: '長輩（阿公阿嬤）',
        accountId: 'ACC-01',
        accountName: '家庭現金零用金',
        vendorName: '仁愛診所／大樹藥局',
        amountNtd: 1860,
        paymentRef: 'MED-1216',
        note: '掛號費 500 + 保健維他命 2 瓶 1,360',
        linkedInventoryTxnId: 'INV-SEED-04',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-06',
        voucherNo: 'LED-2026-0006',
        date: daysAgoYmd(5),
        direction: 'EXPENSE',
        categoryCode: 'EXP-EDU',
        categoryName: '育（學費進修書籍）',
        subItem: '小安英文與游泳課月費',
        memberId: 'MEM-05',
        memberName: '孩子（小安）',
        accountId: 'ACC-02',
        accountName: '台灣銀行家庭公庫戶',
        vendorName: '育英才藝學苑',
        amountNtd: 6800,
        paymentRef: 'EDU-1205',
        note: '本月才藝班學費收據已留存',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-07',
        voucherNo: 'LED-2026-0007',
        date: daysAgoYmd(3),
        direction: 'EXPENSE',
        categoryCode: 'EXP-TRANS',
        categoryName: '行（交通油資保養）',
        subItem: '休旅車加滿 95 無鉛＋國道 eTag 儲值',
        memberId: 'MEM-02',
        memberName: '爸爸（志明）',
        accountId: 'ACC-03',
        accountName: '國泰家庭聯名信用卡',
        vendorName: '台灣中油',
        amountNtd: 2450,
        paymentRef: 'OIL-202612',
        note: '油資 1,650 + eTag 儲值 800',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-08',
        voucherNo: 'LED-2026-0008',
        date: daysAgoYmd(2),
        direction: 'EXPENSE',
        categoryCode: 'EXP-TRAVEL',
        categoryName: '旅行（國內外旅遊）',
        subItem: '全家宜蘭礁溪兩天一夜溫泉旅宿訂金',
        memberId: 'MEM-01',
        memberName: '全家公費',
        accountId: 'ACC-03',
        accountName: '國泰家庭聯名信用卡',
        vendorName: '礁溪溫泉會館',
        amountNtd: 7200,
        paymentRef: 'TRV-YILAN',
        note: '跨年家族小旅行四人家庭房預付',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-09',
        voucherNo: 'LED-2026-0009',
        date: daysAgoYmd(1),
        direction: 'EXPENSE',
        categoryCode: 'EXP-CLOTH',
        categoryName: '衣（服飾鞋包）',
        subItem: '小安保暖羽絨外套與長輩保暖襪',
        memberId: 'MEM-05',
        memberName: '孩子（小安）',
        accountId: 'ACC-04',
        accountName: 'LINE Pay 行動錢包',
        vendorName: 'UNIQLO 門市',
        amountNtd: 2890,
        paymentRef: 'LP-9932',
        note: '寒流添購冬季保暖衣物',
        createdAt: nowIso,
      },
      {
        id: 'LED-SEED-10',
        voucherNo: 'LED-2026-0010',
        date: daysAgoYmd(1),
        direction: 'EXPENSE',
        categoryCode: 'EXP-FUN',
        categoryName: '樂（影音聚餐休閒）',
        subItem: '週末全家日式火鍋聚餐',
        memberId: 'MEM-01',
        memberName: '全家公費',
        accountId: 'ACC-04',
        accountName: 'LINE Pay 行動錢包',
        vendorName: '暖鍋食堂',
        amountNtd: 2380,
        paymentRef: 'LP-9951',
        note: '慶祝小安段考進步全家聚餐',
        createdAt: nowIso,
      },
    ],
    inventoryTxns: [
      {
        id: 'INV-SEED-01',
        txnNo: 'INV-2026-0001',
        date: daysAgoYmd(8),
        txnType: 'IN',
        itemId: 'ITM-01',
        sku: 'HOME-RICE-5K',
        itemName: '台灣池上越光米 5kg',
        unit: '包',
        qtyDelta: 3,
        unitPriceNtd: 349,
        totalAmountNtd: 1047,
        expiryDate: daysAheadYmd(160),
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        vendorName: '全聯福利中心',
        note: '特價購入 3 包囤放儲米櫃',
        linkedLedgerId: 'LED-SEED-04',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-02',
        txnNo: 'INV-2026-0002',
        date: daysAgoYmd(3),
        txnType: 'OUT',
        itemId: 'ITM-01',
        sku: 'HOME-RICE-5K',
        itemName: '台灣池上越光米 5kg',
        unit: '包',
        qtyDelta: -1,
        unitPriceNtd: 349,
        totalAmountNtd: 349,
        expiryDate: '',
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        vendorName: '廚房領用',
        note: '開封倒入米缸使用',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-03',
        txnNo: 'INV-2026-0003',
        date: daysAgoYmd(15),
        txnType: 'IN',
        itemId: 'ITM-02',
        sku: 'HOME-TISSUE-12',
        itemName: '抽取式衛生紙（12包／串）',
        unit: '串',
        qtyDelta: 3,
        unitPriceNtd: 219,
        totalAmountNtd: 657,
        expiryDate: '',
        memberId: 'MEM-02',
        memberName: '爸爸（志明）',
        vendorName: '好市多賣場',
        note: '整箱搬回儲物櫃',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-03B',
        txnNo: 'INV-2026-0004',
        date: daysAgoYmd(2),
        txnType: 'OUT',
        itemId: 'ITM-02',
        sku: 'HOME-TISSUE-12',
        itemName: '抽取式衛生紙（12包／串）',
        unit: '串',
        qtyDelta: -2,
        unitPriceNtd: 219,
        totalAmountNtd: 438,
        expiryDate: '',
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        vendorName: '全室補充',
        note: '客廳與三間浴室補貨（低於安全庫存需補買）',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-04',
        txnNo: 'INV-2026-0005',
        date: daysAgoYmd(6),
        txnType: 'IN',
        itemId: 'ITM-04',
        sku: 'MED-VITD-60',
        itemName: '長輩綜合維他命＋鈣片（60錠）',
        unit: '瓶',
        qtyDelta: 2,
        unitPriceNtd: 680,
        totalAmountNtd: 1360,
        expiryDate: daysAheadYmd(240),
        memberId: 'MEM-04',
        memberName: '長輩（阿公阿嬤）',
        vendorName: '大樹連鎖藥局',
        note: '藥師推薦銀髮配方',
        linkedLedgerId: 'LED-SEED-05',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-05',
        txnNo: 'INV-2026-0006',
        date: daysAgoYmd(4),
        txnType: 'IN',
        itemId: 'ITM-05',
        sku: 'HOME-MILK-1L',
        itemName: '鮮乳家庭號 1857ml',
        unit: '瓶',
        qtyDelta: 2,
        unitPriceNtd: 175,
        totalAmountNtd: 350,
        expiryDate: daysAheadYmd(5),
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        vendorName: '全聯福利中心',
        note: '早餐鮮奶（效期 5 天內記得喝完）',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-06',
        txnNo: 'INV-2026-0007',
        date: daysAgoYmd(1),
        txnType: 'OUT',
        itemId: 'ITM-05',
        sku: 'HOME-MILK-1L',
        itemName: '鮮乳家庭號 1857ml',
        unit: '瓶',
        qtyDelta: -1,
        unitPriceNtd: 175,
        totalAmountNtd: 175,
        expiryDate: '',
        memberId: 'MEM-05',
        memberName: '孩子（小安）',
        vendorName: '早餐飲用',
        note: '已喝完 1 瓶',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-07',
        txnNo: 'INV-2026-0008',
        date: daysAgoYmd(10),
        txnType: 'IN',
        itemId: 'ITM-03',
        sku: 'HOME-WASH-2L',
        itemName: '植萃濃縮洗衣精 2000ml',
        unit: '瓶',
        qtyDelta: 2,
        unitPriceNtd: 199,
        totalAmountNtd: 398,
        expiryDate: daysAheadYmd(360),
        memberId: 'MEM-03',
        memberName: '媽媽（淑芬）',
        vendorName: '家樂福',
        note: '特價 2 瓶組',
        createdAt: nowIso,
      },
      {
        id: 'INV-SEED-08',
        txnNo: 'INV-2026-0009',
        date: daysAgoYmd(20),
        txnType: 'IN',
        itemId: 'ITM-06',
        sku: 'HOME-FILTER-01',
        name: '廚房淨水器活性碳濾心',
        itemName: '廚房淨水器活性碳濾心',
        unit: '支',
        qtyDelta: 2,
        unitPriceNtd: 1250,
        totalAmountNtd: 2500,
        expiryDate: daysAheadYmd(420),
        memberId: 'MEM-02',
        memberName: '爸爸（志明）',
        vendorName: '原廠淨水直營',
        note: '年度濾心備品',
        createdAt: nowIso,
      } as FamilyInventoryTxnDetail,
    ],
  };
}

function readState(): FamilyLedgerErpState {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createDefaultState();
      writeState(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FamilyLedgerErpState>;
    const fallback = createDefaultState();
    return {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
      householdName:
        typeof parsed.householdName === 'string' ? parsed.householdName : fallback.householdName,
      subscription: parsed.subscription
        ? {
            ...fallback.subscription,
            ...parsed.subscription,
            planName: fallback.subscription.planName,
            monthlyPriceNtd: fallback.subscription.monthlyPriceNtd,
          }
        : fallback.subscription,
      members: Array.isArray(parsed.members) ? parsed.members : fallback.members,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : fallback.accounts,
      categories: Array.isArray(parsed.categories) ? parsed.categories : fallback.categories,
      categoryMasters:
        Array.isArray(parsed.categoryMasters) && parsed.categoryMasters.length > 0
          ? parsed.categoryMasters
          : fallback.categoryMasters,
      items: Array.isArray(parsed.items) ? parsed.items : fallback.items,
      ledgerEntries: Array.isArray(parsed.ledgerEntries)
        ? parsed.ledgerEntries
        : fallback.ledgerEntries,
      inventoryTxns: Array.isArray(parsed.inventoryTxns)
        ? parsed.inventoryTxns
        : fallback.inventoryTxns,
    };
  } catch {
    return createDefaultState();
  }
}

function writeState(state: FamilyLedgerErpState): FamilyLedgerErpState {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
  return state;
}

export function getFamilyErpState(): FamilyLedgerErpState {
  return readState();
}

export function addFamilyLedgerEntry(input: {
  date?: string;
  direction: LedgerDirection;
  categoryCode: string;
  subItem: string;
  memberId: string;
  accountId: string;
  vendorName?: string;
  amountNtd: number;
  paymentRef?: string;
  note?: string;
  masterRecordId?: string;
  photoDataUrl?: string;
  linkedInventoryTxnId?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const amount = Math.max(0, Math.round(Number(input.amountNtd) || 0));
  if (amount <= 0) return state;

  const cat =
    state.categories.find((c) => c.code === input.categoryCode) ||
    state.categories.find((c) => c.direction === input.direction) ||
    state.categories[0];
  const member = state.members.find((m) => m.id === input.memberId) || state.members[0];
  const account = state.accounts.find((a) => a.id === input.accountId) || state.accounts[0];

  const entry: FamilyLedgerDetail = {
    id: `LED-${Date.now().toString(36).toUpperCase()}`,
    voucherNo: `LED-${new Date().getFullYear()}-${String(state.ledgerEntries.length + 1).padStart(
      4,
      '0'
    )}`,
    date: (input.date || '').trim() || formatYmd(new Date()),
    direction: input.direction === 'INCOME' ? 'INCOME' : 'EXPENSE',
    categoryCode: cat?.code || 'EXP-OTHER',
    categoryName: cat?.name || '其他雜支',
    subItem: (input.subItem || '').trim() || cat?.name || '日常收支',
    memberId: member?.id || 'MEM-01',
    memberName: member?.name || '全家公費',
    accountId: account?.id || 'ACC-01',
    accountName: account?.name || '家庭現金零用金',
    vendorName: (input.vendorName || '').trim() || '日常往來',
    amountNtd: amount,
    paymentRef: (input.paymentRef || '').trim(),
    note: (input.note || '').trim(),
    masterRecordId: (input.masterRecordId || '').trim() || undefined,
    photoDataUrl:
      typeof input.photoDataUrl === 'string' && input.photoDataUrl.startsWith('data:image/')
        ? input.photoDataUrl.slice(0, 120000)
        : undefined,
    linkedInventoryTxnId: input.linkedInventoryTxnId,
    createdAt: new Date().toISOString(),
  };

  state.ledgerEntries = [entry, ...state.ledgerEntries].slice(0, 500);
  return writeState(state);
}

export function deleteFamilyLedgerEntry(entryId: string): FamilyLedgerErpState {
  const state = readState();
  state.ledgerEntries = state.ledgerEntries.filter((e) => e.id !== entryId);
  return writeState(state);
}

export function addFamilyCategoryMasterRecord(input: {
  categoryCode: string;
  direction?: LedgerDirection;
  title: string;
  vendorOrOrg?: string;
  memberId?: string;
  defaultAccountId?: string;
  defaultAmountNtd?: number;
  cycleLabel?: string;
  refCode?: string;
  note?: string;
  photoDataUrl?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const title = (input.title || '').trim();
  if (!title) return state;

  const cat = state.categories.find((c) => c.code === input.categoryCode);
  const direction: LedgerDirection =
    cat?.direction || (input.direction === 'INCOME' ? 'INCOME' : 'EXPENSE');
  const member = state.members.find((m) => m.id === input.memberId) || state.members[0];
  const account =
    state.accounts.find((a) => a.id === input.defaultAccountId) || state.accounts[0];
  const existingCount = state.categoryMasters.filter(
    (m) => m.categoryCode === (cat?.code || input.categoryCode)
  ).length;
  const shortKey = (cat?.code || input.categoryCode || 'CAT').replace(/^(EXP|INC)-/, '');

  const record: FamilyCategoryMasterRecord = {
    id: `CM-${shortKey}-${Date.now().toString(36).toUpperCase()}`,
    code: `M-${shortKey}-${String(existingCount + 1).padStart(2, '0')}`,
    categoryCode: cat?.code || input.categoryCode || 'EXP-OTHER',
    direction,
    title,
    vendorOrOrg: (input.vendorOrOrg || '').trim() || '日常往來單位',
    memberId: member?.id || 'MEM-01',
    memberName: member?.name || '全家公費',
    defaultAccountId: account?.id || 'ACC-01',
    defaultAmountNtd: Math.max(0, Math.round(Number(input.defaultAmountNtd) || 0)),
    cycleLabel: (input.cycleLabel || '').trim() || '定期項目',
    refCode: (input.refCode || '').trim(),
    note: (input.note || '').trim(),
    photoDataUrl:
      typeof input.photoDataUrl === 'string' && input.photoDataUrl.startsWith('data:image/')
        ? input.photoDataUrl.slice(0, 120000)
        : undefined,
    createdAt: new Date().toISOString(),
  };

  state.categoryMasters = [record, ...state.categoryMasters].slice(0, 300);
  return writeState(state);
}

export function updateFamilyCategoryMasterPhoto(
  id: string,
  photoDataUrl: string
): FamilyLedgerErpState {
  const state = readState();
  if (!photoDataUrl || !photoDataUrl.startsWith('data:image/')) return state;
  const trimmed = photoDataUrl.slice(0, 120000);
  state.categoryMasters = state.categoryMasters.map((m) =>
    m.id === id ? { ...m, photoDataUrl: trimmed } : m
  );
  return writeState(state);
}

export function deleteFamilyCategoryMasterRecord(id: string): FamilyLedgerErpState {
  const state = readState();
  state.categoryMasters = state.categoryMasters.filter((m) => m.id !== id);
  return writeState(state);
}

export function addFamilyInventoryTxn(input: {
  date?: string;
  txnType: InventoryTxnType;
  itemId: string;
  quantity: number;
  unitPriceNtd?: number;
  expiryDate?: string;
  memberId?: string;
  vendorName?: string;
  note?: string;
  syncToLedger?: boolean;
  accountId?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const item = state.items.find((i) => i.id === input.itemId);
  if (!item) return state;

  const rawQty = Number(input.quantity) || 0;
  if (rawQty === 0) return state;

  const txnType: InventoryTxnType =
    input.txnType === 'OUT' || input.txnType === 'ADJUST' ? input.txnType : 'IN';
  const qtyDelta =
    txnType === 'IN'
      ? Math.abs(rawQty)
      : txnType === 'OUT'
      ? -Math.abs(rawQty)
      : rawQty;

  const unitPrice = Math.max(
    0,
    Math.round(
      input.unitPriceNtd !== undefined && !Number.isNaN(Number(input.unitPriceNtd))
        ? Number(input.unitPriceNtd)
        : item.defaultUnitPriceNtd
    )
  );
  const totalAmountNtd = Math.round(Math.abs(qtyDelta) * unitPrice);
  const member = state.members.find((m) => m.id === input.memberId) || state.members[0];
  const dateStr = (input.date || '').trim() || formatYmd(new Date());
  const txnId = `INV-${Date.now().toString(36).toUpperCase()}`;

  let linkedLedgerId: string | undefined;
  if (txnType === 'IN' && input.syncToLedger && totalAmountNtd > 0) {
    const account = state.accounts.find((a) => a.id === input.accountId) || state.accounts[0];
    const cat =
      state.categories.find((c) => c.code === item.defaultCategoryCode) ||
      state.categories.find((c) => c.code === 'EXP-HOUSE') ||
      state.categories[0];

    linkedLedgerId = `LED-${Date.now().toString(36).toUpperCase()}S`;
    const autoLedger: FamilyLedgerDetail = {
      id: linkedLedgerId,
      voucherNo: `LED-${new Date().getFullYear()}-${String(state.ledgerEntries.length + 1).padStart(
        4,
        '0'
      )}`,
      date: dateStr,
      direction: 'EXPENSE',
      categoryCode: cat?.code || 'EXP-HOUSE',
      categoryName: cat?.name || '住（房貸水電日用）',
      subItem: `採買入庫：${item.name} × ${Math.abs(qtyDelta)}${item.unit}`,
      memberId: member?.id || 'MEM-01',
      memberName: member?.name || '全家公費',
      accountId: account?.id || 'ACC-01',
      accountName: account?.name || '家庭現金零用金',
      vendorName: (input.vendorName || '').trim() || item.preferredVendor || '日常賣場',
      amountNtd: totalAmountNtd,
      paymentRef: `AUTO-${item.sku}`,
      note: (input.note || '').trim() || '由家庭進銷存採買入庫自動同步記帳',
      linkedInventoryTxnId: txnId,
      createdAt: new Date().toISOString(),
    };
    state.ledgerEntries = [autoLedger, ...state.ledgerEntries].slice(0, 500);
  }

  const txn: FamilyInventoryTxnDetail = {
    id: txnId,
    txnNo: `INV-${new Date().getFullYear()}-${String(state.inventoryTxns.length + 1).padStart(
      4,
      '0'
    )}`,
    date: dateStr,
    txnType,
    itemId: item.id,
    sku: item.sku,
    itemName: item.name,
    unit: item.unit,
    qtyDelta,
    unitPriceNtd: unitPrice,
    totalAmountNtd,
    expiryDate: (input.expiryDate || '').trim(),
    memberId: member?.id || 'MEM-01',
    memberName: member?.name || '全家公費',
    vendorName:
      (input.vendorName || '').trim() ||
      (txnType === 'OUT' ? '家庭領用' : item.preferredVendor || '日常賣場'),
    note: (input.note || '').trim(),
    linkedLedgerId,
    createdAt: new Date().toISOString(),
  };

  state.inventoryTxns = [txn, ...state.inventoryTxns].slice(0, 500);
  return writeState(state);
}

export function deleteFamilyInventoryTxn(txnId: string): FamilyLedgerErpState {
  const state = readState();
  state.inventoryTxns = state.inventoryTxns.filter((t) => t.id !== txnId);
  return writeState(state);
}

export function addFamilyMemberMaster(input: {
  name: string;
  role?: string;
  monthlyBudgetNtd?: number;
  note?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const name = input.name.trim();
  if (!name) return state;
  const idx = state.members.length + 1;
  state.members = [
    ...state.members,
    {
      id: `MEM-${Date.now().toString(36).toUpperCase()}`,
      code: `M${String(idx).padStart(2, '0')}`,
      name,
      role: (input.role || '').trim() || '家庭成員',
      monthlyBudgetNtd: Math.max(0, Math.round(Number(input.monthlyBudgetNtd) || 10000)),
      note: (input.note || '').trim(),
    },
  ];
  return writeState(state);
}

export function addFamilyAccountMaster(input: {
  name: string;
  accountType?: '現金' | '銀行存款' | '信用卡' | '電子支付';
  openingBalanceNtd?: number;
  note?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const name = input.name.trim();
  if (!name) return state;
  const idx = state.accounts.length + 1;
  const allowed: Array<'現金' | '銀行存款' | '信用卡' | '電子支付'> = [
    '現金',
    '銀行存款',
    '信用卡',
    '電子支付',
  ];
  const accountType =
    input.accountType && allowed.includes(input.accountType) ? input.accountType : '銀行存款';
  state.accounts = [
    ...state.accounts,
    {
      id: `ACC-${Date.now().toString(36).toUpperCase()}`,
      code: `A${String(idx).padStart(2, '0')}`,
      name,
      accountType,
      openingBalanceNtd: Math.round(Number(input.openingBalanceNtd) || 0),
      note: (input.note || '').trim(),
    },
  ];
  return writeState(state);
}

export function addFamilyItemMaster(input: {
  name: string;
  sku?: string;
  groupName?: '食品生鮮' | '日用消耗' | '醫療保健' | '居家耗材' | '衣物家電';
  unit?: string;
  safetyStock?: number;
  defaultUnitPriceNtd?: number;
  preferredVendor?: string;
  storageLocation?: string;
  defaultCategoryCode?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const name = input.name.trim();
  if (!name) return state;
  const allowedGroups: Array<'食品生鮮' | '日用消耗' | '醫療保健' | '居家耗材' | '衣物家電'> = [
    '食品生鮮',
    '日用消耗',
    '醫療保健',
    '居家耗材',
    '衣物家電',
  ];
  const groupName =
    input.groupName && allowedGroups.includes(input.groupName) ? input.groupName : '日用消耗';
  const idx = state.items.length + 1;
  state.items = [
    ...state.items,
    {
      id: `ITM-${Date.now().toString(36).toUpperCase()}`,
      sku: (input.sku || '').trim().toUpperCase() || `HOME-ITM-${String(idx).padStart(2, '0')}`,
      name,
      groupName,
      unit: (input.unit || '').trim() || '個',
      safetyStock: Math.max(0, Number(input.safetyStock) || 1),
      defaultUnitPriceNtd: Math.max(0, Math.round(Number(input.defaultUnitPriceNtd) || 100)),
      preferredVendor: (input.preferredVendor || '').trim() || '全聯福利中心',
      storageLocation: (input.storageLocation || '').trim() || '家庭儲物櫃',
      defaultCategoryCode:
        (input.defaultCategoryCode || '').trim() ||
        (groupName === '食品生鮮'
          ? 'EXP-FOOD'
          : groupName === '醫療保健'
          ? 'EXP-MED'
          : 'EXP-HOUSE'),
    },
  ];
  return writeState(state);
}

export function deleteFamilyMaster(
  kind: 'members' | 'accounts' | 'items',
  id: string
): FamilyLedgerErpState {
  const state = readState();
  if (kind === 'members' && state.members.length > 1) {
    state.members = state.members.filter((m) => m.id !== id);
  } else if (kind === 'accounts' && state.accounts.length > 1) {
    state.accounts = state.accounts.filter((a) => a.id !== id);
  } else if (kind === 'items' && state.items.length > 1) {
    state.items = state.items.filter((i) => i.id !== id);
  }
  return writeState(state);
}

export function activateFamilyErpTrial(input: {
  subscriberName?: string;
  subscriberPhone?: string;
  subscriberEmail?: string;
}): FamilyLedgerErpState {
  const state = readState();
  const now = new Date();
  const endsAt = addDaysIso(now, 30);
  const name = (input.subscriberName || '').trim() || state.subscription.subscriberName || '家庭管家體驗戶';
  state.subscription = {
    ...state.subscription,
    status: 'trial',
    trialStartedAt: now.toISOString(),
    trialEndsAt: endsAt,
    nextBillingDate: endsAt,
    subscriberName: name,
    subscriberPhone: (input.subscriberPhone || '').trim() || state.subscription.subscriberPhone,
    subscriberEmail: (input.subscriberEmail || '').trim() || state.subscription.subscriberEmail,
    billingHistory: [
      {
        id: `FAM-TRIAL-${Date.now().toString().slice(-5)}`,
        createdAt: now.toISOString(),
        label: '啟用 30 天免費體驗方案',
        amountNtd: 0,
        status: '免費體驗中',
        note: `${name} 已開通全家收支明細＋進銷存 30 天免費體驗（期滿月租 NT$300）`,
      },
      ...state.subscription.billingHistory,
    ].slice(0, 20),
  };
  return writeState(state);
}

export function subscribeFamilyErpMonthly(input: {
  subscriberName?: string;
  subscriberPhone?: string;
  subscriberEmail?: string;
  autoRenew?: boolean;
}): FamilyLedgerErpState {
  const state = readState();
  const now = new Date();
  const nextBilling = addDaysIso(now, 30);
  const name = (input.subscriberName || '').trim() || state.subscription.subscriberName || '家庭月租正式戶';
  state.subscription = {
    ...state.subscription,
    status: 'active_monthly',
    monthlyActivatedAt: now.toISOString(),
    nextBillingDate: nextBilling,
    subscriberName: name,
    subscriberPhone: (input.subscriberPhone || '').trim() || state.subscription.subscriberPhone,
    subscriberEmail: (input.subscriberEmail || '').trim() || state.subscription.subscriberEmail,
    autoRenew: input.autoRenew ?? true,
    billingHistory: [
      {
        id: `FAM-M300-${Date.now().toString().slice(-5)}`,
        createdAt: now.toISOString(),
        label: '全家收支＆進銷存月租正式開通（NT$300／月）',
        amountNtd: 300,
        status: '已開通',
        note: `${name} 已加入月租 NT$300 正式方案，享有不限家庭成員、無限流水帳與進銷存雲端備份`,
      },
      ...state.subscription.billingHistory,
    ].slice(0, 20),
  };
  return writeState(state);
}
