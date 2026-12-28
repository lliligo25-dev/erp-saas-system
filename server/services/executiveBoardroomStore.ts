/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type BoardroomPlanTier =
  | 'trial_14d'
  | 'personal_bundle_680'
  | 'personal_bundle_980'
  | 'sme_1200'
  | 'flagship_2900'
  | 'private_8800';
export type BoardroomRequestPlan =
  | 'personal_bundle_680'
  | 'personal_bundle_980'
  | 'sme_1200'
  | 'flagship_2900'
  | 'private_8800'
  | 'addon_200gb';
export type BoardroomSubscriptionStatus = 'active' | 'expired' | 'suspended';

export interface BoardroomPlanSpec {
  id: BoardroomPlanTier;
  label: string;
  monthlyPriceNtd: number;
  maxParticipants: number;
  monthlySfuGbCap: number; // -1 = unlimited
  supportsBreakoutAi: boolean;
  supportsWatermark: boolean;
  supportsWaitingRoom: boolean;
  audienceSummary: string;
}

export const HARD_MAX_BOARDROOM_PARTICIPANTS = 12;

export const BOARDROOM_PLAN_CATALOG: Record<BoardroomPlanTier, BoardroomPlanSpec> = {
  trial_14d: {
    id: 'trial_14d',
    label: '會員免費體驗 30 天（1～12 人雙向會議＋單向直播）',
    monthlyPriceNtd: 0,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: 40,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary: '會員免費體驗 30 天・限 1～12 人同步雙向視訊（商務會議／家族聚會／長輩視訊・超出 12 人無法進入）',
  },
  personal_bundle_680: {
    id: 'personal_bundle_680',
    label: '個人全能標準月租合購 (NT$ 680/月)',
    monthlyPriceNtd: 680,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: 60,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary:
      '個人專屬 1～12 人雙向視訊會議（60 GB）＋單向活動／商品直播（P2P 1080p）＋免費 1080p 高清錄影回放',
  },
  personal_bundle_980: {
    id: 'personal_bundle_980',
    label: '個人全能百人專業月租合購 (NT$ 980/月)',
    monthlyPriceNtd: 980,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: 120,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary:
      '個人專屬 1～12 人雙向視訊會議（120 GB）＋單向百人活動直播（三引擎 100 GB）＋4K 劇院單向轉播＋免費 1080p 錄影回放',
  },
  sme_1200: {
    id: 'sme_1200',
    label: '中小企業整包月租版 (NT$ 1,200/月)',
    monthlyPriceNtd: 1200,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: 150,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary: '1～12 人高清同步視訊・簡報／分組／AI 寫入 ERP・150 GB 雲端額度（超出 12 人無法進入）',
  },
  flagship_2900: {
    id: 'flagship_2900',
    label: '企業高管旗艦版 (NT$ 2,900/月)',
    monthlyPriceNtd: 2900,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: 400,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary: '1～12 人高清同步視訊・各分組獨立 AI 匯總・防偷拍浮水印・400 GB 額度（超出 12 人無法進入）',
  },
  private_8800: {
    id: 'private_8800',
    label: '大企業私有部署版 (NT$ 8,800/月)',
    monthlyPriceNtd: 8800,
    maxParticipants: HARD_MAX_BOARDROOM_PARTICIPANTS,
    monthlySfuGbCap: -1,
    supportsBreakoutAi: true,
    supportsWatermark: true,
    supportsWaitingRoom: true,
    audienceSummary: '專屬主機架構・1～12 人最高畫質同步視訊・不限流量額度・私有雲歸檔（超出 12 人無法進入）',
  },
};

export interface BoardroomBillingRequest {
  requestId: string;
  companyKey: string;
  companyName: string;
  contactName: string;
  targetPlan: BoardroomRequestPlan;
  amountNtd: number;
  paymentMethod: 'bank_transfer' | 'corporate_invoice' | 'line_pay' | 'cash_agent';
  paymentRef: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
}

export interface BoardroomSubscriptionRecord {
  companyKey: string;
  companyName: string;
  plan: BoardroomPlanTier;
  status: BoardroomSubscriptionStatus;
  trialStartedAt: string;
  expiresAt: string;
  usageMonth: string; // YYYY-MM
  sfuQuotaGb: number; // -1 = unlimited
  sfuUsedGb: number;
  totalMeetingMinutes: number;
  totalMeetingsHosted: number;
  freeTrial30dClaimedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicBoardroomSubscription {
  companyKey: string;
  companyName: string;
  plan: BoardroomPlanTier;
  planLabel: string;
  monthlyPriceNtd: number;
  maxParticipants: number;
  status: BoardroomSubscriptionStatus;
  canHostMeeting: boolean;
  canUseCloudSfu: boolean;
  cloudSfuQuotaExhausted: boolean;
  daysRemaining: number;
  expiresAt: string;
  usageMonth: string;
  sfuQuotaGb: number;
  sfuUsedGb: number;
  sfuRemainingGb: number;
  sfuUsagePct: number;
  totalMeetingMinutes: number;
  totalMeetingsHosted: number;
  freeTrial30dClaimed: boolean;
  pendingRequests: BoardroomBillingRequest[];
}

export interface ExecutiveActionItem {
  id: string;
  title: string;
  ownerName: string;
  department: string;
  priority: '高' | '中' | '低';
  dueDate: string;
  detail: string;
  dispatchedToErp?: boolean;
  dispatchedTodoId?: string;
}

export interface BoardroomMinutesArchive {
  archiveId: string;
  roomId: string;
  companyKey: string;
  meetingTitle: string;
  hostName: string;
  heldAt: string;
  participantNames: string[];
  breakoutRoomsUsed: string[];
  executiveSummary: string;
  keyDecisions: string[];
  breakoutHighlights: Array<{ groupName: string; summary: string }>;
  actionItems: ExecutiveActionItem[];
  risksAndFollowups: string[];
  transcriptCount: number;
  modelUsed: string;
  createdAt: string;
}

interface PersistedBoardroomData {
  subscriptions: Record<string, BoardroomSubscriptionRecord>;
  billingRequests: BoardroomBillingRequest[];
  archives: BoardroomMinutesArchive[];
}

const DATA_DIR = path.resolve(process.cwd(), '.erp-server-data');
const STORE_PATH = path.join(DATA_DIR, 'executive-boardrooms.json');

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeCompanyKey(raw: unknown): string {
  const clean = sanitizeText(raw, 48)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  return clean || 'CORP-DEMO-01';
}

function getCurrentMonthKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function addDaysIso(baseIso: string | null, days: number): string {
  const nowMs = Date.now();
  const baseMs = baseIso ? Math.max(nowMs, new Date(baseIso).getTime() || nowMs) : nowMs;
  return new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
}

function getRequestAmountNtd(targetPlan: BoardroomRequestPlan): number {
  switch (targetPlan) {
    case 'personal_bundle_680':
      return 680;
    case 'personal_bundle_980':
      return 980;
    case 'sme_1200':
      return 1200;
    case 'flagship_2900':
      return 2900;
    case 'private_8800':
      return 8800;
    case 'addon_200gb':
      return 400;
  }
}

class ExecutiveBoardroomStore {
  private data: PersistedBoardroomData = {
    subscriptions: {},
    billingRequests: [],
    archives: [],
  };

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (!fs.existsSync(STORE_PATH)) return;
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedBoardroomData>;
      if (parsed && typeof parsed === 'object') {
        this.data = {
          subscriptions:
            parsed.subscriptions && typeof parsed.subscriptions === 'object'
              ? parsed.subscriptions
              : {},
          billingRequests: Array.isArray(parsed.billingRequests) ? parsed.billingRequests : [],
          archives: Array.isArray(parsed.archives) ? parsed.archives : [],
        };
      }
    } catch {
      // keep clean empty state
    }
  }

  private persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, STORE_PATH);
    } catch {
      // ignore disk write issues in read-only sandbox
    }
  }

  private ensureMonthlyCycle(rec: BoardroomSubscriptionRecord) {
    const curMonth = getCurrentMonthKey();
    if (rec.usageMonth !== curMonth) {
      rec.usageMonth = curMonth;
      rec.sfuUsedGb = 0;
      rec.sfuQuotaGb = BOARDROOM_PLAN_CATALOG[rec.plan].monthlySfuGbCap;
    }
    if (rec.status === 'active') {
      const expMs = new Date(rec.expiresAt).getTime();
      if (!Number.isFinite(expMs) || expMs <= Date.now()) {
        rec.status = 'expired';
      }
    }
  }

  public getOrCreateSubscription(
    rawCompanyKey: unknown,
    rawCompanyName?: unknown
  ): BoardroomSubscriptionRecord {
    const key = normalizeCompanyKey(rawCompanyKey);
    const cleanName = sanitizeText(rawCompanyName, 48);
    let rec = this.data.subscriptions[key];
    const nowIso = new Date().toISOString();

    if (!rec) {
      rec = {
        companyKey: key,
        companyName: cleanName || `企業高管專區 (${key})`,
        plan: 'trial_14d',
        status: 'active',
        trialStartedAt: nowIso,
        expiresAt: addDaysIso(nowIso, 30),
        usageMonth: getCurrentMonthKey(),
        sfuQuotaGb: BOARDROOM_PLAN_CATALOG.trial_14d.monthlySfuGbCap,
        sfuUsedGb: 0,
        totalMeetingMinutes: 0,
        totalMeetingsHosted: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.data.subscriptions[key] = rec;
      this.persist();
    } else {
      let dirty = false;
      if (cleanName && rec.companyName.startsWith('企業高管專區')) {
        rec.companyName = cleanName;
        dirty = true;
      }
      const beforeStatus = rec.status;
      const beforeMonth = rec.usageMonth;
      this.ensureMonthlyCycle(rec);
      if (beforeStatus !== rec.status || beforeMonth !== rec.usageMonth) {
        dirty = true;
      }
      if (dirty) {
        rec.updatedAt = nowIso;
        this.persist();
      }
    }
    return rec;
  }

  public toPublicSnapshot(rec: BoardroomSubscriptionRecord): PublicBoardroomSubscription {
    this.ensureMonthlyCycle(rec);
    const spec = BOARDROOM_PLAN_CATALOG[rec.plan];
    const nowMs = Date.now();
    const expMs = new Date(rec.expiresAt).getTime();
    const daysRemaining =
      rec.status === 'active' && Number.isFinite(expMs) && expMs > nowMs
        ? Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000)))
        : 0;
    const isUnlimited = rec.sfuQuotaGb < 0;
    const usedRounded = Math.round(rec.sfuUsedGb * 100) / 100;
    const remainingGb = isUnlimited
      ? 9999
      : Math.max(0, Math.round((rec.sfuQuotaGb - usedRounded) * 100) / 100);
    const quotaExhausted = !isUnlimited && usedRounded >= rec.sfuQuotaGb;
    const usagePct = isUnlimited
      ? 0
      : rec.sfuQuotaGb > 0
      ? Math.min(100, Math.round((usedRounded / rec.sfuQuotaGb) * 1000) / 10)
      : 0;
    const canHostMeeting = rec.status === 'active' && daysRemaining > 0;
    const canUseCloudSfu = canHostMeeting && !quotaExhausted;

    const pendingRequests = this.data.billingRequests
      .filter((r) => r.companyKey === rec.companyKey && r.status === 'pending')
      .slice(0, 5);

    return {
      companyKey: rec.companyKey,
      companyName: rec.companyName,
      plan: rec.plan,
      planLabel: spec.label,
      monthlyPriceNtd: spec.monthlyPriceNtd,
      maxParticipants: spec.maxParticipants,
      status: rec.status,
      canHostMeeting,
      canUseCloudSfu,
      cloudSfuQuotaExhausted: quotaExhausted,
      daysRemaining,
      expiresAt: rec.expiresAt,
      usageMonth: rec.usageMonth,
      sfuQuotaGb: rec.sfuQuotaGb,
      sfuUsedGb: usedRounded,
      sfuRemainingGb: remainingGb,
      sfuUsagePct: usagePct,
      totalMeetingMinutes: Math.round(rec.totalMeetingMinutes),
      totalMeetingsHosted: rec.totalMeetingsHosted,
      freeTrial30dClaimed: Boolean(rec.freeTrial30dClaimedAt),
      pendingRequests,
    };
  }

  public claimMemberFreeTrial30d(
    rawCompanyKey: unknown,
    rawCompanyName?: unknown
  ):
    | { ok: true; snapshot: PublicBoardroomSubscription }
    | { ok: false; alreadyClaimed?: boolean; error: string; snapshot?: PublicBoardroomSubscription } {
    const rec = this.getOrCreateSubscription(rawCompanyKey, rawCompanyName);
    const nowIso = new Date().toISOString();
    const cleanName = sanitizeText(rawCompanyName, 48);
    if (cleanName) {
      rec.companyName = cleanName;
    }

    if (rec.status === 'suspended') {
      return {
        ok: false,
        error: '此帳號權限目前暫停中，請聯繫總部人員協助恢復。',
        snapshot: this.toPublicSnapshot(rec),
      };
    }

    if (rec.freeTrial30dClaimedAt) {
      return {
        ok: false,
        alreadyClaimed: true,
        error: '本會員帳號已領取過「30 天免費體驗」，如需續用請直接選擇下方個人月租方案。',
        snapshot: this.toPublicSnapshot(rec),
      };
    }

    const thirtyDaysFromNowMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const currentExpMs = new Date(rec.expiresAt).getTime();
    const targetExpIso =
      Number.isFinite(currentExpMs) && currentExpMs > thirtyDaysFromNowMs
        ? rec.expiresAt
        : new Date(thirtyDaysFromNowMs).toISOString();

    if (rec.plan === 'trial_14d') {
      rec.sfuQuotaGb = Math.max(rec.sfuQuotaGb, BOARDROOM_PLAN_CATALOG.trial_14d.monthlySfuGbCap);
    }
    rec.status = 'active';
    rec.expiresAt = targetExpIso;
    rec.freeTrial30dClaimedAt = nowIso;
    rec.updatedAt = nowIso;
    this.persist();

    return {
      ok: true,
      snapshot: this.toPublicSnapshot(rec),
    };
  }

  public getPublicSnapshot(rawCompanyKey: unknown, rawCompanyName?: unknown): PublicBoardroomSubscription {
    const rec = this.getOrCreateSubscription(rawCompanyKey, rawCompanyName);
    return this.toPublicSnapshot(rec);
  }

  public checkMeetingHostEntitlement(
    rawCompanyKey: unknown,
    requestedEngine: 'auto' | 'cloudflare' | 'livekit' | 'mesh'
  ): {
    allowed: boolean;
    reason?: string;
    effectiveEnginePreference: 'auto' | 'cloudflare' | 'livekit' | 'mesh';
    maxParticipants: number;
    policyNotice?: string;
    snapshot: PublicBoardroomSubscription;
  } {
    const rec = this.getOrCreateSubscription(rawCompanyKey);
    const snap = this.toPublicSnapshot(rec);

    if (!snap.canHostMeeting) {
      return {
        allowed: false,
        reason:
          snap.status === 'suspended'
            ? '本企業高管會議室權限已遭總部暫停，請聯繫專案顧問。'
            : '會員 30 天免費體驗或月租效期已到期，請申請續約開通（NT$ 680／980 個人合購月租或企業方案）。',
        effectiveEnginePreference: 'mesh',
        maxParticipants: 4,
        snapshot: snap,
      };
    }

    rec.totalMeetingsHosted += 1;
    rec.updatedAt = new Date().toISOString();
    this.persist();

    if (!snap.canUseCloudSfu) {
      return {
        allowed: true,
        effectiveEnginePreference: 'mesh',
        maxParticipants: Math.min(HARD_MAX_BOARDROOM_PARTICIPANTS, snap.maxParticipants),
        policyNotice:
          '本月企業雲端會議流量額度已達上限，系統已自動安全切回「內建 P2P 零成本直連」不爆帳（上限 12 人，可加購 +200 GB 流量包）。',
        snapshot: this.toPublicSnapshot(rec),
      };
    }

    return {
      allowed: true,
      effectiveEnginePreference: requestedEngine,
      maxParticipants: Math.min(HARD_MAX_BOARDROOM_PARTICIPANTS, snap.maxParticipants),
      snapshot: this.toPublicSnapshot(rec),
    };
  }

  public recordMeetingCloudUsage(
    rawCompanyKey: unknown,
    durationMinutes: number,
    estimatedCloudGb: number
  ): { quotaExhausted: boolean; snapshot: PublicBoardroomSubscription } {
    const rec = this.getOrCreateSubscription(rawCompanyKey);
    this.ensureMonthlyCycle(rec);
    rec.totalMeetingMinutes += Math.max(0, durationMinutes);
    if (estimatedCloudGb > 0 && rec.sfuQuotaGb >= 0) {
      rec.sfuUsedGb = Math.round((rec.sfuUsedGb + estimatedCloudGb) * 1000) / 1000;
    }
    rec.updatedAt = new Date().toISOString();
    this.persist();
    const snap = this.toPublicSnapshot(rec);
    return { quotaExhausted: snap.cloudSfuQuotaExhausted, snapshot: snap };
  }

  public submitBillingRequest(input: {
    companyKey: unknown;
    companyName?: unknown;
    contactName?: unknown;
    targetPlan: unknown;
    paymentMethod: unknown;
    paymentRef?: unknown;
    note?: unknown;
  }):
    | { ok: true; request: BoardroomBillingRequest; snapshot: PublicBoardroomSubscription }
    | { ok: false; error: string } {
    const targetPlan =
      input.targetPlan === 'personal_bundle_680' ||
      input.targetPlan === 'personal_bundle_980' ||
      input.targetPlan === 'sme_1200' ||
      input.targetPlan === 'flagship_2900' ||
      input.targetPlan === 'private_8800' ||
      input.targetPlan === 'addon_200gb'
        ? input.targetPlan
        : null;
    if (!targetPlan) {
      return { ok: false, error: '請選擇有效的個人合購、企業月租或加購流量方案' };
    }
    const paymentMethod =
      input.paymentMethod === 'corporate_invoice' ||
      input.paymentMethod === 'line_pay' ||
      input.paymentMethod === 'cash_agent'
        ? input.paymentMethod
        : 'bank_transfer';
    const paymentRef = sanitizeText(input.paymentRef, 36);
    if (paymentMethod === 'bank_transfer' && paymentRef.length < 4) {
      return { ok: false, error: '匯款請填寫帳號後 5 碼或匯款單號以便總部對帳' };
    }

    const rec = this.getOrCreateSubscription(input.companyKey, input.companyName);
    const reqItem: BoardroomBillingRequest = {
      requestId: `BRQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      companyKey: rec.companyKey,
      companyName: sanitizeText(input.companyName, 48) || rec.companyName,
      contactName: sanitizeText(input.contactName, 32) || '企業聯絡人',
      targetPlan,
      amountNtd: getRequestAmountNtd(targetPlan),
      paymentMethod,
      paymentRef,
      note: sanitizeText(input.note, 180),
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };
    this.data.billingRequests.unshift(reqItem);
    this.data.billingRequests = this.data.billingRequests.slice(0, 200);
    this.persist();

    return { ok: true, request: reqItem, snapshot: this.toPublicSnapshot(rec) };
  }

  public reviewBillingRequestByHq(input: {
    requestId: string;
    action: 'approve' | 'reject';
    reviewedBy: string;
    reviewNote?: string;
  }):
    | { ok: true; request: BoardroomBillingRequest; snapshot: PublicBoardroomSubscription }
    | { ok: false; error: string } {
    const reqItem = this.data.billingRequests.find((r) => r.requestId === input.requestId);
    if (!reqItem) return { ok: false, error: '找不到指定的企業續約申請單' };
    if (reqItem.status !== 'pending') return { ok: false, error: '此申請單已審核完成' };

    const rec = this.getOrCreateSubscription(reqItem.companyKey, reqItem.companyName);
    const nowIso = new Date().toISOString();
    reqItem.status = input.action === 'approve' ? 'approved' : 'rejected';
    reqItem.reviewedAt = nowIso;
    reqItem.reviewedBy = sanitizeText(input.reviewedBy, 32) || '總部財務';
    reqItem.reviewNote = sanitizeText(input.reviewNote, 120);

    if (input.action === 'approve') {
      if (reqItem.targetPlan === 'addon_200gb') {
        if (rec.sfuQuotaGb >= 0) {
          rec.sfuQuotaGb += 200;
        }
      } else {
        rec.plan = reqItem.targetPlan;
        rec.status = 'active';
        rec.expiresAt = addDaysIso(rec.expiresAt, 30);
        rec.sfuQuotaGb = BOARDROOM_PLAN_CATALOG[reqItem.targetPlan].monthlySfuGbCap;
      }
      rec.updatedAt = nowIso;
    }

    this.persist();
    return { ok: true, request: reqItem, snapshot: this.toPublicSnapshot(rec) };
  }

  public adminUpdateSubscription(input: {
    companyKey: unknown;
    companyName?: unknown;
    plan?: BoardroomPlanTier;
    status?: BoardroomSubscriptionStatus;
    addDays?: number;
    addSfuGb?: number;
    resetSfuUsed?: boolean;
  }): { ok: true; snapshot: PublicBoardroomSubscription } | { ok: false; error: string } {
    const rec = this.getOrCreateSubscription(input.companyKey, input.companyName);
    const nowIso = new Date().toISOString();

    if (input.plan && BOARDROOM_PLAN_CATALOG[input.plan]) {
      rec.plan = input.plan;
      rec.sfuQuotaGb = BOARDROOM_PLAN_CATALOG[input.plan].monthlySfuGbCap;
    }
    if (input.status) {
      rec.status = input.status;
      if (input.status === 'expired') {
        rec.expiresAt = new Date(Date.now() - 3600 * 1000).toISOString();
      } else if (input.status === 'active') {
        const expMs = new Date(rec.expiresAt).getTime();
        if (!Number.isFinite(expMs) || expMs <= Date.now()) {
          rec.expiresAt = addDaysIso(nowIso, 30);
        }
      }
    }
    if (typeof input.addDays === 'number' && Number.isFinite(input.addDays) && input.addDays !== 0) {
      const clamped = Math.max(-365, Math.min(365, Math.round(input.addDays)));
      rec.expiresAt = addDaysIso(rec.expiresAt, clamped);
      if (clamped > 0 && rec.status === 'expired') {
        rec.status = 'active';
      }
    }
    if (
      typeof input.addSfuGb === 'number' &&
      Number.isFinite(input.addSfuGb) &&
      input.addSfuGb > 0 &&
      rec.sfuQuotaGb >= 0
    ) {
      rec.sfuQuotaGb += Math.min(2000, Math.round(input.addSfuGb));
    }
    if (input.resetSfuUsed) {
      rec.sfuUsedGb = 0;
    }
    rec.updatedAt = nowIso;
    this.persist();
    return { ok: true, snapshot: this.toPublicSnapshot(rec) };
  }

  public saveMinutesArchive(
    archive: Omit<BoardroomMinutesArchive, 'archiveId' | 'createdAt'>
  ): BoardroomMinutesArchive {
    const entry: BoardroomMinutesArchive = {
      ...archive,
      archiveId: `MIN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    this.data.archives.unshift(entry);
    this.data.archives = this.data.archives.slice(0, 120);
    this.persist();
    return entry;
  }

  public markArchiveActionDispatched(
    archiveId: string,
    actionId: string,
    todoId: string
  ): BoardroomMinutesArchive | null {
    const found = this.data.archives.find((a) => a.archiveId === archiveId);
    if (!found) return null;
    const item = found.actionItems.find((i) => i.id === actionId);
    if (item) {
      item.dispatchedToErp = true;
      item.dispatchedTodoId = todoId;
      this.persist();
    }
    return found;
  }

  public listArchives(companyKey?: string, isHq = false): BoardroomMinutesArchive[] {
    if (isHq || !companyKey) {
      return this.data.archives.slice(0, 40);
    }
    const clean = normalizeCompanyKey(companyKey);
    return this.data.archives.filter((a) => a.companyKey === clean).slice(0, 30);
  }

  public listAdminOverview() {
    const subs = Object.values(this.data.subscriptions)
      .map((rec) => this.toPublicSnapshot(rec))
      .sort((a, b) => b.totalMeetingMinutes - a.totalMeetingMinutes);
    const pendingRequests = this.data.billingRequests.filter((r) => r.status === 'pending');
    const estimatedMrrNtd = subs
      .filter((s) => s.canHostMeeting)
      .reduce((sum, s) => sum + s.monthlyPriceNtd, 0);

    return {
      totals: {
        totalCompanies: subs.length,
        activePaidCompanies: subs.filter((s) => s.canHostMeeting && s.monthlyPriceNtd > 0).length,
        pendingRequests: pendingRequests.length,
        estimatedMrrNtd,
        totalArchives: this.data.archives.length,
      },
      subscriptions: subs,
      pendingRequests,
      recentRequests: this.data.billingRequests.slice(0, 30),
    };
  }
}

export const executiveBoardroomStore = new ExecutiveBoardroomStore();
