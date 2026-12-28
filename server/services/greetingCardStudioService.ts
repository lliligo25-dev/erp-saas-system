/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';

export type GreetingContactGroup = '家人長輩' | '摯友同學' | '客戶貴人' | '鄰里社團';

export type GreetingCardLayoutStyle = 'editorial' | 'classic_frame' | 'cinema_bar' | 'polaroid';
export type GreetingCardAspectRatio = '4:3' | '1:1' | '3:4';
export type GreetingCardFontStyle = 'serif' | 'calligraphy' | 'sans';

export interface GreetingSubscriptionRecord {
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

export interface GreetingContactRecord {
  id: string;
  name: string;
  salutation: string;
  group: GreetingContactGroup;
  occasionLabel: string;
  occasionDate: string;
  lineOrPhone: string;
  note: string;
  lastGreetedAt: string | null;
}

export interface SavedGreetingCardRecord {
  id: string;
  createdAt: string;
  category: string;
  occasion: string;
  backdropKey: string;
  layoutStyle: GreetingCardLayoutStyle;
  aspectRatio: GreetingCardAspectRatio;
  fontStyle: GreetingCardFontStyle;
  salutation: string;
  headline: string;
  message: string;
  signature: string;
  showDateStamp: boolean;
  textColor: string;
  scrimStrength: number;
  thumbnailDataUrl?: string;
  sentCount: number;
}

export interface GreetingSendLogRecord {
  id: string;
  sentAt: string;
  contactId?: string;
  contactName: string;
  group: string;
  occasion: string;
  cardHeadline: string;
  channel: 'LINE' | '圖片下載' | '系統分享' | '複製祝福文';
  messagePreview: string;
}

export interface GreetingCardStudioState {
  updatedAt: string;
  subscription: GreetingSubscriptionRecord;
  contacts: GreetingContactRecord[];
  savedCards: SavedGreetingCardRecord[];
  sendLogs: GreetingSendLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'greeting_card_studio.json');

function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString();
}

function createDefaultState(): GreetingCardStudioState {
  const now = new Date();
  const trialStartedAt = now.toISOString();
  const trialEndsAt = addDaysIso(now, 30);

  return {
    updatedAt: trialStartedAt,
    subscription: {
      planName: '暖心光影｜親朋好友平時節慶關懷專業照片圖卡系統',
      monthlyPriceNtd: 100,
      freeTrialDays: 30,
      status: 'trial',
      trialStartedAt,
      trialEndsAt,
      monthlyActivatedAt: null,
      nextBillingDate: trialEndsAt,
      subscriberName: '體驗會員',
      subscriberPhone: '',
      subscriberEmail: '',
      autoRenew: false,
      billingHistory: [
        {
          id: 'BILL-TRIAL-01',
          createdAt: trialStartedAt,
          label: '30 天全功能免費體驗開通',
          amountNtd: 0,
          status: '體驗中',
          note: '含無限高畫質無浮水印圖卡下載、個人照片套框、親友關懷通訊錄與節慶提醒',
        },
      ],
    },
    contacts: [
      {
        id: 'GC-001',
        name: '親愛的媽媽',
        salutation: '親愛的媽媽',
        group: '家人長輩',
        occasionLabel: '天冷關懷與早安問候',
        occasionDate: '每週三・日',
        lineOrPhone: '家族 LINE 群組',
        note: '喜歡荷花、茶席與大字清晰的早安圖卡',
        lastGreetedAt: null,
      },
      {
        id: 'GC-002',
        name: '王明德大哥',
        salutation: '敬愛的王大哥',
        group: '客戶貴人',
        occasionLabel: '重要節慶致意',
        occasionDate: '冬至／農曆春節',
        lineOrPhone: '0912-345-678',
        note: '合作多年貴人，偏愛雅緻風景與書法框風格',
        lastGreetedAt: null,
      },
      {
        id: 'GC-003',
        name: '林美華阿姨',
        salutation: '親愛的林阿姨',
        group: '家人長輩',
        occasionLabel: '生日祝福',
        occasionDate: '下月 15 日',
        lineOrPhone: 'LINE：美華阿姨',
        note: '最喜歡牡丹花束與溫暖平安祝福語',
        lastGreetedAt: null,
      },
      {
        id: 'GC-004',
        name: '陳志豪同學',
        salutation: '志豪好友',
        group: '摯友同學',
        occasionLabel: '週末愉快問候',
        occasionDate: '每逢連假',
        lineOrPhone: '大學老友群組',
        note: '平常工作忙，適合簡潔有質感的咖啡茶香問候卡',
        lastGreetedAt: null,
      },
      {
        id: 'GC-005',
        name: '仁愛里鄰居好友群',
        salutation: '各位親愛的好鄰居',
        group: '鄰里社團',
        occasionLabel: '二十四節氣與元宵中秋',
        occasionDate: '節氣與佳節',
        lineOrPhone: '社區交流群組',
        note: '適合大方喜氣、色彩柔和的攝影圖卡',
        lastGreetedAt: null,
      },
    ],
    savedCards: [
      {
        id: 'CARD-SEED-01',
        createdAt: trialStartedAt,
        category: '平時日常',
        occasion: '早安平安',
        backdropKey: 'morning_sunlight',
        layoutStyle: 'editorial',
        aspectRatio: '4:3',
        fontStyle: 'serif',
        salutation: '親愛的家人與好友',
        headline: '早安平安・順心如意',
        message: '晨光微暖，沏一壺好茶，願您今天心情舒朗、事事順遂，平安健康常伴左右。',
        signature: '摯友 敬祝',
        showDateStamp: true,
        textColor: '#FFFDF7',
        scrimStrength: 52,
        sentCount: 3,
      },
      {
        id: 'CARD-SEED-02',
        createdAt: trialStartedAt,
        category: '傳統節慶',
        occasion: '新春賀歲',
        backdropKey: 'spring_festival',
        layoutStyle: 'classic_frame',
        aspectRatio: '4:3',
        fontStyle: 'calligraphy',
        salutation: '敬愛的長輩與貴人',
        headline: '恭賀新禧・萬事勝意',
        message: '歲序更迭，華燈初上。感謝這一年來的照顧與提攜，謹祝闔府平安健康、財源廣進、福滿門庭。',
        signature: '晚輩 敬賀',
        showDateStamp: true,
        textColor: '#FEF3C7',
        scrimStrength: 56,
        sentCount: 2,
      },
      {
        id: 'CARD-SEED-03',
        createdAt: trialStartedAt,
        category: '親友溫馨',
        occasion: '生日快樂',
        backdropKey: 'birthday_floral',
        layoutStyle: 'polaroid',
        aspectRatio: '4:3',
        fontStyle: 'serif',
        salutation: '親愛的林阿姨',
        headline: '生日快樂・芳華常在',
        message: '獻上一束晨曦繁花，願您歲歲安康、天天笑口常開，每個日子都被溫柔與幸福環繞。',
        signature: '永遠關心您的朋友',
        showDateStamp: true,
        textColor: '#1E293B',
        scrimStrength: 28,
        sentCount: 1,
      },
    ],
    sendLogs: [
      {
        id: 'LOG-SEED-01',
        sentAt: trialStartedAt,
        contactId: 'GC-001',
        contactName: '親愛的媽媽',
        group: '家人長輩',
        occasion: '早安平安',
        cardHeadline: '早安平安・順心如意',
        channel: 'LINE',
        messagePreview: '親愛的媽媽，早安！天氣轉涼記得添衣，祝您今日順心安康。',
      },
    ],
  };
}

function readState(): GreetingCardStudioState {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createDefaultState();
      writeState(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<GreetingCardStudioState>;
    const fallback = createDefaultState();
    return {
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
      subscription: parsed.subscription ? { ...fallback.subscription, ...parsed.subscription } : fallback.subscription,
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : fallback.contacts,
      savedCards: Array.isArray(parsed.savedCards) ? parsed.savedCards : fallback.savedCards,
      sendLogs: Array.isArray(parsed.sendLogs) ? parsed.sendLogs : fallback.sendLogs,
    };
  } catch {
    return createDefaultState();
  }
}

function writeState(state: GreetingCardStudioState): GreetingCardStudioState {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
  return state;
}

export function getGreetingCardStudioState(): GreetingCardStudioState {
  return readState();
}

export function activateGreetingTrial(input: {
  subscriberName?: string;
  subscriberPhone?: string;
  subscriberEmail?: string;
}): GreetingCardStudioState {
  const state = readState();
  const now = new Date();
  const endsAt = addDaysIso(now, 30);
  const name = (input.subscriberName || '').trim() || state.subscription.subscriberName || '體驗會員';
  const phone = (input.subscriberPhone || '').trim() || state.subscription.subscriberPhone;
  const email = (input.subscriberEmail || '').trim() || state.subscription.subscriberEmail;

  state.subscription = {
    ...state.subscription,
    status: 'trial',
    trialStartedAt: now.toISOString(),
    trialEndsAt: endsAt,
    nextBillingDate: endsAt,
    subscriberName: name,
    subscriberPhone: phone,
    subscriberEmail: email,
    billingHistory: [
      {
        id: `BILL-TRIAL-${Date.now().toString().slice(-5)}`,
        createdAt: now.toISOString(),
        label: '啟用 30 天免費體驗資格',
        amountNtd: 0,
        status: '免費體驗中',
        note: `${name} 已開通 30 天全功能體驗（期滿月租 NT$100）`,
      },
      ...state.subscription.billingHistory,
    ].slice(0, 20),
  };
  return writeState(state);
}

export function subscribeGreetingMonthlyPlan(input: {
  subscriberName?: string;
  subscriberPhone?: string;
  subscriberEmail?: string;
  autoRenew?: boolean;
}): GreetingCardStudioState {
  const state = readState();
  const now = new Date();
  const nextMonth = addDaysIso(now, 30);
  const name = (input.subscriberName || '').trim() || state.subscription.subscriberName || '月租會員';
  const phone = (input.subscriberPhone || '').trim() || state.subscription.subscriberPhone;
  const email = (input.subscriberEmail || '').trim() || state.subscription.subscriberEmail;

  state.subscription = {
    ...state.subscription,
    status: 'active_monthly',
    monthlyActivatedAt: now.toISOString(),
    nextBillingDate: nextMonth,
    subscriberName: name,
    subscriberPhone: phone,
    subscriberEmail: email,
    autoRenew: input.autoRenew ?? true,
    billingHistory: [
      {
        id: `BILL-M100-${Date.now().toString().slice(-5)}`,
        createdAt: now.toISOString(),
        label: '月租正式方案開通（NT$100／月）',
        amountNtd: 100,
        status: '已開通',
        note: `${name} 已加入月租 NT$100 專業照片圖卡正式會員，享有無限下載、雲端圖卡庫與節慶群發提醒`,
      },
      ...state.subscription.billingHistory,
    ].slice(0, 20),
  };
  return writeState(state);
}

export function addGreetingContact(input: {
  name: string;
  salutation?: string;
  group?: GreetingContactGroup;
  occasionLabel?: string;
  occasionDate?: string;
  lineOrPhone?: string;
  note?: string;
}): GreetingCardStudioState {
  const state = readState();
  const cleanName = input.name.trim();
  if (!cleanName) return state;

  const allowedGroups: GreetingContactGroup[] = ['家人長輩', '摯友同學', '客戶貴人', '鄰里社團'];
  const group: GreetingContactGroup =
    input.group && allowedGroups.includes(input.group) ? input.group : '家人長輩';

  const newContact: GreetingContactRecord = {
    id: `GC-${Date.now().toString(36).toUpperCase()}`,
    name: cleanName,
    salutation: (input.salutation || '').trim() || `親愛的${cleanName}`,
    group,
    occasionLabel: (input.occasionLabel || '').trim() || '日常問候與佳節祝福',
    occasionDate: (input.occasionDate || '').trim() || '平時與節慶',
    lineOrPhone: (input.lineOrPhone || '').trim() || 'LINE 好友',
    note: (input.note || '').trim(),
    lastGreetedAt: null,
  };

  state.contacts = [newContact, ...state.contacts].slice(0, 120);
  return writeState(state);
}

export function deleteGreetingContact(contactId: string): GreetingCardStudioState {
  const state = readState();
  state.contacts = state.contacts.filter((c) => c.id !== contactId);
  return writeState(state);
}

export function saveGreetingCard(input: {
  category: string;
  occasion: string;
  backdropKey: string;
  layoutStyle: GreetingCardLayoutStyle;
  aspectRatio: GreetingCardAspectRatio;
  fontStyle: GreetingCardFontStyle;
  salutation: string;
  headline: string;
  message: string;
  signature: string;
  showDateStamp: boolean;
  textColor: string;
  scrimStrength: number;
  thumbnailDataUrl?: string;
}): GreetingCardStudioState {
  const state = readState();
  const safeThumb =
    typeof input.thumbnailDataUrl === 'string' &&
    input.thumbnailDataUrl.startsWith('data:image/') &&
    input.thumbnailDataUrl.length < 320_000
      ? input.thumbnailDataUrl
      : undefined;

  const newCard: SavedGreetingCardRecord = {
    id: `CARD-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    category: (input.category || '平時日常').trim(),
    occasion: (input.occasion || '溫馨問候').trim(),
    backdropKey: (input.backdropKey || 'morning_sunlight').trim(),
    layoutStyle: input.layoutStyle || 'editorial',
    aspectRatio: input.aspectRatio || '4:3',
    fontStyle: input.fontStyle || 'serif',
    salutation: (input.salutation || '').trim(),
    headline: (input.headline || '平安順心').trim(),
    message: (input.message || '').trim(),
    signature: (input.signature || '').trim(),
    showDateStamp: Boolean(input.showDateStamp),
    textColor: (input.textColor || '#FFFDF7').trim(),
    scrimStrength: Math.max(0, Math.min(85, Number(input.scrimStrength) || 45)),
    thumbnailDataUrl: safeThumb,
    sentCount: 0,
  };

  state.savedCards = [newCard, ...state.savedCards].slice(0, 48);
  return writeState(state);
}

export function deleteGreetingCard(cardId: string): GreetingCardStudioState {
  const state = readState();
  state.savedCards = state.savedCards.filter((c) => c.id !== cardId);
  return writeState(state);
}

export function recordGreetingSendLog(input: {
  contactId?: string;
  contactName: string;
  group?: string;
  occasion?: string;
  cardHeadline: string;
  channel: 'LINE' | '圖片下載' | '系統分享' | '複製祝福文';
  messagePreview?: string;
}): GreetingCardStudioState {
  const state = readState();
  const nowIso = new Date().toISOString();

  if (input.contactId) {
    state.contacts = state.contacts.map((c) =>
      c.id === input.contactId ? { ...c, lastGreetedAt: nowIso } : c
    );
  }

  const log: GreetingSendLogRecord = {
    id: `GLOG-${Date.now().toString(36).toUpperCase()}`,
    sentAt: nowIso,
    contactId: input.contactId,
    contactName: (input.contactName || '親朋好友').trim(),
    group: (input.group || '親友群組').trim(),
    occasion: (input.occasion || '日常問候').trim(),
    cardHeadline: (input.cardHeadline || '平安順心').trim(),
    channel: input.channel || 'LINE',
    messagePreview: (input.messagePreview || '').trim().slice(0, 140),
  };

  state.sendLogs = [log, ...state.sendLogs].slice(0, 80);
  return writeState(state);
}
