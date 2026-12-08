/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { LiveSfuEngine, LiveSfuEnginePreference } from './liveSfuProviders.ts';
import { resolveEffectiveSfuEngine } from './liveSfuProviders.ts';

export type LightBoxPlanTier = 'trial_30d' | 'standard_200' | 'pro_500';
export type LightBoxSubStatus = 'active' | 'expired' | 'suspended';
export type RenewalTargetPlan = 'standard_200' | 'pro_500' | 'addon_100gb';

export interface LightBoxSubscriptionRecord {
  accountKey: string;
  displayName: string;
  plan: LightBoxPlanTier;
  status: LightBoxSubStatus;
  trialStartedAt: string;
  expiresAt: string;
  usageMonth: string; // YYYY-MM
  sfuQuotaGb: number; // 0 for trial/standard_200, 100 + addon for pro_500
  sfuAddonGb: number;
  sfuUsedGb: number;
  totalBroadcastMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface LightBoxRenewalRequest {
  requestId: string;
  accountKey: string;
  displayName: string;
  targetPlan: RenewalTargetPlan;
  amountNtd: number;
  paymentMethod: 'bank_transfer' | 'line_pay' | 'cash_agent';
  paymentLast5: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
}

export interface PublicSubscriptionSnapshot {
  accountKey: string;
  displayName: string;
  plan: LightBoxPlanTier;
  planLabel: string;
  monthlyPriceNtd: number;
  status: LightBoxSubStatus;
  canBroadcast: boolean;
  canUseCloudSfu: boolean;
  cloudSfuQuotaExhausted: boolean;
  daysRemaining: number;
  trialStartedAt: string;
  expiresAt: string;
  usageMonth: string;
  sfuQuotaGb: number;
  sfuUsedGb: number;
  sfuRemainingGb: number;
  sfuUsagePct: number;
  totalBroadcastMinutes: number;
  pendingRequests: LightBoxRenewalRequest[];
  planCatalog: Array<{
    id: RenewalTargetPlan;
    label: string;
    priceNtd: number;
    billingCycle: string;
    sfuQuotaGb: number;
    enginesLabel: string;
    summary: string;
  }>;
}

export interface HostEntitlementDecision {
  allowed: boolean;
  reason?: string;
  resolvedEngine: LiveSfuEngine;
  downgradedToMeshReason?: string;
  accountKey: string;
  plan: LightBoxPlanTier;
}

interface PersistedSubscriptionsState {
  records: Record<string, LightBoxSubscriptionRecord>;
  renewalRequests: LightBoxRenewalRequest[];
}

export const PLAN_PRICE_MAP: Record<RenewalTargetPlan, number> = {
  standard_200: 200,
  pro_500: 500,
  addon_100gb: 250,
};

const TRIAL_DAYS = 30;
const PAID_PERIOD_DAYS = 30;
const PRO_BASE_SFU_QUOTA_GB = 100;
const ADDON_SFU_QUOTA_GB = 100;

const DATA_DIR = path.resolve(process.cwd(), '.erp-server-data');
const DATA_FILE = path.join(DATA_DIR, 'live-subscriptions.json');

function getCurrentUsageMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function sanitizeAccountKey(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
  return cleaned || 'MEMBER-DEMO-01';
}

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function getPlanMeta(plan: LightBoxPlanTier): { label: string; priceNtd: number } {
  if (plan === 'pro_500') return { label: '三引擎專業版（Cloudflare＋LiveKit＋P2P）', priceNtd: 500 };
  if (plan === 'standard_200') return { label: '標準獨立版（P2P 1080p 直連）', priceNtd: 200 };
  return { label: '30 天免費體驗版（P2P 直連）', priceNtd: 0 };
}

class LiveSubscriptionStore {
  private records: Record<string, LightBoxSubscriptionRecord> = {};
  private renewalRequests: LightBoxRenewalRequest[] = [];

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedSubscriptionsState>;
      if (parsed.records && typeof parsed.records === 'object') {
        this.records = parsed.records;
      }
      if (Array.isArray(parsed.renewalRequests)) {
        this.renewalRequests = parsed.renewalRequests.slice(-500);
      }
    } catch {
      // start fresh if corrupted
    }
  }

  private saveToDisk(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const payload: PersistedSubscriptionsState = {
        records: this.records,
        renewalRequests: this.renewalRequests.slice(-500),
      };
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch {
      // non-fatal
    }
  }

  private normalizeMonthlyQuotaAndExpiry(rec: LightBoxSubscriptionRecord): boolean {
    let dirty = false;
    const curMonth = getCurrentUsageMonth();
    if (rec.usageMonth !== curMonth) {
      rec.usageMonth = curMonth;
      rec.sfuUsedGb = 0;
      rec.sfuAddonGb = 0;
      rec.sfuQuotaGb = rec.plan === 'pro_500' ? PRO_BASE_SFU_QUOTA_GB : 0;
      dirty = true;
    }

    if (rec.status !== 'suspended') {
      const nowMs = Date.now();
      const expMs = Date.parse(rec.expiresAt);
      const nextStatus: LightBoxSubStatus =
        Number.isFinite(expMs) && expMs > nowMs ? 'active' : 'expired';
      if (rec.status !== nextStatus) {
        rec.status = nextStatus;
        dirty = true;
      }
    }
    return dirty;
  }

  /**
   * Returns existing subscription or provisions a one-time 30-day free trial automatically.
   */
  getOrCreateSubscription(rawAccountKey: unknown, rawDisplayName?: unknown): LightBoxSubscriptionRecord {
    const accountKey = sanitizeAccountKey(rawAccountKey);
    const existing = this.records[accountKey];
    if (existing) {
      const dirty = this.normalizeMonthlyQuotaAndExpiry(existing);
      const cleanName = sanitizeText(rawDisplayName, 32);
      if (cleanName && cleanName !== existing.displayName && existing.displayName === '光匣會員') {
        existing.displayName = cleanName;
        existing.updatedAt = new Date().toISOString();
        this.saveToDisk();
      } else if (dirty) {
        existing.updatedAt = new Date().toISOString();
        this.saveToDisk();
      }
      return existing;
    }

    const now = new Date();
    const expires = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
    const created: LightBoxSubscriptionRecord = {
      accountKey,
      displayName: sanitizeText(rawDisplayName, 32) || '光匣會員',
      plan: 'trial_30d',
      status: 'active',
      trialStartedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      usageMonth: getCurrentUsageMonth(),
      sfuQuotaGb: 0,
      sfuAddonGb: 0,
      sfuUsedGb: 0,
      totalBroadcastMinutes: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    this.records[accountKey] = created;
    this.saveToDisk();
    return created;
  }

  toPublicSnapshot(rec: LightBoxSubscriptionRecord): PublicSubscriptionSnapshot {
    this.normalizeMonthlyQuotaAndExpiry(rec);
    const meta = getPlanMeta(rec.plan);
    const msLeft = Math.max(0, Date.parse(rec.expiresAt) - Date.now());
    const daysRemaining = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
    const canBroadcast = rec.status === 'active' && msLeft > 0;
    const totalQuota = rec.plan === 'pro_500' ? Math.max(0, rec.sfuQuotaGb) : 0;
    const usedGb = Math.round(rec.sfuUsedGb * 100) / 100;
    const remainingGb = Math.max(0, Math.round((totalQuota - usedGb) * 100) / 100);
    const cloudSfuQuotaExhausted = rec.plan === 'pro_500' && totalQuota > 0 && remainingGb <= 0;
    const canUseCloudSfu = canBroadcast && rec.plan === 'pro_500' && !cloudSfuQuotaExhausted;
    const sfuUsagePct =
      totalQuota > 0 ? Math.min(100, Math.round((usedGb / totalQuota) * 100)) : 0;

    const pendingRequests = this.renewalRequests.filter(
      (r) => r.accountKey === rec.accountKey && r.status === 'pending'
    );

    return {
      accountKey: rec.accountKey,
      displayName: rec.displayName,
      plan: rec.plan,
      planLabel: meta.label,
      monthlyPriceNtd: meta.priceNtd,
      status: rec.status,
      canBroadcast,
      canUseCloudSfu,
      cloudSfuQuotaExhausted,
      daysRemaining,
      trialStartedAt: rec.trialStartedAt,
      expiresAt: rec.expiresAt,
      usageMonth: rec.usageMonth,
      sfuQuotaGb: totalQuota,
      sfuUsedGb: usedGb,
      sfuRemainingGb: remainingGb,
      sfuUsagePct,
      totalBroadcastMinutes: Math.round(rec.totalBroadcastMinutes),
      pendingRequests,
      planCatalog: [
        {
          id: 'standard_200',
          label: '標準獨立版（月租 NT$ 200）',
          priceNtd: 200,
          billingCycle: '每月 30 天',
          sfuQuotaGb: 0,
          enginesLabel: '內建 P2P 極速直連（1080p 雙向視訊）',
          summary: '免簽約自主開播，適合 2–4 人面對面視訊、長輩關懷、看寶寶與一對一採買。',
        },
        {
          id: 'pro_500',
          label: '三引擎專業版（月租 NT$ 500）',
          priceNtd: 500,
          billingCycle: '每月 30 天',
          sfuQuotaGb: PRO_BASE_SFU_QUOTA_GB,
          enginesLabel: 'Cloudflare Realtime ＋ LiveKit Cloud ＋ P2P 三引擎',
          summary: '解鎖 10–100 人穩定不卡頓雲端 SFU，每月附 100 GB 雲端高速額度，超額自動回落 P2P 不爆帳。',
        },
        {
          id: 'addon_100gb',
          label: '雲端高速流量加購包（+100 GB）',
          priceNtd: 250,
          billingCycle: '當月有效',
          sfuQuotaGb: ADDON_SFU_QUOTA_GB,
          enginesLabel: '僅適用三引擎專業版會員',
          summary: '本月 100 GB 額度用罄時即時加購，立即恢復 Cloudflare / LiveKit 百人高速推流。',
        },
      ],
    };
  }

  getPublicSnapshot(rawAccountKey: unknown, rawDisplayName?: unknown): PublicSubscriptionSnapshot {
    const rec = this.getOrCreateSubscription(rawAccountKey, rawDisplayName);
    return this.toPublicSnapshot(rec);
  }

  /**
   * Server-authoritative gate called by liveRoomHub.ts during room:create for independent rooms.
   */
  checkHostEntitlement(
    rawAccountKey: unknown,
    requestedEngine: unknown,
    rawDisplayName?: unknown
  ): HostEntitlementDecision {
    const rec = this.getOrCreateSubscription(rawAccountKey, rawDisplayName);
    const snap = this.toPublicSnapshot(rec);
    const reqPref = (
      requestedEngine === 'cloudflare' ||
      requestedEngine === 'livekit' ||
      requestedEngine === 'mesh' ||
      requestedEngine === 'auto'
        ? requestedEngine
        : 'auto'
    ) as LiveSfuEnginePreference;

    if (rec.status === 'suspended') {
      return {
        allowed: false,
        reason: '您的光匣直播帳號目前已暫停開播權限，請聯繫客服或總部處理。',
        resolvedEngine: 'mesh',
        accountKey: rec.accountKey,
        plan: rec.plan,
      };
    }

    if (!snap.canBroadcast) {
      return {
        allowed: false,
        reason: '您的 30 天免費試用／月租已到期，請續約 NT$ 200 標準版或升級 NT$ 500 三引擎專業版後即可開播。',
        resolvedEngine: 'mesh',
        accountKey: rec.accountKey,
        plan: rec.plan,
      };
    }

    // Trial & NT$ 200 Standard plan are strictly locked to zero-cost P2P direct mesh
    if (rec.plan !== 'pro_500') {
      const wantedCloud = reqPref === 'cloudflare' || reqPref === 'livekit';
      return {
        allowed: true,
        resolvedEngine: 'mesh',
        downgradedToMeshReason: wantedCloud
          ? '您目前為 30 天體驗／NT$ 200 標準版，已自動使用「內建 P2P 極速直連」；升級 NT$ 500 專業版即可解鎖 Cloudflare／LiveKit 百人引擎。'
          : undefined,
        accountKey: rec.accountKey,
        plan: rec.plan,
      };
    }

    // NT$ 500 Pro plan: enforce 100 GB monthly cloud SFU safety cap (auto fallback to P2P if exhausted)
    if (snap.cloudSfuQuotaExhausted) {
      return {
        allowed: true,
        resolvedEngine: 'mesh',
        downgradedToMeshReason:
          '本月 100 GB 雲端高速流量額度已用畢，已為您自動切換回「內建 P2P 直連」不斷播（可隨時加購 +100 GB 流量包）。',
        accountKey: rec.accountKey,
        plan: rec.plan,
      };
    }

    const effective = resolveEffectiveSfuEngine(reqPref);
    return {
      allowed: true,
      resolvedEngine: effective,
      accountKey: rec.accountKey,
      plan: rec.plan,
    };
  }

  /**
   * Records metered broadcast usage (called periodically by liveRoomHub for active cloud SFU rooms).
   * Returns true if the account has now exhausted its monthly cloud SFU quota.
   */
  recordCloudSfuUsage(
    rawAccountKey: unknown,
    deltaMinutes: number,
    estimatedEgressGb: number
  ): { quotaExhausted: boolean; usedGb: number; quotaGb: number } {
    const accountKey = sanitizeAccountKey(rawAccountKey);
    const rec = this.records[accountKey];
    if (!rec) return { quotaExhausted: false, usedGb: 0, quotaGb: 0 };
    this.normalizeMonthlyQuotaAndExpiry(rec);

    rec.totalBroadcastMinutes += Math.max(0, deltaMinutes);
    if (rec.plan === 'pro_500' && estimatedEgressGb > 0) {
      rec.sfuUsedGb = Math.round((rec.sfuUsedGb + estimatedEgressGb) * 1000) / 1000;
    }
    rec.updatedAt = new Date().toISOString();
    this.saveToDisk();

    const quotaExhausted = rec.plan === 'pro_500' && rec.sfuQuotaGb > 0 && rec.sfuUsedGb >= rec.sfuQuotaGb;
    return {
      quotaExhausted,
      usedGb: Math.round(rec.sfuUsedGb * 100) / 100,
      quotaGb: rec.sfuQuotaGb,
    };
  }

  submitRenewalRequest(input: {
    accountKey: unknown;
    displayName?: unknown;
    targetPlan: unknown;
    paymentMethod?: unknown;
    paymentLast5?: unknown;
    note?: unknown;
  }): { ok: true; request: LightBoxRenewalRequest; snapshot: PublicSubscriptionSnapshot } | { ok: false; error: string } {
    const rec = this.getOrCreateSubscription(input.accountKey, input.displayName);
    const targetPlan =
      input.targetPlan === 'standard_200' ||
      input.targetPlan === 'pro_500' ||
      input.targetPlan === 'addon_100gb'
        ? input.targetPlan
        : null;
    if (!targetPlan) {
      return { ok: false, error: '無效的訂閱方案代碼' };
    }
    if (targetPlan === 'addon_100gb' && rec.plan !== 'pro_500') {
      return { ok: false, error: '流量加購包僅適用於「NT$ 500 三引擎專業版」會員' };
    }

    const paymentMethod =
      input.paymentMethod === 'line_pay' || input.paymentMethod === 'cash_agent'
        ? input.paymentMethod
        : 'bank_transfer';
    const paymentLast5 = sanitizeText(input.paymentLast5, 16);
    if (paymentMethod === 'bank_transfer' && paymentLast5.length < 4) {
      return { ok: false, error: '請填寫轉帳帳號後五碼或交易編號，方便總部快速對帳開通' };
    }

    const reqItem: LightBoxRenewalRequest = {
      requestId: `SUB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      accountKey: rec.accountKey,
      displayName: sanitizeText(input.displayName, 32) || rec.displayName,
      targetPlan,
      amountNtd: PLAN_PRICE_MAP[targetPlan],
      paymentMethod,
      paymentLast5: paymentLast5 || '待收款確認',
      note: sanitizeText(input.note, 140),
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };
    this.renewalRequests.unshift(reqItem);
    if (this.renewalRequests.length > 500) {
      this.renewalRequests = this.renewalRequests.slice(0, 500);
    }
    this.saveToDisk();

    return {
      ok: true,
      request: reqItem,
      snapshot: this.toPublicSnapshot(rec),
    };
  }

  /**
   * HQ Admin: Approve or reject a member's renewal / upgrade / 100GB addon request.
   */
  reviewRenewalRequestByHq(input: {
    requestId: string;
    action: 'approve' | 'reject';
    reviewedBy: string;
    reviewNote?: string;
  }): { ok: true; request: LightBoxRenewalRequest; snapshot: PublicSubscriptionSnapshot } | { ok: false; error: string } {
    const reqItem = this.renewalRequests.find((r) => r.requestId === input.requestId);
    if (!reqItem) {
      return { ok: false, error: '找不到指定的續約／升級申請單' };
    }
    if (reqItem.status !== 'pending') {
      return { ok: false, error: '此申請單已完成審核，無法重複操作' };
    }

    const rec = this.getOrCreateSubscription(reqItem.accountKey, reqItem.displayName);
    const now = new Date();
    reqItem.reviewedAt = now.toISOString();
    reqItem.reviewedBy = sanitizeText(input.reviewedBy, 40) || '總部財務';
    reqItem.reviewNote = sanitizeText(input.reviewNote, 140);

    if (input.action === 'reject') {
      reqItem.status = 'rejected';
      this.saveToDisk();
      return { ok: true, request: reqItem, snapshot: this.toPublicSnapshot(rec) };
    }

    reqItem.status = 'approved';
    this.normalizeMonthlyQuotaAndExpiry(rec);

    if (reqItem.targetPlan === 'addon_100gb') {
      rec.sfuAddonGb += ADDON_SFU_QUOTA_GB;
      rec.sfuQuotaGb += ADDON_SFU_QUOTA_GB;
    } else {
      const baseMs = Math.max(Date.now(), Date.parse(rec.expiresAt) || Date.now());
      rec.expiresAt = new Date(baseMs + PAID_PERIOD_DAYS * 24 * 60 * 60 * 1000).toISOString();
      rec.plan = reqItem.targetPlan;
      rec.status = 'active';
      if (reqItem.targetPlan === 'pro_500') {
        rec.sfuQuotaGb = Math.max(PRO_BASE_SFU_QUOTA_GB + rec.sfuAddonGb, rec.sfuQuotaGb);
      } else {
        rec.sfuQuotaGb = 0;
      }
    }
    rec.updatedAt = now.toISOString();
    this.saveToDisk();

    return { ok: true, request: reqItem, snapshot: this.toPublicSnapshot(rec) };
  }

  /**
   * HQ Admin: Direct manual grant / extend / suspend / simulate expiry for testing & operations.
   */
  adminUpdateSubscription(input: {
    accountKey: unknown;
    displayName?: unknown;
    plan?: LightBoxPlanTier;
    status?: LightBoxSubStatus;
    addDays?: number;
    addSfuGb?: number;
    resetSfuUsed?: boolean;
  }): { ok: true; snapshot: PublicSubscriptionSnapshot } | { ok: false; error: string } {
    const rec = this.getOrCreateSubscription(input.accountKey, input.displayName);
    this.normalizeMonthlyQuotaAndExpiry(rec);

    if (input.plan === 'trial_30d' || input.plan === 'standard_200' || input.plan === 'pro_500') {
      rec.plan = input.plan;
      rec.sfuQuotaGb =
        input.plan === 'pro_500' ? Math.max(PRO_BASE_SFU_QUOTA_GB, rec.sfuQuotaGb) : 0;
    }

    if (typeof input.addDays === 'number' && Number.isFinite(input.addDays) && input.addDays !== 0) {
      const clampedDays = Math.max(-365, Math.min(365, Math.round(input.addDays)));
      const baseMs =
        clampedDays > 0
          ? Math.max(Date.now(), Date.parse(rec.expiresAt) || Date.now())
          : Date.now();
      rec.expiresAt = new Date(baseMs + clampedDays * 24 * 60 * 60 * 1000).toISOString();
    }

    if (typeof input.addSfuGb === 'number' && Number.isFinite(input.addSfuGb) && input.addSfuGb > 0) {
      const addGb = Math.min(1000, Math.round(input.addSfuGb));
      rec.sfuAddonGb += addGb;
      rec.sfuQuotaGb += addGb;
    }

    if (input.resetSfuUsed) {
      rec.sfuUsedGb = 0;
    }

    if (input.status === 'active' || input.status === 'expired' || input.status === 'suspended') {
      rec.status = input.status;
      if (input.status === 'expired') {
        rec.expiresAt = new Date(Date.now() - 60_000).toISOString();
      } else if (input.status === 'active' && Date.parse(rec.expiresAt) <= Date.now()) {
        rec.expiresAt = new Date(Date.now() + PAID_PERIOD_DAYS * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    rec.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return { ok: true, snapshot: this.toPublicSnapshot(rec) };
  }

  listAdminOverview(): {
    subscriptions: PublicSubscriptionSnapshot[];
    renewalRequests: LightBoxRenewalRequest[];
    totals: {
      totalAccounts: number;
      activeTrialCount: number;
      activeStandard200Count: number;
      activePro500Count: number;
      pendingRenewalCount: number;
      estimatedMonthlyMrrNtd: number;
      totalMonthSfuUsedGb: number;
    };
  } {
    const snapshots = Object.values(this.records)
      .map((rec) => this.toPublicSnapshot(rec))
      .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt));

    let activeTrialCount = 0;
    let activeStandard200Count = 0;
    let activePro500Count = 0;
    let totalMonthSfuUsedGb = 0;

    snapshots.forEach((s) => {
      totalMonthSfuUsedGb += s.sfuUsedGb;
      if (s.canBroadcast) {
        if (s.plan === 'trial_30d') activeTrialCount += 1;
        else if (s.plan === 'standard_200') activeStandard200Count += 1;
        else if (s.plan === 'pro_500') activePro500Count += 1;
      }
    });

    const pendingRenewalCount = this.renewalRequests.filter((r) => r.status === 'pending').length;
    const estimatedMonthlyMrrNtd = activeStandard200Count * 200 + activePro500Count * 500;

    return {
      subscriptions: snapshots,
      renewalRequests: this.renewalRequests.slice(0, 120),
      totals: {
        totalAccounts: snapshots.length,
        activeTrialCount,
        activeStandard200Count,
        activePro500Count,
        pendingRenewalCount,
        estimatedMonthlyMrrNtd,
        totalMonthSfuUsedGb: Math.round(totalMonthSfuUsedGb * 100) / 100,
      },
    };
  }
}

export const liveSubscriptionStore = new LiveSubscriptionStore();
