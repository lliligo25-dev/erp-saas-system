/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Apple,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Contact,
  FolderOpen,
  HeartPulse,
  ListTodo,
  Lock,
  Network,
  Package,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
  SlidersHorizontal,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import type { BreakfastSystemApprovalStatus } from '../types/erp';
import { erpEngine } from '../services/erpEngine';
import {
  MEMBER_WORKSPACE_META_UPDATED_EVENT,
  setMemberProfessionRaw,
} from '../services/memberFiveStarConfig';
import {
  MemberAiMenuCardGrid,
  resolveAiModuleCoverImage,
  type AiMenuVisualCardItem,
} from './MemberAiMenuCardGrid';
import { SALON_HERO_COVER_PHOTO } from '../services/hairSalonPosPhotos';

export type ProfessionKey =
  | 'TCM_THERAPIST'
  | 'BREAKFAST_OWNER'
  | 'NAIL_BEAUTY'
  | 'FRUIT_SHOP'
  | 'ECOMMERCE_SELLER'
  | 'ATOMY_LEADER'
  | 'ASSOC_OFFICER'
  | 'ELDER_CARE';

export interface ProfessionModuleShortcut {
  label: string;
  desc: string;
  targetSys: string;
  baseKey: string;
  isBreakfastApp?: boolean;
}

export interface ProfessionDefinition {
  key: ProfessionKey;
  title: string;
  shortName: string;
  industryTag: string;
  summary: string;
  primaryBaseKey: string;
  primaryTargetSys: string;
  isBreakfastApp?: boolean;
  shortcuts: ProfessionModuleShortcut[];
}

export const MEMBER_PROFESSION_CATALOG: ProfessionDefinition[] = [
  {
    key: 'TCM_THERAPIST',
    title: '傳統理療師系統',
    shortName: '傳統理療師系統',
    industryTag: '推拿整復 · 經絡調理',
    summary: '專為傳統理療師與推拿調理師設計：建立顧客體質與部位症狀主檔、紀錄每次調理處置與療程收費，並銜接預約排班與同業公會。',
    primaryBaseKey: 'TCM',
    primaryTargetSys: 'TCM_M',
    shortcuts: [
      {
        label: '傳統理療顧客主檔',
        desc: '記錄顧客姓名、聯絡方式、主要不適部位與調理備註',
        targetSys: 'TCM_M',
        baseKey: 'TCM',
      },
      {
        label: '理療處置與營收流水',
        desc: '記錄每次推拿調理部位、處置內容、療程收費與業績統計',
        targetSys: 'TCM_T',
        baseKey: 'TCM',
      },
      {
        label: '理療時段預約排程',
        desc: '管理顧客預約看診／調理時段，避免尖峰撞單',
        targetSys: 'BOOKING',
        baseKey: 'BOOKING',
      },
      {
        label: '中醫藥聯誼會 / 同業交流',
        desc: '選配診所單位、同業職務與會費活動紀錄',
        targetSys: 'ASSOC_M',
        baseKey: 'ASSOC',
      },
    ],
  },
  {
    key: 'BREAKFAST_OWNER',
    title: '專屬早餐店 / 餐飲門市系統',
    shortName: '專屬早餐店系統',
    industryTag: '餐飲門市 · 月租 500 元 (1×5 分紅)',
    summary: '獨立早餐店智慧系統：桌邊掃碼點餐、老闆自己打字改菜單、廚房即時出餐看板（KDS）、每日日結 CSV 與三階多方案桌貼立牌。',
    primaryBaseKey: 'BREAKFAST',
    primaryTargetSys: 'BREAKFAST_APP',
    isBreakfastApp: true,
    shortcuts: [
      {
        label: '開啟獨立專屬早餐店系統',
        desc: '掃碼點餐前台、老闆自建菜單、廚房出餐看板與每日日結',
        targetSys: 'BREAKFAST_APP',
        baseKey: 'BREAKFAST',
        isBreakfastApp: true,
      },
      {
        label: '食材與門市聯絡人',
        desc: '管理蛋商、吐司供應商與熟客電話',
        targetSys: 'CONTACT_M',
        baseKey: 'CONTACT',
      },
    ],
  },
  {
    key: 'NAIL_BEAUTY',
    title: '美甲 / 美容 / 醫美設計師系統',
    shortName: '美甲醫美系統',
    industryTag: '美業沙龍 · 預約施作',
    summary: '管理熟客款式偏好、設計師排班、施作項目與預估收費流水，並自動累計今日與本月業績。',
    primaryBaseKey: 'NAIL',
    primaryTargetSys: 'NAIL_M',
    shortcuts: [
      {
        label: '美甲醫美顧客主檔',
        desc: '記錄設計師、常做款式與顧客肌膚／甲況備註',
        targetSys: 'NAIL_M',
        baseKey: 'NAIL',
      },
      {
        label: '施作預約與業績流水',
        desc: '追蹤每次施作項目、作品照片與實收金額',
        targetSys: 'NAIL_T',
        baseKey: 'NAIL',
      },
      {
        label: '線上預約排程管理',
        desc: '整合個人預約表單承接新舊客預約時段',
        targetSys: 'BOOKING',
        baseKey: 'BOOKING',
      },
    ],
  },
  {
    key: 'FRUIT_SHOP',
    title: '水果店 / 生鮮零售系統',
    shortName: '水果店管理系統',
    industryTag: '生鮮門市 · 進銷存管理',
    summary: '記錄果品單價、產地、供應商與安全庫存，即時登記進貨與批發零售流水。',
    primaryBaseKey: 'FRUIT',
    primaryTargetSys: 'FRUIT_M',
    shortcuts: [
      {
        label: '水果品項與產地主檔',
        desc: '單價、目前庫存、產地與配合果農供應商',
        targetSys: 'FRUIT_M',
        baseKey: 'FRUIT',
      },
      {
        label: '每日進銷存流水',
        desc: '進出貨數量、金額與每日營收結算',
        targetSys: 'FRUIT_T',
        baseKey: 'FRUIT',
      },
    ],
  },
  {
    key: 'ECOMMERCE_SELLER',
    title: '團購 / 產銷電商賣家系統',
    shortName: '產銷團購系統',
    industryTag: '商品型錄 · 訂單出貨',
    summary: '建立商品目錄、售價單位與高清實拍圖，追蹤團購下單、收款與出貨紀錄。',
    primaryBaseKey: 'PRODUCT',
    primaryTargetSys: 'PRODUCT_M',
    shortcuts: [
      {
        label: '購物車產品主檔',
        desc: '管理商品分類、單價、規格單位與商品實拍',
        targetSys: 'PRODUCT_M',
        baseKey: 'PRODUCT',
      },
      {
        label: '訂單與出貨紀錄',
        desc: '追蹤買家訂購明細、收款與寄送進度',
        targetSys: 'PRODUCT_T',
        baseKey: 'PRODUCT',
      },
    ],
  },
  {
    key: 'ATOMY_LEADER',
    title: '艾多美 / 直銷組織經營系統',
    shortName: '組織經營系統',
    industryTag: '團隊推薦 · 左右線跟進',
    summary: '系統化管理經營者與愛用者名單、推薦／安置關係與左右線別，並追蹤商品體驗與成交紀錄。',
    primaryBaseKey: 'ATOMY',
    primaryTargetSys: 'ATOMY_M',
    shortcuts: [
      {
        label: '艾多美會員主檔',
        desc: '記錄會員編號、推薦人、安置人與左右線別',
        targetSys: 'ATOMY_M',
        baseKey: 'ATOMY',
      },
      {
        label: '銷售與跟進紀錄',
        desc: '追蹤體驗回饋、消費項目與回購金額',
        targetSys: 'ATOMY_T',
        baseKey: 'ATOMY',
      },
    ],
  },
  {
    key: 'ASSOC_OFFICER',
    title: '公會 / 協會 / 社團幹部系統',
    shortName: '公會聯誼系統',
    industryTag: '理監事會務 · 會費活動',
    summary: '管理會員診所與公司單位、理監事職務、常年會費繳交狀態與聯誼活動花絮。',
    primaryBaseKey: 'ASSOC',
    primaryTargetSys: 'ASSOC_M',
    shortcuts: [
      {
        label: '公會會員名冊主檔',
        desc: '診所單位、職務別、聯絡方式與年度會籍',
        targetSys: 'ASSOC_M',
        baseKey: 'ASSOC',
      },
      {
        label: '會費繳納與活動紀錄',
        desc: '記錄繳費進度、例會簽到與餐敘活動',
        targetSys: 'ASSOC_T',
        baseKey: 'ASSOC',
      },
    ],
  },
  {
    key: 'ELDER_CARE',
    title: '銀髮照護 / 社區關懷師系統',
    shortName: '長者關懷系統',
    industryTag: '社區照護 · 訪視追蹤',
    summary: '建立長輩班別、緊急聯絡人與家屬資料，定期紀錄訪視關懷與健康狀態追蹤。',
    primaryBaseKey: 'ELDER',
    primaryTargetSys: 'ELDER_M',
    shortcuts: [
      {
        label: '長者基本與家屬主檔',
        desc: '班別、班長、緊急電話與家屬聯絡方式',
        targetSys: 'ELDER_M',
        baseKey: 'ELDER',
      },
      {
        label: '訪視與關懷紀錄',
        desc: '每次電話問候、家訪照片與照護備忘',
        targetSys: 'ELDER_T',
        baseKey: 'ELDER',
      },
    ],
  },
];

const PERSONAL_OPTIONAL_PACKS = [
  {
    baseKey: 'BOOKING',
    targetSys: 'BOOKING',
    title: '個人預約系統',
    desc: '個人會面與行程預約排程',
  },
  {
    baseKey: 'TODO',
    targetSys: 'TODO_BOARD',
    title: '個人待辦任務面板',
    desc: '每日待辦拖曳看板與到期提醒',
  },
  {
    baseKey: 'GROCERY',
    targetSys: 'GROCERY_M',
    title: '家庭食材庫存 (FIFO)',
    desc: '冰箱與居家日用品效期管理',
  },
  {
    baseKey: 'ELDER',
    targetSys: 'ELDER_M',
    title: '長輩家人關懷紀錄',
    desc: '記錄家中長輩健康與重要聯絡',
  },
] as const;

function professionStorageKey(memberMid: string): string {
  return `ais_member_profession_v1_${memberMid.trim().toUpperCase()}`;
}

function getDefaultProfessionForMember(memberMid: string, memberName: string): ProfessionKey | null {
  const normalizedMid = memberMid.trim().toUpperCase();
  if (normalizedMid === 'A-00064' || memberName.includes('李永吉')) {
    return 'TCM_THERAPIST';
  }
  return null;
}

export function loadMemberProfession(memberMid: string, memberName: string): ProfessionKey | null {
  if (typeof window === 'undefined') {
    return getDefaultProfessionForMember(memberMid, memberName);
  }
  try {
    const saved = window.localStorage.getItem(professionStorageKey(memberMid));
    if (saved && MEMBER_PROFESSION_CATALOG.some((p) => p.key === saved)) {
      return saved as ProfessionKey;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultProfessionForMember(memberMid, memberName);
}

export function saveMemberProfession(memberMid: string, key: ProfessionKey): void {
  setMemberProfessionRaw(memberMid, key);
}

function getProfessionIcon(key: ProfessionKey) {
  switch (key) {
    case 'TCM_THERAPIST':
      return Activity;
    case 'BREAKFAST_OWNER':
      return UtensilsCrossed;
    case 'NAIL_BEAUTY':
      return Scissors;
    case 'FRUIT_SHOP':
      return Apple;
    case 'ECOMMERCE_SELLER':
      return Package;
    case 'ATOMY_LEADER':
      return Network;
    case 'ASSOC_OFFICER':
      return Building2;
    case 'ELDER_CARE':
      return HeartPulse;
  }
}

interface MemberPersonalProHomeProps {
  memberMid: string;
  memberName: string;
  unlockedPacks: string[];
  sysCounts: Record<string, number>;
  overdueTodoCount: number;
  cloudTabCount: number;
  crudMode?: boolean;
  customWelcomeTitle?: string;
  customWelcomeSubtitle?: string;
  onChangeCustomTexts?: (patch: {
    welcomeTitle?: string;
    welcomeSubtitle?: string;
  }) => void;
  onEnterModule: (sysKey: string, ensureBaseKey?: string) => void;
  onTogglePersonalPack: (baseKey: string) => void;
  onEnsurePackUnlocked: (baseKey: string) => void;
  onOpenAllFeed: () => void;
  onOpenOrgTree: () => void;
  onOpenOrderStore: () => void;
  onOpenCloudSheet: () => void;
  onOpenBreakfastSystem?: () => void;
  onOpenHairSalonSystem?: () => void;
  onOpenSeniorPhotoReceipt?: () => void;
}

export const MemberPersonalProHome: React.FC<MemberPersonalProHomeProps> = ({
  memberMid,
  memberName,
  unlockedPacks,
  sysCounts,
  overdueTodoCount,
  cloudTabCount,
  crudMode = false,
  customWelcomeTitle,
  customWelcomeSubtitle,
  onChangeCustomTexts,
  onEnterModule,
  onTogglePersonalPack,
  onEnsurePackUnlocked,
  onOpenAllFeed,
  onOpenOrgTree,
  onOpenOrderStore,
  onOpenCloudSheet,
  onOpenBreakfastSystem,
  onOpenHairSalonSystem,
  onOpenSeniorPhotoReceipt,
}) => {
  const [selectedProfessionKey, setSelectedProfessionKey] = useState<ProfessionKey | null>(() =>
    loadMemberProfession(memberMid, memberName)
  );
  const [homeMode, setHomeMode] = useState<'personal' | 'professional'>('personal');
  const [showProfessionPicker, setShowProfessionPicker] = useState<boolean>(false);
  const [showPersonalCustomize, setShowPersonalCustomize] = useState<boolean>(false);

  useEffect(() => {
    const loaded = loadMemberProfession(memberMid, memberName);
    setSelectedProfessionKey(loaded);
  }, [memberMid, memberName]);

  useEffect(() => {
    if (!crudMode) {
      setShowPersonalCustomize(false);
      if (selectedProfessionKey) {
        setShowProfessionPicker(false);
      }
    }
  }, [crudMode, selectedProfessionKey]);

  useEffect(() => {
    const normMid = memberMid.trim().toUpperCase();
    const onMetaUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ memberMid?: string }>).detail;
      if (!detail?.memberMid || detail.memberMid.trim().toUpperCase() === normMid) {
        setSelectedProfessionKey(loadMemberProfession(memberMid, memberName));
      }
    };
    window.addEventListener(MEMBER_WORKSPACE_META_UPDATED_EVENT, onMetaUpdated);
    return () => window.removeEventListener(MEMBER_WORKSPACE_META_UPDATED_EVENT, onMetaUpdated);
  }, [memberMid, memberName]);

  useEffect(() => {
    if (!selectedProfessionKey) return;
    const def = MEMBER_PROFESSION_CATALOG.find((p) => p.key === selectedProfessionKey);
    if (def && !def.isBreakfastApp && !unlockedPacks.includes(def.primaryBaseKey)) {
      onEnsurePackUnlocked(def.primaryBaseKey);
    }
  }, [selectedProfessionKey, unlockedPacks, onEnsurePackUnlocked]);

  const selectedProfession = useMemo(
    () => MEMBER_PROFESSION_CATALOG.find((p) => p.key === selectedProfessionKey) || null,
    [selectedProfessionKey]
  );

  const personalModules = useMemo(() => {
    const items: Array<{
      label: string;
      desc: string;
      targetSys: string;
      baseKey: string;
      count: number;
      icon: React.ComponentType<{ className?: string }>;
      alertText?: string;
    }> = [
      {
        label: '通訊錄系統',
        desc: '親朋好友、聯絡人主檔與聯繫追蹤',
        targetSys: 'CONTACT_M',
        baseKey: 'CONTACT',
        count: (sysCounts.CONTACT_M || 0) + (sysCounts.CONTACT_T || 0),
        icon: Contact,
      },
      {
        label: '活動花絮系統',
        desc: '聚餐、旅遊、會議相簿與生活花絮',
        targetSys: 'EVENT_M',
        baseKey: 'EVENT',
        count: (sysCounts.EVENT_M || 0) + (sysCounts.EVENT_T || 0),
        icon: Calendar,
      },
      {
        label: '個人預約系統',
        desc: '個人行程預約與時段管理',
        targetSys: 'BOOKING',
        baseKey: 'BOOKING',
        count: sysCounts.BOOKING || 0,
        icon: CalendarClock,
      },
      {
        label: '個人待辦任務面板',
        desc: '每日待辦事項拖曳看板與提醒',
        targetSys: 'TODO_BOARD',
        baseKey: 'TODO',
        count: sysCounts.TODO_T || 0,
        icon: ListTodo,
        alertText: overdueTodoCount > 0 ? `${overdueTodoCount} 項逾期` : undefined,
      },
    ];

    if (unlockedPacks.includes('GROCERY')) {
      items.push({
        label: '家庭食材庫存 (FIFO)',
        desc: '冰箱與居家日用品效期追蹤',
        targetSys: 'GROCERY_M',
        baseKey: 'GROCERY',
        count: (sysCounts.GROCERY_M || 0) + (sysCounts.GROCERY_T || 0),
        icon: ShoppingBasket,
      });
    }

    if (unlockedPacks.includes('ELDER') && selectedProfessionKey !== 'ELDER_CARE') {
      items.push({
        label: '長輩家人關懷紀錄',
        desc: '家中長輩聯絡與訪視照護紀錄',
        targetSys: 'ELDER_M',
        baseKey: 'ELDER',
        count: (sysCounts.ELDER_M || 0) + (sysCounts.ELDER_T || 0),
        icon: HeartPulse,
      });
    }

    return items;
  }, [sysCounts, overdueTodoCount, unlockedPacks, selectedProfessionKey]);

  const handleChooseProfession = (prof: ProfessionDefinition) => {
    setSelectedProfessionKey(prof.key);
    saveMemberProfession(memberMid, prof.key);
    if (!prof.isBreakfastApp) {
      onEnsurePackUnlocked(prof.primaryBaseKey);
    }
    setShowProfessionPicker(false);
  };

  const handleOpenShortcut = (shortcut: ProfessionModuleShortcut) => {
    if (shortcut.isBreakfastApp) {
      onOpenBreakfastSystem?.();
      return;
    }
    onEnterModule(shortcut.targetSys, shortcut.baseKey);
  };

  const handleEnterPrimaryProfession = () => {
    if (!selectedProfession) {
      setShowProfessionPicker(true);
      return;
    }
    if (selectedProfession.isBreakfastApp) {
      onOpenBreakfastSystem?.();
      return;
    }
    onEnterModule(selectedProfession.primaryTargetSys, selectedProfession.primaryBaseKey);
  };

  const ProIcon = selectedProfession ? getProfessionIcon(selectedProfession.key) : Briefcase;

  const memberRecord = erpEngine.getMemberById(memberMid);
  const breakfastApprovalStatus: BreakfastSystemApprovalStatus =
    memberRecord?.breakfastSystemStatus || 'NONE';
  const breakfastStatusMeta =
    breakfastApprovalStatus === 'APPROVED'
      ? {
          badge: memberRecord?.breakfastIsTrial ? '30天體驗中' : '已核定開通',
          badgeClass: memberRecord?.breakfastIsTrial
            ? 'text-sky-300 bg-sky-950/70 border-sky-500/40'
            : 'text-emerald-300 bg-emerald-950/70 border-emerald-500/40',
          cta: '進入專屬早餐店系統',
        }
      : breakfastApprovalStatus === 'PENDING'
        ? {
            badge: '總部核定中',
            badgeClass: 'text-amber-300 bg-amber-950/70 border-amber-500/40',
            cta: '查看早餐店核定進度',
          }
        : breakfastApprovalStatus === 'REJECTED'
          ? {
              badge: '未通過 · 可重提',
              badgeClass: 'text-rose-300 bg-rose-950/70 border-rose-500/40',
              cta: '重新申請核定早餐店系統',
            }
          : {
              badge: '免費體驗30天',
              badgeClass: 'text-sky-300 bg-sky-950/70 border-sky-500/40',
              cta: '進入 / 免費體驗早餐店系統',
            };

  const personalVisualCards = useMemo<AiMenuVisualCardItem[]>(() => {
    const categoryMeta: Record<
      string,
      { category: string; subTag: string; secondarySys?: string; secondaryPrefix?: string }
    > = {
      CONTACT: {
        category: '通訊錄',
        subTag: '聯絡主檔',
        secondarySys: 'CONTACT_T',
        secondaryPrefix: '聯繫紀錄',
      },
      EVENT: {
        category: '活動花絮',
        subTag: '相簿紀錄',
        secondarySys: 'EVENT_T',
        secondaryPrefix: '花絮明細',
      },
      BOOKING: { category: '個人預約', subTag: '時段排程' },
      TODO: { category: '待辦任務', subTag: '拖曳看板' },
      GROCERY: {
        category: '食材庫存',
        subTag: 'FIFO 效期',
        secondarySys: 'GROCERY_T',
        secondaryPrefix: '進出紀錄',
      },
      ELDER: {
        category: '長輩關懷',
        subTag: '訪視追蹤',
        secondarySys: 'ELDER_T',
        secondaryPrefix: '關懷紀錄',
      },
    };

    const moduleCards: AiMenuVisualCardItem[] = personalModules.map((mod) => {
      const meta = categoryMeta[mod.baseKey] || { category: '私人日常', subTag: 'AI 模組' };
      const secondaryCount = meta.secondarySys ? sysCounts[meta.secondarySys] || 0 : 0;
      return {
        id: `personal-${mod.targetSys}`,
        category: meta.category,
        subTag: meta.subTag,
        title: mod.label,
        desc: mod.desc,
        countLabel: `${mod.count} 筆`,
        actionHint: '點擊進入',
        imageUrl: resolveAiModuleCoverImage(mod.baseKey),
        primaryLabel: '進入',
        secondaryLabel:
          meta.secondarySys && meta.secondaryPrefix
            ? `${meta.secondaryPrefix} (${secondaryCount})`
            : undefined,
        alertText: mod.alertText,
        onPrimaryClick: () => onEnterModule(mod.targetSys, mod.baseKey),
        onSecondaryClick: meta.secondarySys
          ? () => onEnterModule(meta.secondarySys!, mod.baseKey)
          : undefined,
      };
    });

    const serviceCards: AiMenuVisualCardItem[] = [
      {
        id: 'personal-all-feed',
        category: '系統服務',
        subTag: '全模組總覽',
        title: '全部資料總覽',
        desc: '集中檢視全部模組紀錄明細',
        countLabel: `${sysCounts.ALL || 0} 筆`,
        actionHint: '點擊檢視',
        imageUrl: resolveAiModuleCoverImage('ALL'),
        primaryLabel: '開啟',
        onPrimaryClick: onOpenAllFeed,
      },
      {
        id: 'personal-org-tree',
        category: '系統服務',
        subTag: '1+1 雙軌',
        title: '我的組織網矩陣',
        desc: '雙軌安置與直推名單查詢',
        countLabel: '組織網',
        actionHint: '點擊進入',
        imageUrl: resolveAiModuleCoverImage('ATOMY'),
        primaryLabel: '查看',
        onPrimaryClick: onOpenOrgTree,
      },
      {
        id: 'personal-order-store',
        category: '系統服務',
        subTag: '加購與續約',
        title: 'AI 軟體訂購中心',
        desc: '30 天體驗與行業模組開通',
        countLabel: '30天體驗',
        actionHint: '點擊前往',
        imageUrl: resolveAiModuleCoverImage('ORDER_STORE'),
        primaryLabel: '前往',
        highlight: true,
        onPrimaryClick: onOpenOrderStore,
      },
      {
        id: 'personal-cloud-sheet',
        category: '系統服務',
        subTag: '雲端同步',
        title: `專屬雲端試算表`,
        desc: '個人獨立 Google 雲端資料庫',
        countLabel: `${cloudTabCount} 頁`,
        actionHint: '點擊檢視',
        imageUrl: resolveAiModuleCoverImage('PRODUCT'),
        primaryLabel: '開啟',
        onPrimaryClick: onOpenCloudSheet,
      },
    ];

    const quickReceiptCard: AiMenuVisualCardItem[] = onOpenSeniorPhotoReceipt
      ? [
          {
            id: 'personal-senior-photo-receipt',
            category: '活動花絮',
            subTag: '長輩免打字',
            title: '聚會拍照簽收（免打字）',
            desc: '一鍵拍照、自動壓印時間地點與手指簽名，就像快遞簽收一樣簡單',
            countLabel: `${sysCounts.EVENT_T || 0} 筆`,
            actionHint: '立即拍照',
            imageUrl: resolveAiModuleCoverImage('EVENT'),
            primaryLabel: '一鍵拍照簽收',
            highlight: true,
            onPrimaryClick: onOpenSeniorPhotoReceipt,
          },
        ]
      : [];

    return [...quickReceiptCard, ...moduleCards, ...serviceCards];
  }, [
    personalModules,
    sysCounts,
    cloudTabCount,
    onEnterModule,
    onOpenAllFeed,
    onOpenOrgTree,
    onOpenOrderStore,
    onOpenCloudSheet,
    onOpenSeniorPhotoReceipt,
  ]);

  const proVisualCards = useMemo<AiMenuVisualCardItem[]>(() => {
    const cards: AiMenuVisualCardItem[] = [];

    if (selectedProfession) {
      selectedProfession.shortcuts.forEach((sc, idx) => {
        const count = sc.isBreakfastApp
          ? null
          : sc.targetSys === 'BOOKING'
            ? sysCounts.BOOKING || 0
            : sysCounts[sc.targetSys] || 0;
        const catName = sc.isBreakfastApp
          ? '早餐店POS'
          : sc.targetSys === 'BOOKING'
            ? '預約排程'
            : sc.targetSys.endsWith('_T')
              ? '流水明細'
              : sc.targetSys.endsWith('_M')
                ? '專業主檔'
                : selectedProfession.shortName;
        cards.push({
          id: `pro-${selectedProfession.key}-${sc.targetSys}-${idx}`,
          category: catName,
          subTag: selectedProfession.shortName,
          title: sc.label,
          desc: sc.desc,
          countLabel: count !== null ? `${count} 筆` : breakfastStatusMeta.badge,
          actionHint: '點擊進入',
          imageUrl: resolveAiModuleCoverImage(sc.baseKey),
          primaryLabel: sc.isBreakfastApp ? '開啟' : '進入',
          highlight: Boolean(sc.isBreakfastApp),
          onPrimaryClick: () => handleOpenShortcut(sc),
        });
      });

      if (!selectedProfession.isBreakfastApp && onOpenBreakfastSystem) {
        cards.push({
          id: 'pro-breakfast-pos',
          category: '早餐店POS',
          subTag: '餐飲門市專屬',
          title: '專屬早餐店 POS 系統',
          desc: '桌邊掃碼點餐、菜單編輯與廚房出餐看板',
          countLabel: breakfastStatusMeta.badge,
          actionHint: '點擊進入',
          imageUrl: resolveAiModuleCoverImage('BREAKFAST'),
          primaryLabel: '進入',
          highlight: true,
          onPrimaryClick: onOpenBreakfastSystem,
        });
      }

      if (onOpenHairSalonSystem) {
        cards.push({
          id: 'pro-hair-salon-pos',
          category: '美業POS',
          subTag: '美髮沙龍專屬',
          title: '美髮沙龍 POS 智慧系統',
          desc: '髮長加價、現場工位進度、設計師業績、染膏 BOM 與髮型履歷',
          countLabel: '全新上線',
          actionHint: '點擊進入',
          imageUrl: SALON_HERO_COVER_PHOTO,
          primaryLabel: '進入',
          highlight: true,
          onPrimaryClick: onOpenHairSalonSystem,
        });
      }
    }

    cards.push(
      {
        id: 'pro-all-feed',
        category: '系統服務',
        subTag: '全模組總覽',
        title: '全部資料總覽',
        desc: '檢視全部模組主檔與流水明細',
        countLabel: `${sysCounts.ALL || 0} 筆`,
        actionHint: '點擊檢視',
        imageUrl: resolveAiModuleCoverImage('ALL'),
        primaryLabel: '開啟',
        onPrimaryClick: onOpenAllFeed,
      },
      {
        id: 'pro-order-store',
        category: '系統服務',
        subTag: '加購與續約',
        title: 'AI 軟體訂購中心',
        desc: '開通更多行業專業 AI 軟體模組',
        countLabel: '30天體驗',
        actionHint: '點擊前往',
        imageUrl: resolveAiModuleCoverImage('ORDER_STORE'),
        primaryLabel: '前往',
        highlight: true,
        onPrimaryClick: onOpenOrderStore,
      }
    );

    return cards;
  }, [
    selectedProfession,
    sysCounts,
    breakfastStatusMeta.badge,
    onOpenBreakfastSystem,
    onOpenHairSalonSystem,
    onOpenAllFeed,
    onOpenOrderStore,
  ]);

  return (
    <div className="p-3 sm:p-5 lg:p-6 max-w-6xl mx-auto w-full space-y-4">
      {/* PRIMARY DUAL BUTTONS: 私人 / 專業 */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setHomeMode('personal')}
          aria-pressed={homeMode === 'personal'}
          className={`h-14 sm:h-16 px-4 rounded-2xl border flex items-center justify-center gap-2.5 text-base sm:text-lg font-bold transition-all cursor-pointer ${
            homeMode === 'personal'
              ? 'bg-sky-600 border-sky-400 text-white shadow-lg shadow-sky-950/40'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-300'
          }`}
        >
          <User className="w-5 h-5 shrink-0" />
          <span>私人</span>
          <span
            className={`text-xs font-mono hidden sm:inline ${
              homeMode === 'personal' ? 'text-sky-100' : 'text-slate-400'
            }`}
          >
            ({personalModules.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setHomeMode('professional')}
          aria-pressed={homeMode === 'professional'}
          className={`h-14 sm:h-16 px-4 rounded-2xl border flex items-center justify-center gap-2.5 text-base sm:text-lg font-bold transition-all cursor-pointer ${
            homeMode === 'professional'
              ? 'bg-amber-600 border-amber-400 text-white shadow-lg shadow-amber-950/40'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-300'
          }`}
        >
          <ProIcon className="w-5 h-5 shrink-0" />
          <span>專業</span>
          {selectedProfession && (
            <span
              className={`text-xs font-semibold hidden sm:inline truncate max-w-[160px] ${
                homeMode === 'professional' ? 'text-amber-100' : 'text-slate-400'
              }`}
            >
              · {selectedProfession.shortName}
            </span>
          )}
        </button>
      </div>

      {/* ================= TAB 1: 私人 (Breakfast-POS-Style AI Visual Menu Cards) ================= */}
      {homeMode === 'personal' && (
        <div className="space-y-3.5">
          {crudMode && showPersonalCustomize && (
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2.5">
              <div className="text-xs font-bold text-slate-200">
                勾選您日常需要的私人 AI 系統（通訊錄與活動花絮為標配）
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {PERSONAL_OPTIONAL_PACKS.map((opt) => {
                  const active = unlockedPacks.includes(opt.baseKey);
                  return (
                    <button
                      key={opt.baseKey}
                      type="button"
                      onClick={() => onTogglePersonalPack(opt.baseKey)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-start gap-2 ${
                        active
                          ? 'bg-sky-950/60 border-sky-500/70 text-slate-100'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-sky-600 border-sky-500 text-white'
                            : 'border-slate-600 bg-slate-900'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{opt.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{opt.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <MemberAiMenuCardGrid
            items={personalVisualCards}
            searchPlaceholder="快搜私人 AI 選單..."
            headerLeft={
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-100 truncate">
                    私人 AI 選單圖卡
                  </div>
                  <div className="text-[11px] text-sky-400 font-medium truncate">
                    個人日常需求 · {personalModules.length} 項已啟用
                  </div>
                </div>
              </div>
            }
            headerRight={
              crudMode ? (
                <button
                  type="button"
                  onClick={() => setShowPersonalCustomize((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-amber-500/60 text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showPersonalCustomize ? '完成設定' : '自訂個人需求'}</span>
                </button>
              ) : undefined
            }
          />
        </div>
      )}

      {/* ================= TAB 2: 專業 (Breakfast-POS-Style AI Visual Menu Cards) ================= */}
      {homeMode === 'professional' && (
        <div className="space-y-3.5">
          {/* Industry Profession Picker Grid (when choosing or modifying) */}
          {(showProfessionPicker || !selectedProfession) && (
            <div className="p-4 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs sm:text-sm font-bold text-slate-100">
                  請選擇您的職業／行業專屬 AI 軟體系統：
                </div>
                {selectedProfession && (
                  <button
                    type="button"
                    onClick={() => setShowProfessionPicker(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    收合
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {MEMBER_PROFESSION_CATALOG.map((prof) => {
                  const PIcon = getProfessionIcon(prof.key);
                  const isSelected = selectedProfessionKey === prof.key;
                  return (
                    <button
                      key={prof.key}
                      type="button"
                      onClick={() => handleChooseProfession(prof)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-amber-950/60 border-amber-500 text-slate-100'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-amber-500/60'
                      }`}
                    >
                      <PIcon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isSelected ? 'text-amber-400' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="text-xs font-bold truncate">{prof.title}</div>
                          {prof.isBreakfastApp && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 ${breakfastStatusMeta.badgeClass}`}
                            >
                              {breakfastApprovalStatus === 'APPROVED' ? (
                                <CheckCircle2 className="w-2.5 h-2.5" />
                              ) : breakfastApprovalStatus === 'PENDING' ? (
                                <Clock className="w-2.5 h-2.5" />
                              ) : (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              <span>{breakfastStatusMeta.badge}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {prof.industryTag}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <MemberAiMenuCardGrid
            items={proVisualCards}
            searchPlaceholder="快搜專業 AI 選單..."
            headerLeft={
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <ProIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-100 truncate">
                    {selectedProfession ? selectedProfession.title : '專業 AI 選單圖卡'}
                  </div>
                  <div className="text-[11px] text-amber-400 font-medium truncate">
                    {selectedProfession
                      ? selectedProfession.industryTag
                      : '尚未選定職業 · 支援 8 大行業系統'}
                  </div>
                </div>
              </div>
            }
            headerRight={
              <div className="flex items-center gap-2">
                {(crudMode || !selectedProfession) && (
                  <button
                    type="button"
                    onClick={() => setShowProfessionPicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-amber-500/60 text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>
                      {showProfessionPicker
                        ? '收合行業選單'
                        : selectedProfession
                          ? '更換職業系統'
                          : '選擇我的職業'}
                    </span>
                  </button>
                )}
                {selectedProfession && (
                  <button
                    type="button"
                    onClick={handleEnterPrimaryProfession}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <span>進入主系統</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            }
          />
        </div>
      )}
    </div>
  );
};
