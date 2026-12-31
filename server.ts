/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {
  attachLiveRoomWebSocketServer,
  forceEndLiveRoomByHq,
  getLiveRoomParticipantAuth,
  getPublicLiveRoomSummary,
  listActiveLiveRooms,
  sendHqWarningToLiveRoom,
} from './server/services/liveRoomHub.ts';
import {
  createLiveKitAccessToken,
  getSfuProvidersStatus,
  proxyCloudflareAddTracks,
  proxyCloudflareCreateSession,
  proxyCloudflareRenegotiate,
} from './server/services/liveSfuProviders.ts';
import { liveSubscriptionStore } from './server/services/liveSubscriptionStore.ts';
import {
  liveMallStore,
  MALL_TRAINING_PUBLIC_QUESTIONS,
} from './server/services/liveMallStore.ts';
import { liveTutorialStore } from './server/services/liveTutorialStore.ts';
import {
  attachExecutiveBoardroomWebSocketServer,
  getBoardroomParticipantAuth,
  getPublicBoardroomSummary,
  listActiveBoardrooms,
} from './server/services/executiveBoardroomHub.ts';
import {
  BOARDROOM_PLAN_CATALOG,
  executiveBoardroomStore,
} from './server/services/executiveBoardroomStore.ts';
import { generateExecutiveMeetingMinutes } from './server/services/executiveAiMinutesService.ts';
import {
  generateAiResearchDocument,
  generateAiResearchFollowup,
  generateCivicOfficeDraft,
  generateStageHostSpeechScript,
} from './server/services/aiResearchDocsService.ts';
import {
  bindCustomSpreadsheetToCivicVault,
  getCivicCloudVault,
  listCivicCloudVaults,
  normalizeRoleId,
  provisionCivicCloudVault,
  syncCivicCloudVault,
} from './server/services/civicCloudVaultService.ts';
import {
  addAdoptionRecord,
  addBuskerRequest,
  addSportsCheer,
  addSportsSponsor,
  getThemedPavilionsState,
  updateBuskerRequestStatus,
  updateBuskerStage,
  updateSportsMatch,
} from './server/services/themedLivePavilionsService.ts';
import {
  activateGreetingTrial,
  addGreetingContact,
  deleteGreetingCard,
  deleteGreetingContact,
  getGreetingCardStudioState,
  recordGreetingSendLog,
  saveGreetingCard,
  subscribeGreetingMonthlyPlan,
} from './server/services/greetingCardStudioService.ts';
import {
  composeCustomBlessingArticles,
  isAllowedCommonsImageUrl,
  searchFreeCommonsPhotos,
} from './server/services/freeGreetingSearchService.ts';
import {
  activateFamilyErpTrial,
  addFamilyAccountMaster,
  addFamilyCategoryMasterRecord,
  addFamilyInventoryTxn,
  addFamilyItemMaster,
  addFamilyLedgerEntry,
  addFamilyMemberMaster,
  deleteFamilyCategoryMasterRecord,
  deleteFamilyInventoryTxn,
  deleteFamilyLedgerEntry,
  deleteFamilyMaster,
  getFamilyErpState,
  subscribeFamilyErpMonthly,
  updateFamilyCategoryMasterPhoto,
} from './server/services/familyLedgerErpService.ts';
import { serverErpEngine } from './server/services/erpCoreEngine.ts';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  GOOGLE_SHEETS_SCHEMA_DOCS,
} from './server/services/gasCodeGenerator.ts';
import {
  clearSessionCookie,
  getRequestSession,
  setSessionCookie,
  signSessionToken,
  verifyRolePasscode,
  signQrLoginToken,
  verifyQrLoginToken,
} from './server/authSecurity.ts';
import {
  fetchGasHydrationState,
  forwardErpEventToGas,
  getGasBridgeState,
  pingGasBridge,
  provisionMemberCloudWorkspaceViaGas,
  sendHqDbMutationToGas,
  setGasHydrationStatus,
  updateGasBridgeConfig,
  type GasHydrationStatus,
} from './server/services/gasBridgeForwarder.ts';
import {
  buildCodeOnlySourceZip,
  buildGitHubWebPart3HalfZip,
  buildGitHubWebPartZip,
  buildProjectSourceZip,
  buildStandaloneBreakfastPosZip,
  getProjectZipSummary,
} from './server/services/projectZipExporter.ts';
import {
  loadBreakfastMasterTemplate,
  saveBreakfastMasterTemplate,
} from './server/services/breakfastMasterTemplateStore.ts';
import type { AuthSession, UserRole } from './src/types/erp.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory login rate limiter (brute-force protection)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
// Dedicated public registration rate limiter (spam protection: max 10 / 10 mins per IP)
const publicRegisterAttempts = new Map<string, { count: number; resetAt: number }>();
// SFU signaling rate limiter (max 150 requests / 60s per IP)
const sfuApiAttempts = new Map<string, { count: number; resetAt: number }>();

function checkSfuApiRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = sfuApiAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    sfuApiAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 150) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkPublicRegisterRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = publicRegisterAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    publicRegisterAttempts.set(ip, { count: 1, resetAt: now + 600_000 });
    return true;
  }
  if (entry.count >= 10) {
    return false;
  }
  entry.count += 1;
  return true;
}

function sanitizePublicText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const ALLOWED_WORKSPACE_PACKS = new Set([
  'CONTACT',
  'EVENT',
  'BOOKING',
  'TODO',
  'ATOMY',
  'ELDER',
  'PRODUCT',
  'FRUIT',
  'GROCERY',
  'NAIL',
  'ASSOC',
  'TCM',
]);

const ALLOWED_PROFESSION_KEYS = new Set([
  'TCM_THERAPIST',
  'BREAKFAST_OWNER',
  'NAIL_BEAUTY',
  'FRUIT_SHOP',
  'ECOMMERCE_SELLER',
  'ATOMY_LEADER',
  'ASSOC_OFFICER',
  'ELDER_CARE',
]);

const ALLOWED_SUB_STATUS = new Set([
  'NOT_ORDERED',
  'TRIAL_ACTIVE',
  'ACTIVE_RENEWED',
  'EXPIRED_FROZEN',
]);

function sanitizeWorkspaceSubscriptions(raw: unknown): Record<string, Record<string, any>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, Record<string, any>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const modKey = k.trim().toUpperCase();
    if (!ALLOWED_WORKSPACE_PACKS.has(modKey)) continue;
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const obj = v as Record<string, unknown>;
    const statusRaw = typeof obj.status === 'string' ? obj.status.trim().toUpperCase() : 'NOT_ORDERED';
    const status = ALLOWED_SUB_STATUS.has(statusRaw) ? statusRaw : 'NOT_ORDERED';
    const cleanSub: Record<string, any> = {
      moduleKey: modKey,
      licenseCode: sanitizePublicText(obj.licenseCode, 60) || `SW-${modKey}`,
      status,
      monthlyRentNtd: Math.max(0, Math.min(100000, Number(obj.monthlyRentNtd ?? 100) || 100)),
      totalRenewalsCount: Math.max(0, Math.min(9999, Number(obj.totalRenewalsCount ?? 0) || 0)),
    };
    if (typeof obj.activatedAt === 'string' && obj.activatedAt.trim()) {
      cleanSub.activatedAt = sanitizePublicText(obj.activatedAt, 40);
    }
    if (typeof obj.expiresAt === 'string' && obj.expiresAt.trim()) {
      cleanSub.expiresAt = sanitizePublicText(obj.expiresAt, 40);
    }
    if (typeof obj.lastSettlementTxnId === 'string' && obj.lastSettlementTxnId.trim()) {
      cleanSub.lastSettlementTxnId = sanitizePublicText(obj.lastSettlementTxnId, 60);
    }
    if (typeof obj.binaryNodeId === 'string' && obj.binaryNodeId.trim()) {
      cleanSub.binaryNodeId = sanitizePublicText(obj.binaryNodeId, 32).toUpperCase();
    }
    if (typeof obj.binaryParentId === 'string' && obj.binaryParentId.trim()) {
      cleanSub.binaryParentId = sanitizePublicText(obj.binaryParentId, 32).toUpperCase();
    }
    if (obj.binaryPosition === 'L' || obj.binaryPosition === 'R' || obj.binaryPosition === 'ROOT') {
      cleanSub.binaryPosition = obj.binaryPosition;
    }
    if (typeof obj.binaryDepth === 'number' && Number.isFinite(obj.binaryDepth)) {
      cleanSub.binaryDepth = Math.max(0, Math.min(100, Math.floor(obj.binaryDepth)));
    }
    if (Array.isArray(obj.extraBinaryNodeIds)) {
      const extras = obj.extraBinaryNodeIds
        .slice(0, 20)
        .map((id) => sanitizePublicText(id, 32).toUpperCase())
        .filter(Boolean);
      if (extras.length > 0) cleanSub.extraBinaryNodeIds = extras;
    }
    out[modKey] = cleanSub;
  }
  return out;
}

function sanitizeWorkspaceCustomModules(raw: unknown): Array<Record<string, any>> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Array<Record<string, any>> = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const baseKey = sanitizePublicText(obj.baseKey, 32).toUpperCase();
    if (!/^[A-Z0-9_]{3,32}$/.test(baseKey) || seen.has(baseKey)) continue;
    const title = sanitizePublicText(obj.title, 40);
    if (!title) continue;
    seen.add(baseKey);
    const cats = Array.isArray(obj.cats)
      ? obj.cats
          .slice(0, 15)
          .map((c) => sanitizePublicText(c, 24))
          .filter(Boolean)
      : ['進行中', '待追蹤', '已完成'];
    const iconColor = sanitizePublicText(obj.iconColor, 32);
    const safeColor = /^text-[a-z]+-\d{3}$/.test(iconColor) ? iconColor : 'text-indigo-600';
    out.push({
      baseKey,
      title,
      cats: cats.length > 0 ? cats : ['進行中', '待追蹤', '已完成'],
      nameFieldLabel: sanitizePublicText(obj.nameFieldLabel, 24) || '項目名稱',
      iconColor: safeColor,
      createdAt: sanitizePublicText(obj.createdAt, 40) || new Date().toISOString(),
    });
  }
  return out;
}

function sanitizeWorkspaceOrderReceipts(raw: unknown): Array<Record<string, any>> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Array<Record<string, any>> = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 35)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const orderId = sanitizePublicText(obj.orderId, 40);
    if (!orderId || seen.has(orderId)) continue;
    seen.add(orderId);
    const items = Array.isArray(obj.items)
      ? obj.items.slice(0, 15).map((it: any) => ({
          moduleKey: sanitizePublicText(it?.moduleKey, 24).toUpperCase(),
          title: sanitizePublicText(it?.title, 48),
          codeLabel: sanitizePublicText(it?.codeLabel, 48),
          action:
            it?.action === 'PAID_RENEWAL' || it?.action === 'NEW_BINARY_SEAT'
              ? it.action
              : 'TRIAL_ACTIVATE',
          amountNtd: Math.max(0, Math.min(1000000, Number(it?.amountNtd || 0) || 0)),
          newExpiresAt: sanitizePublicText(it?.newExpiresAt, 40),
          settlementTxnId: sanitizePublicText(it?.settlementTxnId, 48) || undefined,
          binaryNodeId: sanitizePublicText(it?.binaryNodeId, 32).toUpperCase() || undefined,
          binaryParentId: sanitizePublicText(it?.binaryParentId, 32).toUpperCase() || undefined,
          binaryPosition:
            it?.binaryPosition === 'L' || it?.binaryPosition === 'R' || it?.binaryPosition === 'ROOT'
              ? it.binaryPosition
              : undefined,
          binaryDepth:
            typeof it?.binaryDepth === 'number' && Number.isFinite(it.binaryDepth)
              ? Math.max(0, Math.min(100, Math.floor(it.binaryDepth)))
              : undefined,
          isNewBinaryNode: Boolean(it?.isNewBinaryNode),
        }))
      : [];
    out.push({
      orderId,
      memberMid: sanitizePublicText(obj.memberMid, 24).toUpperCase(),
      items,
      totalAmountNtd: Math.max(0, Math.min(10000000, Number(obj.totalAmountNtd || 0) || 0)),
      settlementBreakdowns: [],
      createdAt: sanitizePublicText(obj.createdAt, 40) || new Date().toISOString(),
    });
  }
  return out;
}

function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 300_000) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  if (trimmed.length <= 2048) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
    } catch {
      return '';
    }
  }
  return '';
}

function sanitizeWorkspaceRecord(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string> = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > 40) return null;
  for (const [k, v] of entries) {
    if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const key = k.slice(0, 64);
    if (key === '照片連結' || key === 'photoUrl') {
      out[key] = sanitizePhotoUrl(v);
      continue;
    }
    if (typeof v === 'string') {
      out[key] = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 4000);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      out[key] = String(v);
    }
  }
  return out;
}

function canAccessMemberWorkspace(session: AuthSession, targetMid: string): boolean {
  const normTarget = targetMid.trim().toUpperCase();
  if (!normTarget) return false;
  if (session.role === 'HQ_STAFF') return true;
  if (session.role === 'MEMBER') {
    return session.userId.trim().toUpperCase() === normTarget;
  }
  return false;
}

let activeHydrationPromise: Promise<GasHydrationStatus> | null = null;
let lastHydrationSuccessAt = 0;
let lastHydrationAttemptAt = 0;

async function hydrateEngineFromGas(trigger: 'startup' | 'manual'): Promise<GasHydrationStatus> {
  lastHydrationAttemptAt = Date.now();
  const fetched = await fetchGasHydrationState();
  const nowIso = new Date().toISOString();
  if (!fetched.ok || !fetched.data) {
    const failed: GasHydrationStatus = {
      ok: false,
      message: fetched.error || '無法從 GAS 試算表回讀資料',
      timestamp: nowIso,
      importedMembers: 0,
      importedMonoline: 0,
      importedBinary: 0,
      importedContacts: 0,
      importedTrackings: 0,
    };
    setGasHydrationStatus(failed);
    if (trigger === 'startup') {
      console.log(`[GAS Cold-Start Hydration] Skipped/Waiting: ${failed.message}`);
    }
    return failed;
  }

  const counts = serverErpEngine.hydrateFromGasExport(fetched.data);
  lastHydrationSuccessAt = Date.now();
  const status: GasHydrationStatus = {
    ok: true,
    spreadsheetName: fetched.data.spreadsheetName,
    message: `✅ 已從試算表「${fetched.data.spreadsheetName || 'Google Sheets'}」回讀 ${counts.importedMembers} 位會員、${counts.importedMonoline} 個單軌節點、${counts.importedBinary} 個雙軌節點`,
    timestamp: nowIso,
    ...counts,
  };
  setGasHydrationStatus(status);
  console.log(`[GAS Hydration (${trigger})] ${status.message}`);
  return status;
}

function triggerSharedHydration(trigger: 'startup' | 'manual'): Promise<GasHydrationStatus> {
  if (!activeHydrationPromise) {
    activeHydrationPromise = hydrateEngineFromGas(trigger).finally(() => {
      activeHydrationPromise = null;
    });
  }
  return activeHydrationPromise;
}

/**
 * 防止 Render 免費主機休眠喚醒（開機）瞬間，尚未從 Google Sheets 回讀完畢就回傳空白已開通清單
 */
async function ensureHydratedBeforeRead(maxWaitMs = 5500): Promise<void> {
  if (lastHydrationSuccessAt > 0) return;
  let promise = activeHydrationPromise;
  if (!promise && Date.now() - lastHydrationAttemptAt > 20_000) {
    promise = triggerSharedHydration('startup');
  }
  if (!promise) return;
  await Promise.race([
    promise,
    new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}

interface AuthedRequest extends Request {
  erpSession?: AuthSession;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = getRequestSession(req);
  if (!session) {
    res.status(401).json({ error: '未授權：請先完成身分驗證登入' });
    return;
  }
  req.erpSession = session;
  next();
}

function requireHqRole(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = getRequestSession(req);
  if (!session) {
    res.status(401).json({ error: '未授權：請先登入總部系統' });
    return;
  }
  if (session.role !== 'HQ_STAFF') {
    res.status(403).json({ error: '權限不足：僅總部授權人員可存取此機密介面' });
    return;
  }
  req.erpSession = session;
  next();
}

function verifyHqMutationOrigin(req: Request, res: Response, next: NextFunction) {
  // Accept explicit custom header or same-origin Origin header to block cross-site cookie mutations
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest' || Boolean(req.headers.authorization);
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  let originMatchesHost = false;
  if (typeof origin === 'string' && origin && host) {
    try {
      originMatchesHost = new URL(origin).host === host;
    } catch {
      originMatchesHost = false;
    }
  }
  if (!hasCustomHeader && !originMatchesHost) {
    res.status(403).json({ ok: false, error: '來源驗證失敗，已拒絕未經授權的跨站寫入請求' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Guard against malformed percent-encoding or raw '#' fragments in req.url (prevents bare HTTP 400 from Vite/Express)
  app.use((req, _res, next) => {
    if (typeof req.url === 'string') {
      const hashIdx = req.url.indexOf('#');
      if (hashIdx !== -1) {
        req.url = req.url.slice(0, hashIdx) || '/';
      }
      try {
        decodeURI(req.url);
      } catch {
        req.url = req.url.replace(/%(?![0-9A-Fa-f]{2})/g, '%25');
      }
    }
    next();
  });

  app.use(express.json({ limit: '10mb' }));

  // Basic security headers (compatible with AI Studio preview iframe)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({ ok: true, securityMode: 'SERVER_CONFIDENTIAL_SEPARATION' });
  });

  // 0-Live. Public Live Broadcast & 2-Way Video Room Directory & Summary (zero PII)
  app.get('/api/live/rooms', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const activeRooms = listActiveLiveRooms();
    res.json({ ok: true, count: activeRooms.length, rooms: activeRooms });
  });

  app.get('/api/live/rooms/:roomId', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const summary = getPublicLiveRoomSummary(String(req.params.roomId || ''));
    res.json({ ok: true, ...summary });
  });

  // 0-Live-SFU. Cloudflare Realtime SFU & LiveKit Cloud SFU Server-Authoritative Proxy & Token Routes
  app.options(/^\/api\/live\/sfu\//, (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.sendStatus(204);
  });

  app.get('/api/live/sfu/providers', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({ ok: true, ...getSfuProvidersStatus() });
  });

  app.post('/api/live/sfu/livekit/token', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!checkSfuApiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ ok: false, error: 'LiveKit 連線請求過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId : '';
    const liveAuth = getLiveRoomParticipantAuth(roomId, peerId);
    const boardAuth = liveAuth ? null : getBoardroomParticipantAuth(roomId, peerId);
    const auth = liveAuth || boardAuth;
    if (!auth) {
      res.status(403).json({ ok: false, error: '找不到對應的房間連線身分，請先加入直播間或高管會議室' });
      return;
    }
    if (auth.sfuEngine !== 'livekit') {
      res.status(409).json({ ok: false, error: '此房間目前未使用 LiveKit Cloud 引擎' });
      return;
    }
    const canPublish = auth.role === 'host' || auth.role === 'cohost';
    const roomPrefix = boardAuth ? 'boardroom' : 'live';
    const tokenResult = createLiveKitAccessToken({
      roomName: `${roomPrefix}-${auth.roomId}`,
      identity: auth.peerId,
      name: auth.displayName,
      canPublish,
      canSubscribe: true,
    });
    if (!tokenResult.ok) {
      res.status(503).json({ ok: false, error: tokenResult.error });
      return;
    }
    res.json({
      ok: true,
      url: tokenResult.url,
      token: tokenResult.token,
      expiresAt: tokenResult.expiresAt,
      canPublish,
      role: auth.role,
    });
  });

  app.post('/api/live/sfu/cloudflare/sessions/new', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!checkSfuApiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ ok: false, error: 'Cloudflare SFU 連線請求過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId : '';
    const auth = getLiveRoomParticipantAuth(roomId, peerId) || getBoardroomParticipantAuth(roomId, peerId);
    if (!auth) {
      res.status(403).json({ ok: false, error: '找不到對應的房間連線身分，請先加入直播間或高管會議室' });
      return;
    }
    if (auth.sfuEngine !== 'cloudflare') {
      res.status(409).json({ ok: false, error: '此房間目前未使用 Cloudflare Realtime 引擎' });
      return;
    }
    try {
      const result = await proxyCloudflareCreateSession(body);
      res.status(result.status).json(result.data);
    } catch {
      res.status(502).json({ ok: false, error: '無法連線至 Cloudflare Realtime SFU 伺服器' });
    }
  });

  app.post('/api/live/sfu/cloudflare/sessions/:sessionId/tracks/new', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!checkSfuApiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ ok: false, error: 'Cloudflare SFU 軌道請求過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId : '';
    const auth = getLiveRoomParticipantAuth(roomId, peerId) || getBoardroomParticipantAuth(roomId, peerId);
    if (!auth) {
      res.status(403).json({ ok: false, error: '找不到對應的房間連線身分，請先加入直播間或高管會議室' });
      return;
    }
    if (auth.sfuEngine !== 'cloudflare') {
      res.status(409).json({ ok: false, error: '此房間目前未使用 Cloudflare Realtime 引擎' });
      return;
    }
    const allowLocalPublish = auth.role === 'host' || auth.role === 'cohost';
    try {
      const result = await proxyCloudflareAddTracks(
        String(req.params.sessionId || ''),
        body,
        allowLocalPublish
      );
      res.status(result.status).json(result.data);
    } catch {
      res.status(502).json({ ok: false, error: '無法連線至 Cloudflare Realtime SFU 伺服器' });
    }
  });

  app.put('/api/live/sfu/cloudflare/sessions/:sessionId/renegotiate', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!checkSfuApiRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ ok: false, error: 'Cloudflare SFU 重協商請求過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId : '';
    const auth = getLiveRoomParticipantAuth(roomId, peerId) || getBoardroomParticipantAuth(roomId, peerId);
    if (!auth) {
      res.status(403).json({ ok: false, error: '找不到對應的房間連線身分，請先加入直播間或高管會議室' });
      return;
    }
    if (auth.sfuEngine !== 'cloudflare') {
      res.status(409).json({ ok: false, error: '此房間目前未使用 Cloudflare Realtime 引擎' });
      return;
    }
    try {
      const result = await proxyCloudflareRenegotiate(String(req.params.sessionId || ''), body);
      res.status(result.status).json(result.data);
    } catch {
      res.status(502).json({ ok: false, error: '無法連線至 Cloudflare Realtime SFU 伺服器' });
    }
  });

  // 0-Live-Subscription. LightBox Member Self-Service Live Subscription (30d Free Trial / NT$200 P2P / NT$500 Tri-Engine + 100GB Cap)
  app.get('/api/live/subscription/me', (req, res) => {
    const session = getRequestSession(req);
    const queryKey = typeof req.query.accountKey === 'string' ? req.query.accountKey : '';
    const queryName = typeof req.query.displayName === 'string' ? req.query.displayName : '';
    const resolvedKey = session?.userId || queryKey || 'MEMBER-DEMO-01';
    const resolvedName = session?.displayName || queryName || '光匣會員';
    const subscription = liveSubscriptionStore.getPublicSnapshot(resolvedKey, resolvedName);
    res.json({
      ok: true,
      snapshot: subscription,
      subscription,
      isHqAdmin: session?.role === 'HQ_STAFF',
    });
  });

  app.post('/api/live/subscription/renewal-request', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '送出申請過於頻繁，請稍後再試' });
      return;
    }
    const session = getRequestSession(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const accountKey = session?.userId || body.accountKey || 'MEMBER-DEMO-01';
    const displayName = session?.displayName || body.displayName || '光匣會員';
    const result = liveSubscriptionStore.submitRenewalRequest({
      accountKey,
      displayName,
      targetPlan: body.targetPlan,
      paymentMethod: body.paymentMethod,
      paymentLast5: body.paymentLast5,
      note: body.note,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/live/subscription/admin/list', requireHqRole, (_req, res) => {
    res.json({ ok: true, ...liveSubscriptionStore.listAdminOverview() });
  });

  app.post(
    '/api/live/subscription/admin/review',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
      const action = body.action === 'reject' ? 'reject' : 'approve';
      const result = liveSubscriptionStore.reviewRenewalRequestByHq({
        requestId,
        action,
        reviewedBy: req.erpSession?.displayName || '總部財務',
        reviewNote: typeof body.reviewNote === 'string' ? body.reviewNote : '',
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      res.json({ ...result, adminOverview: liveSubscriptionStore.listAdminOverview() });
    }
  );

  app.post(
    '/api/live/subscription/admin/update',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = liveSubscriptionStore.adminUpdateSubscription({
        accountKey: body.accountKey,
        displayName: body.displayName,
        plan:
          body.plan === 'trial_30d' || body.plan === 'standard_200' || body.plan === 'pro_500'
            ? body.plan
            : undefined,
        status:
          body.status === 'active' || body.status === 'expired' || body.status === 'suspended'
            ? body.status
            : undefined,
        addDays: typeof body.addDays === 'number' ? body.addDays : undefined,
        addSfuGb: typeof body.addSfuGb === 'number' ? body.addSfuGb : undefined,
        resetSfuUsed: Boolean(body.resetSfuUsed),
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      res.json({ ...result, adminOverview: liveSubscriptionStore.listAdminOverview() });
    }
  );

  // 0-Executive-Boardroom. Enterprise AI Executive Boardroom (Tri-Engine SFU + Breakout Rooms + Gemini AI Minutes + ERP TODO_T + HQ Billing)
  app.get('/api/boardroom/subscription/me', (req, res) => {
    const session = getRequestSession(req);
    const queryKey = typeof req.query.companyKey === 'string' ? req.query.companyKey : '';
    const queryName = typeof req.query.companyName === 'string' ? req.query.companyName : '';
    const resolvedKey = session?.userId || queryKey || 'EXEC-DEMO-CORP';
    const resolvedName = session?.displayName || queryName || '高管測試企業';
    const snapshot = executiveBoardroomStore.getPublicSnapshot(resolvedKey, resolvedName);
    res.json({
      ok: true,
      snapshot,
      plans: BOARDROOM_PLAN_CATALOG,
      isHqAdmin: session?.role === 'HQ_STAFF',
      canDispatchErpTodo: Boolean(session),
      erpTargetMid: session?.userId || null,
    });
  });

  app.post('/api/boardroom/subscription/request', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '送出月租申請過於頻繁，請稍候再試' });
      return;
    }
    const session = getRequestSession(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const companyKey = session?.userId || body.companyKey || 'EXEC-DEMO-CORP';
    const companyName = session?.displayName || body.companyName || '高管測試企業';
    const result = executiveBoardroomStore.submitBillingRequest({
      companyKey,
      companyName,
      targetPlan: body.targetPlan,
      paymentMethod: body.paymentMethod,
      paymentRef: body.paymentRef ?? body.paymentLast5,
      contactName: body.contactName,
      note: body.note,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/boardroom/subscription/admin/list', requireHqRole, (_req, res) => {
    res.json({
      ok: true,
      ...executiveBoardroomStore.listAdminOverview(),
      activeRooms: listActiveBoardrooms(),
    });
  });

  const syncPersonalBundleToLiveStore = (
    accountKey: string,
    displayName: string,
    bundlePlan: 'personal_bundle_680' | 'personal_bundle_980',
    addDays = 30
  ) => {
    const livePlan = bundlePlan === 'personal_bundle_980' ? 'pro_500' : 'standard_200';
    return liveSubscriptionStore.adminUpdateSubscription({
      accountKey,
      displayName,
      plan: livePlan,
      status: 'active',
      addDays,
      resetSfuUsed: false,
    });
  };

  app.post(
    '/api/boardroom/subscription/admin/review',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
      const action = body.action === 'reject' ? 'reject' : 'approve';
      const result = executiveBoardroomStore.reviewBillingRequestByHq({
        requestId,
        action,
        reviewedBy: req.erpSession?.displayName || '總部財務',
        reviewNote: typeof body.reviewNote === 'string' ? body.reviewNote : '',
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      let liveSyncedSnapshot: unknown = null;
      if (
        action === 'approve' &&
        (result.request.targetPlan === 'personal_bundle_680' ||
          result.request.targetPlan === 'personal_bundle_980')
      ) {
        const liveRes = syncPersonalBundleToLiveStore(
          result.request.companyKey,
          result.request.companyName,
          result.request.targetPlan,
          30
        );
        if (liveRes.ok) {
          liveSyncedSnapshot = liveRes.snapshot;
        }
      }
      res.json({
        ...result,
        liveSyncedSnapshot,
        adminOverview: executiveBoardroomStore.listAdminOverview(),
      });
    }
  );

  app.post(
    '/api/boardroom/subscription/admin/update',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const validPlans = [
        'trial_14d',
        'personal_bundle_680',
        'personal_bundle_980',
        'sme_1200',
        'flagship_2900',
        'private_8800',
      ] as const;
      const validStatuses = ['active', 'expired', 'suspended'] as const;
      const addSfuGbRaw =
        typeof body.addSfuGb === 'number'
          ? body.addSfuGb
          : typeof body.addCloudGb === 'number'
          ? body.addCloudGb
          : undefined;
      const chosenPlan = validPlans.includes(body.plan as any) ? (body.plan as any) : undefined;
      const result = executiveBoardroomStore.adminUpdateSubscription({
        companyKey: body.companyKey,
        companyName: body.companyName,
        plan: chosenPlan,
        status: validStatuses.includes(body.status as any) ? (body.status as any) : undefined,
        addDays: typeof body.addDays === 'number' ? body.addDays : undefined,
        addSfuGb: addSfuGbRaw,
        resetSfuUsed: Boolean(body.resetSfuUsed ?? body.resetCloudUsed),
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      if (chosenPlan === 'personal_bundle_680' || chosenPlan === 'personal_bundle_980') {
        syncPersonalBundleToLiveStore(
          result.snapshot.companyKey,
          result.snapshot.companyName,
          chosenPlan,
          typeof body.addDays === 'number' && body.addDays > 0 ? body.addDays : 30
        );
      }
      res.json({
        ...result,
        adminOverview: executiveBoardroomStore.listAdminOverview(),
      });
    }
  );

  // 0-Personal-Bundle. Unified Personal All-in-One Monthly Plan (1-12 Two-Way Meetings + One-Way Live Events + Free 1080p Recording)
  app.get('/api/personal-bundle/me', (req, res) => {
    const session = getRequestSession(req);
    const queryKey = typeof req.query.accountKey === 'string' ? req.query.accountKey : '';
    const queryName = typeof req.query.displayName === 'string' ? req.query.displayName : '';
    const resolvedKey = session?.userId || queryKey || 'MEMBER-DEMO-01';
    const resolvedName = session?.displayName || queryName || '專屬個人會員';

    const boardroom = executiveBoardroomStore.getPublicSnapshot(resolvedKey, resolvedName);
    const live = liveSubscriptionStore.getPublicSnapshot(resolvedKey, resolvedName);
    const allOverview = executiveBoardroomStore.listAdminOverview();
    const myRequests = allOverview.recentRequests
      .filter(
        (r) =>
          r.companyKey === boardroom.companyKey &&
          (r.targetPlan === 'personal_bundle_680' || r.targetPlan === 'personal_bundle_980')
      )
      .slice(0, 10);

    res.json({
      ok: true,
      accountKey: boardroom.companyKey,
      displayName: boardroom.companyName,
      boardroom,
      live,
      freeTrial30dClaimed: boardroom.freeTrial30dClaimed,
      canClaimFreeTrial30d: !boardroom.freeTrial30dClaimed && boardroom.status !== 'suspended',
      myRequests,
      isHqAdmin: session?.role === 'HQ_STAFF',
      adminPendingBundleRequests:
        session?.role === 'HQ_STAFF'
          ? allOverview.pendingRequests
              .filter(
                (r) =>
                  r.status === 'pending' &&
                  (r.targetPlan === 'personal_bundle_680' || r.targetPlan === 'personal_bundle_980')
              )
              .slice(0, 30)
          : [],
    });
  });

  app.post('/api/personal-bundle/claim-trial', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '操作過於頻繁，請稍候再試' });
      return;
    }
    const session = getRequestSession(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const accountKey = session?.userId || body.accountKey || 'MEMBER-DEMO-01';
    const displayName = session?.displayName || body.displayName || '專屬個人會員';

    const trialRes = executiveBoardroomStore.claimMemberFreeTrial30d(accountKey, displayName);
    if (!trialRes.ok) {
      res.status(400).json(trialRes);
      return;
    }

    // Ensure LightBox Live subscription is also active with at least 30 full days
    const currentLive = liveSubscriptionStore.getPublicSnapshot(
      trialRes.snapshot.companyKey,
      trialRes.snapshot.companyName
    );
    let finalLive = currentLive;
    if (!currentLive.canBroadcast || currentLive.daysRemaining < 30) {
      const daysNeeded = Math.max(1, 30 - Math.max(0, currentLive.daysRemaining));
      const updatedLive = liveSubscriptionStore.adminUpdateSubscription({
        accountKey: trialRes.snapshot.companyKey,
        displayName: trialRes.snapshot.companyName,
        status: 'active',
        addDays: daysNeeded,
      });
      if (updatedLive.ok) {
        finalLive = updatedLive.snapshot;
      }
    }

    res.json({
      ok: true,
      boardroom: trialRes.snapshot,
      live: finalLive,
      freeTrial30dClaimed: true,
      canClaimFreeTrial30d: false,
    });
  });

  app.post('/api/personal-bundle/order', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '送出申請過於頻繁，請稍候再試' });
      return;
    }
    const session = getRequestSession(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const targetPlan =
      body.targetPlan === 'personal_bundle_680' || body.targetPlan === 'personal_bundle_980'
        ? body.targetPlan
        : null;
    if (!targetPlan) {
      res.status(400).json({ ok: false, error: '請選擇個人全能標準月租 (NT$680) 或百人專業月租 (NT$980)' });
      return;
    }
    const accountKey = session?.userId || body.accountKey || 'MEMBER-DEMO-01';
    const displayName = session?.displayName || body.displayName || '專屬個人會員';
    const result = executiveBoardroomStore.submitBillingRequest({
      companyKey: accountKey,
      companyName: displayName,
      contactName: body.contactName || displayName,
      targetPlan,
      paymentMethod: body.paymentMethod,
      paymentRef: body.paymentRef ?? body.paymentLast5,
      note: body.note || '個人合購：1～12 人雙向會議＋單向直播＋免費 1080p 錄影存檔',
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    const live = liveSubscriptionStore.getPublicSnapshot(result.snapshot.companyKey, result.snapshot.companyName);
    res.json({
      ok: true,
      request: result.request,
      boardroom: result.snapshot,
      live,
    });
  });

  app.post(
    '/api/personal-bundle/admin/instant-activate',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const targetPlan =
        body.targetPlan === 'personal_bundle_680' || body.targetPlan === 'personal_bundle_980'
          ? body.targetPlan
          : null;
      if (!targetPlan) {
        res.status(400).json({ ok: false, error: '無效的個人合購方案代碼' });
        return;
      }
      const accountKey =
        typeof body.accountKey === 'string' && body.accountKey.trim()
          ? body.accountKey.trim()
          : req.erpSession?.userId || 'MEMBER-DEMO-01';
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim()
          : req.erpSession?.displayName || '專屬個人會員';
      const days =
        typeof body.days === 'number' && Number.isFinite(body.days) && body.days > 0
          ? Math.min(365, Math.round(body.days))
          : 30;

      const boardroomRes = executiveBoardroomStore.adminUpdateSubscription({
        companyKey: accountKey,
        companyName: displayName,
        plan: targetPlan,
        status: 'active',
        addDays: days,
      });
      if (!boardroomRes.ok) {
        res.status(400).json(boardroomRes);
        return;
      }
      const liveRes = syncPersonalBundleToLiveStore(
        boardroomRes.snapshot.companyKey,
        boardroomRes.snapshot.companyName,
        targetPlan,
        days
      );
      if (!liveRes.ok) {
        res.status(400).json(liveRes);
        return;
      }
      res.json({
        ok: true,
        boardroom: boardroomRes.snapshot,
        live: liveRes.snapshot,
      });
    }
  );

  // 0-KTV-Queue. Real-time Karaoke Song Queue & Smartphone QR Remote Ordering
  interface ServerKtvQueuedSong {
    queueId: string;
    code: string;
    title: string;
    artist: string;
    category: string;
    orderedBy: string;
    durationSec: number;
    youtubeUrl?: string;
    lyrics: string[];
    addedAt: string;
  }
  interface ServerKtvRoomState {
    roomId: string;
    nowPlaying: ServerKtvQueuedSong | null;
    queue: ServerKtvQueuedSong[];
    keyShift: number;
    guideVocal: boolean;
    playNonce: number;
    updatedAt: string;
  }
  const ktvRooms = new Map<string, ServerKtvRoomState>();
  const getOrCreateKtvRoom = (rawId: string): ServerKtvRoomState => {
    const cleanId =
      rawId
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 24) || 'KTV-MAIN';
    let room = ktvRooms.get(cleanId);
    if (!room) {
      if (ktvRooms.size > 200) {
        const firstKey = ktvRooms.keys().next().value;
        if (firstKey) ktvRooms.delete(firstKey);
      }
      room = {
        roomId: cleanId,
        nowPlaying: null,
        queue: [],
        keyShift: 0,
        guideVocal: true,
        playNonce: 1,
        updatedAt: new Date().toISOString(),
      };
      ktvRooms.set(cleanId, room);
    }
    return room;
  };

  app.get('/api/ktv/rooms/:roomId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const room = getOrCreateKtvRoom(String(req.params.roomId || 'KTV-MAIN'));
    res.json({ ok: true, room });
  });

  app.post('/api/ktv/rooms/:roomId/action', (req, res) => {
    const room = getOrCreateKtvRoom(String(req.params.roomId || 'KTV-MAIN'));
    const body = (req.body || {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';

    const buildSong = (raw: unknown): ServerKtvQueuedSong | null => {
      if (!raw || typeof raw !== 'object') return null;
      const s = raw as Record<string, unknown>;
      const title = String(s.title || '').trim().slice(0, 80);
      if (!title) return null;
      const lyrics = Array.isArray(s.lyrics)
        ? s.lyrics.map((l) => String(l || '').trim().slice(0, 140)).filter(Boolean).slice(0, 30)
        : [];
      return {
        queueId: `KQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        code: String(s.code || '90000').trim().slice(0, 12),
        title,
        artist: String(s.artist || '現場點唱').trim().slice(0, 60),
        category: String(s.category || '經典金曲').trim().slice(0, 24),
        orderedBy: String(s.orderedBy || '現場貴賓').trim().slice(0, 32),
        durationSec: Math.max(60, Math.min(600, Number(s.durationSec) || 220)),
        youtubeUrl: typeof s.youtubeUrl === 'string' ? s.youtubeUrl.trim().slice(0, 260) : '',
        lyrics,
        addedAt: new Date().toISOString(),
      };
    };

    if (action === 'enqueue' || action === 'cut_in') {
      const song = buildSong(body.song);
      if (!song) {
        res.status(400).json({ ok: false, error: '無效的歌曲資料' });
        return;
      }
      if (!room.nowPlaying) {
        room.nowPlaying = song;
        room.playNonce += 1;
      } else if (action === 'cut_in') {
        room.queue.unshift(song);
      } else {
        room.queue.push(song);
      }
      if (room.queue.length > 80) room.queue = room.queue.slice(0, 80);
    } else if (action === 'next') {
      room.nowPlaying = room.queue.shift() || null;
      room.keyShift = 0;
      room.playNonce += 1;
    } else if (action === 'replay') {
      if (room.nowPlaying) room.playNonce += 1;
    } else if (action === 'remove') {
      const qid = typeof body.queueId === 'string' ? body.queueId : '';
      room.queue = room.queue.filter((item) => item.queueId !== qid);
    } else if (action === 'move_up') {
      const qid = typeof body.queueId === 'string' ? body.queueId : '';
      const idx = room.queue.findIndex((item) => item.queueId === qid);
      if (idx > 0) {
        const [picked] = room.queue.splice(idx, 1);
        room.queue.unshift(picked);
      }
    } else if (action === 'set_key') {
      const k = Number(body.keyShift);
      if (Number.isFinite(k)) {
        room.keyShift = Math.max(-6, Math.min(6, Math.round(k)));
      }
    } else if (action === 'set_guide_vocal') {
      room.guideVocal = Boolean(body.guideVocal);
    } else if (action === 'set_custom_url') {
      const url = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim().slice(0, 260) : '';
      if (room.nowPlaying && url) {
        room.nowPlaying = { ...room.nowPlaying, youtubeUrl: url };
        room.playNonce += 1;
      }
    } else if (action === 'clear_queue') {
      room.queue = [];
    }

    room.updatedAt = new Date().toISOString();
    res.json({ ok: true, room });
  });

  // =========================================================================
  // AI Professional Topic Research & Document Search (Gemini + Google Search Grounding)
  // =========================================================================
  app.post('/api/ai-research/search', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const document = await generateAiResearchDocument({
        query: typeof body.query === 'string' ? body.query : '',
        domain: typeof body.domain === 'string' ? body.domain : undefined,
        docType: typeof body.docType === 'string' ? body.docType : undefined,
        depth:
          body.depth === 'quick' || body.depth === 'deep' || body.depth === 'standard'
            ? body.depth
            : 'standard',
        audience: typeof body.audience === 'string' ? body.audience : undefined,
        extraNotes: typeof body.extraNotes === 'string' ? body.extraNotes : undefined,
        focusUrls: Array.isArray(body.focusUrls)
          ? body.focusUrls.filter((u): u is string => typeof u === 'string')
          : undefined,
      });
      res.json({ ok: true, document });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 400;
      res.status(status).json({
        ok: false,
        error: err?.message || 'AI 專題搜尋失敗，請稍後重試。',
      });
    }
  });

  app.post('/api/ai-research/followup', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await generateAiResearchFollowup({
        documentTitle: typeof body.documentTitle === 'string' ? body.documentTitle : '',
        documentMarkdown: typeof body.documentMarkdown === 'string' ? body.documentMarkdown : '',
        question: typeof body.question === 'string' ? body.question : '',
      });
      res.json({ ok: true, result });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 400;
      res.status(status).json({
        ok: false,
        error: err?.message || 'AI 延伸追問失敗，請稍後重試。',
      });
    }
  });

  app.post('/api/ai-research/speech', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const speech = await generateStageHostSpeechScript({
        role:
          typeof body.role === 'string'
            ? (body.role as any)
            : 'ai_custom',
        eventTitle: typeof body.eventTitle === 'string' ? body.eventTitle : '',
        topicOrSegment: typeof body.topicOrSegment === 'string' ? body.topicOrSegment : '',
        vipInfo: typeof body.vipInfo === 'string' ? body.vipInfo : undefined,
        tone: typeof body.tone === 'string' ? body.tone : undefined,
        durationMin: typeof body.durationMin === 'number' ? body.durationMin : Number(body.durationMin) || 2,
        ceremonyType: typeof body.ceremonyType === 'string' ? body.ceremonyType : undefined,
      });
      res.json({ ok: true, speech });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 400;
      res.status(status).json({
        ok: false,
        error: err?.message || 'AI 講稿產生失敗，請稍後重試。',
      });
    }
  });

  app.post('/api/civic/draft', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const draft = await generateCivicOfficeDraft({
        roleLabel: typeof body.roleLabel === 'string' ? body.roleLabel : '',
        officeName: typeof body.officeName === 'string' ? body.officeName : '',
        draftType: typeof body.draftType === 'string' ? body.draftType : '',
        topic: typeof body.topic === 'string' ? body.topic : '',
        details: typeof body.details === 'string' ? body.details : undefined,
      });
      res.json({ ok: true, draft });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 400;
      res.status(status).json({
        ok: false,
        error: err?.message || 'AI 政務文稿產生失敗，請稍後重試。',
      });
    }
  });

  // Civic Officials Independent Cloud Database ID & Spreadsheet ID Provisioning & Sync APIs
  app.post('/api/civic/vault/provision', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await provisionCivicCloudVault({
        role: normalizeRoleId(body.role),
        officeName: typeof body.officeName === 'string' ? body.officeName : '',
        districtLabel: typeof body.districtLabel === 'string' ? body.districtLabel : '',
        existingCloudDbId:
          typeof body.existingCloudDbId === 'string' ? body.existingCloudDbId : undefined,
        forceNew: Boolean(body.forceNew),
        snapshot:
          body.snapshot && typeof body.snapshot === 'object'
            ? (body.snapshot as any)
            : undefined,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        message: err?.message || '自動配發獨立雲端資料庫 ID 與試算表 ID 失敗',
      });
    }
  });

  app.post('/api/civic/vault/sync', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const cloudDbId = typeof body.cloudDbId === 'string' ? body.cloudDbId : '';
      const snapshot =
        body.snapshot && typeof body.snapshot === 'object' ? (body.snapshot as any) : null;
      if (!cloudDbId || !snapshot) {
        res.status(400).json({ ok: false, message: '缺少雲端資料庫 ID 或同步資料內容' });
        return;
      }
      const result = await syncCivicCloudVault({ cloudDbId, snapshot });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        message: err?.message || '同步獨立雲端資料庫失敗',
      });
    }
  });

  app.get('/api/civic/vaults', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, vaults: listCivicCloudVaults() });
  });

  app.get('/api/civic/vault/:cloudDbId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const vault = getCivicCloudVault(String(req.params.cloudDbId || ''));
    if (!vault) {
      res.status(404).json({ ok: false, message: '查無此獨立雲端資料庫 ID，請確認代碼是否正確' });
      return;
    }
    res.json({ ok: true, vault });
  });

  app.patch('/api/civic/vault/:cloudDbId/spreadsheet', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const result = bindCustomSpreadsheetToCivicVault({
      cloudDbId: String(req.params.cloudDbId || ''),
      spreadsheetInput: typeof body.spreadsheetInput === 'string' ? body.spreadsheetInput : '',
      spreadsheetName: typeof body.spreadsheetName === 'string' ? body.spreadsheetName : undefined,
      folderInput: typeof body.folderInput === 'string' ? body.folderInput : undefined,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  // 5 Themed Live Pavilions Shared Engine APIs (Sports / Busker / Botanical / Pet / Aquarium)
  app.get('/api/pavilions/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, state: getThemedPavilionsState() });
  });

  app.patch('/api/pavilions/sports/match', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = updateSportsMatch({
      matchTitle: typeof body.matchTitle === 'string' ? body.matchTitle : undefined,
      sportType: typeof body.sportType === 'string' ? body.sportType : undefined,
      venue: typeof body.venue === 'string' ? body.venue : undefined,
      homeTeam: typeof body.homeTeam === 'string' ? body.homeTeam : undefined,
      awayTeam: typeof body.awayTeam === 'string' ? body.awayTeam : undefined,
      homeScore: typeof body.homeScore === 'number' ? body.homeScore : undefined,
      awayScore: typeof body.awayScore === 'number' ? body.awayScore : undefined,
      periodLabel: typeof body.periodLabel === 'string' ? body.periodLabel : undefined,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/pavilions/sports/sponsors', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const tierRaw = String(body.tier || '');
    const tier =
      tierRaw === '場邊看板' || tierRaw === '茶點應援' ? tierRaw : '賽事冠名';
    const state = addSportsSponsor({
      brandName: typeof body.brandName === 'string' ? body.brandName : '',
      tier,
      slogan: typeof body.slogan === 'string' ? body.slogan : '',
      amount: Number(body.amount) || 0,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/pavilions/sports/cheers', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = addSportsCheer({
      supporterName: typeof body.supporterName === 'string' ? body.supporterName : '',
      teamSide: body.teamSide === 'away' ? 'away' : 'home',
      amount: Number(body.amount) || 0,
      message: typeof body.message === 'string' ? body.message : '',
    });
    res.json({ ok: true, state });
  });

  app.patch('/api/pavilions/busker/stage', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = updateBuskerStage({
      artistName: typeof body.artistName === 'string' ? body.artistName : undefined,
      artType: typeof body.artType === 'string' ? body.artType : undefined,
      location: typeof body.location === 'string' ? body.location : undefined,
      statusNote: typeof body.statusNote === 'string' ? body.statusNote : undefined,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/pavilions/busker/requests', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = addBuskerRequest({
      patronName: typeof body.patronName === 'string' ? body.patronName : '',
      isOnSiteQr: Boolean(body.isOnSiteQr),
      requestTitle: typeof body.requestTitle === 'string' ? body.requestTitle : '',
      dedication: typeof body.dedication === 'string' ? body.dedication : '',
      tipAmount: Number(body.tipAmount) || 0,
    });
    res.json({ ok: true, state });
  });

  app.patch('/api/pavilions/busker/requests/:id/status', (req, res) => {
    const statusRaw = String(req.body?.status || '');
    const status =
      statusRaw === 'performing' || statusRaw === 'done' ? statusRaw : 'queued';
    const state = updateBuskerRequestStatus(String(req.params.id || ''), status);
    res.json({ ok: true, state });
  });

  app.post('/api/pavilions/adoptions', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const pavRaw = String(body.pavilion || '');
    const pavilion =
      pavRaw === 'pet' || pavRaw === 'aquarium' ? pavRaw : 'botanical';
    const state = addAdoptionRecord({
      pavilion,
      targetId: typeof body.targetId === 'string' ? body.targetId : '',
      actionType: typeof body.actionType === 'string' ? body.actionType : '',
      memberName: typeof body.memberName === 'string' ? body.memberName : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      amount: Number(body.amount) || 0,
      plaqueOrNote: typeof body.plaqueOrNote === 'string' ? body.plaqueOrNote : '',
      deliveryOrVisitInfo:
        typeof body.deliveryOrVisitInfo === 'string' ? body.deliveryOrVisitInfo : '',
    });
    res.json({ ok: true, state });
  });

  // Greeting Photo-Card Studio APIs (30-Day Free Trial · NT$100/Month Plan)
  app.get('/api/greeting-cards/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, state: getGreetingCardStudioState() });
  });

  app.post('/api/greeting-cards/subscription/activate-trial', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = activateGreetingTrial({
      subscriberName: typeof body.subscriberName === 'string' ? body.subscriberName : undefined,
      subscriberPhone: typeof body.subscriberPhone === 'string' ? body.subscriberPhone : undefined,
      subscriberEmail: typeof body.subscriberEmail === 'string' ? body.subscriberEmail : undefined,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/greeting-cards/subscription/subscribe-monthly', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = subscribeGreetingMonthlyPlan({
      subscriberName: typeof body.subscriberName === 'string' ? body.subscriberName : undefined,
      subscriberPhone: typeof body.subscriberPhone === 'string' ? body.subscriberPhone : undefined,
      subscriberEmail: typeof body.subscriberEmail === 'string' ? body.subscriberEmail : undefined,
      autoRenew: typeof body.autoRenew === 'boolean' ? body.autoRenew : true,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/greeting-cards/contacts', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const groupRaw = String(body.group || '');
    const group =
      groupRaw === '摯友同學' || groupRaw === '客戶貴人' || groupRaw === '鄰里社團'
        ? groupRaw
        : '家人長輩';
    const state = addGreetingContact({
      name: typeof body.name === 'string' ? body.name : '',
      salutation: typeof body.salutation === 'string' ? body.salutation : undefined,
      group,
      occasionLabel: typeof body.occasionLabel === 'string' ? body.occasionLabel : undefined,
      occasionDate: typeof body.occasionDate === 'string' ? body.occasionDate : undefined,
      lineOrPhone: typeof body.lineOrPhone === 'string' ? body.lineOrPhone : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
    });
    res.json({ ok: true, state });
  });

  app.delete('/api/greeting-cards/contacts/:id', (req, res) => {
    const state = deleteGreetingContact(String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.post('/api/greeting-cards/cards', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const layoutRaw = String(body.layoutStyle || '');
    const layoutStyle =
      layoutRaw === 'classic_frame' || layoutRaw === 'cinema_bar' || layoutRaw === 'polaroid'
        ? layoutRaw
        : 'editorial';
    const ratioRaw = String(body.aspectRatio || '');
    const aspectRatio = ratioRaw === '1:1' || ratioRaw === '3:4' ? ratioRaw : '4:3';
    const fontRaw = String(body.fontStyle || '');
    const fontStyle = fontRaw === 'calligraphy' || fontRaw === 'sans' ? fontRaw : 'serif';
    const state = saveGreetingCard({
      category: typeof body.category === 'string' ? body.category : '平時日常',
      occasion: typeof body.occasion === 'string' ? body.occasion : '溫馨問候',
      backdropKey: typeof body.backdropKey === 'string' ? body.backdropKey : 'morning_sunlight',
      layoutStyle,
      aspectRatio,
      fontStyle,
      salutation: typeof body.salutation === 'string' ? body.salutation : '',
      headline: typeof body.headline === 'string' ? body.headline : '平安順心',
      message: typeof body.message === 'string' ? body.message : '',
      signature: typeof body.signature === 'string' ? body.signature : '',
      showDateStamp: body.showDateStamp !== false,
      textColor: typeof body.textColor === 'string' ? body.textColor : '#FFFDF7',
      scrimStrength: Number(body.scrimStrength) || 48,
      thumbnailDataUrl:
        typeof body.thumbnailDataUrl === 'string' ? body.thumbnailDataUrl : undefined,
    });
    res.json({ ok: true, state });
  });

  app.delete('/api/greeting-cards/cards/:id', (req, res) => {
    const state = deleteGreetingCard(String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.post('/api/greeting-cards/send-log', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const chRaw = String(body.channel || '');
    const channel =
      chRaw === '圖片下載' || chRaw === '系統分享' || chRaw === '複製祝福文' ? chRaw : 'LINE';
    const state = recordGreetingSendLog({
      contactId: typeof body.contactId === 'string' ? body.contactId : undefined,
      contactName: typeof body.contactName === 'string' ? body.contactName : '親朋好友',
      group: typeof body.group === 'string' ? body.group : '親友群組',
      occasion: typeof body.occasion === 'string' ? body.occasion : '日常問候',
      cardHeadline: typeof body.cardHeadline === 'string' ? body.cardHeadline : '平安順心',
      channel,
      messagePreview: typeof body.messagePreview === 'string' ? body.messagePreview : '',
    });
    res.json({ ok: true, state });
  });

  // Free Photo Library Search + Canvas-Safe Proxy + Custom Blessing Article Composer
  app.get('/api/greeting-cards/search-free-photos', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = Number(req.query.limit) || 12;
    const result = await searchFreeCommonsPhotos(q, limit);
    res.setHeader('Cache-Control', 'no-store');
    res.json(result);
  });

  app.get('/api/greeting-cards/photo-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isAllowedCommonsImageUrl(rawUrl)) {
      res.status(400).json({ ok: false, error: '僅允許代理 Wikimedia 免費公眾圖庫圖片網址。' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'WarmGreetingCardStudio/1.0 (https://commons.wikimedia.org)',
          Accept: 'image/jpeg,image/png,image/webp,*/*',
        },
      });
      clearTimeout(timer);
      if (!upstream.ok) {
        res.status(502).json({ ok: false, error: '無法載入遠端免費圖片。' });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.toLowerCase().startsWith('image/')) {
        res.status(400).json({ ok: false, error: '遠端資源並非有效圖片格式。' });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(Buffer.from(arrayBuf));
    } catch {
      clearTimeout(timer);
      res.status(504).json({ ok: false, error: '載入遠端免費圖片逾時。' });
    }
  });

  app.post('/api/greeting-cards/compose-blessings', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const composed = composeCustomBlessingArticles({
      query: typeof body.query === 'string' ? body.query : '',
      recipient: typeof body.recipient === 'string' ? body.recipient : '',
      tone: typeof body.tone === 'string' ? body.tone : '',
    });
    res.json({ ok: true, ...composed });
  });

  // Family Daily Life Ledger & Household Inventory ERP APIs (Master-Detail · 30-Day Free / NT$100/Month)
  app.get('/api/family-erp/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, state: getFamilyErpState() });
  });

  app.post('/api/family-erp/ledger', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = addFamilyLedgerEntry({
      date: typeof body.date === 'string' ? body.date : undefined,
      direction: body.direction === 'INCOME' ? 'INCOME' : 'EXPENSE',
      categoryCode: typeof body.categoryCode === 'string' ? body.categoryCode : 'EXP-FOOD',
      subItem: typeof body.subItem === 'string' ? body.subItem : '',
      memberId: typeof body.memberId === 'string' ? body.memberId : 'MEM-01',
      accountId: typeof body.accountId === 'string' ? body.accountId : 'ACC-01',
      vendorName: typeof body.vendorName === 'string' ? body.vendorName : '',
      amountNtd: Number(body.amountNtd) || 0,
      paymentRef: typeof body.paymentRef === 'string' ? body.paymentRef : '',
      note: typeof body.note === 'string' ? body.note : '',
      masterRecordId: typeof body.masterRecordId === 'string' ? body.masterRecordId : undefined,
      photoDataUrl: typeof body.photoDataUrl === 'string' ? body.photoDataUrl : undefined,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/category-masters', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = addFamilyCategoryMasterRecord({
      categoryCode: typeof body.categoryCode === 'string' ? body.categoryCode : 'EXP-FOOD',
      direction: body.direction === 'INCOME' ? 'INCOME' : 'EXPENSE',
      title: typeof body.title === 'string' ? body.title : '',
      vendorOrOrg: typeof body.vendorOrOrg === 'string' ? body.vendorOrOrg : '',
      memberId: typeof body.memberId === 'string' ? body.memberId : 'MEM-01',
      defaultAccountId:
        typeof body.defaultAccountId === 'string' ? body.defaultAccountId : 'ACC-01',
      defaultAmountNtd: Number(body.defaultAmountNtd) || 0,
      cycleLabel: typeof body.cycleLabel === 'string' ? body.cycleLabel : '',
      refCode: typeof body.refCode === 'string' ? body.refCode : '',
      note: typeof body.note === 'string' ? body.note : '',
      photoDataUrl: typeof body.photoDataUrl === 'string' ? body.photoDataUrl : undefined,
    });
    res.json({ ok: true, state });
  });

  app.patch('/api/family-erp/category-masters/:id/photo', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = updateFamilyCategoryMasterPhoto(
      String(req.params.id || ''),
      typeof body.photoDataUrl === 'string' ? body.photoDataUrl : ''
    );
    res.json({ ok: true, state });
  });

  app.delete('/api/family-erp/category-masters/:id', (req, res) => {
    const state = deleteFamilyCategoryMasterRecord(String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.delete('/api/family-erp/ledger/:id', (req, res) => {
    const state = deleteFamilyLedgerEntry(String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/inventory/txn', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawType = String(body.txnType || 'IN');
    const txnType = rawType === 'OUT' || rawType === 'ADJUST' ? rawType : 'IN';
    const state = addFamilyInventoryTxn({
      date: typeof body.date === 'string' ? body.date : undefined,
      txnType,
      itemId: typeof body.itemId === 'string' ? body.itemId : '',
      quantity: Number(body.quantity) || 0,
      unitPriceNtd:
        body.unitPriceNtd !== undefined && body.unitPriceNtd !== ''
          ? Number(body.unitPriceNtd)
          : undefined,
      expiryDate: typeof body.expiryDate === 'string' ? body.expiryDate : '',
      memberId: typeof body.memberId === 'string' ? body.memberId : 'MEM-01',
      vendorName: typeof body.vendorName === 'string' ? body.vendorName : '',
      note: typeof body.note === 'string' ? body.note : '',
      syncToLedger: Boolean(body.syncToLedger),
      accountId: typeof body.accountId === 'string' ? body.accountId : 'ACC-01',
    });
    res.json({ ok: true, state });
  });

  app.delete('/api/family-erp/inventory/txn/:id', (req, res) => {
    const state = deleteFamilyInventoryTxn(String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/masters/members', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = addFamilyMemberMaster({
      name: typeof body.name === 'string' ? body.name : '',
      role: typeof body.role === 'string' ? body.role : '',
      monthlyBudgetNtd: Number(body.monthlyBudgetNtd) || 10000,
      note: typeof body.note === 'string' ? body.note : '',
    });
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/masters/accounts', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawType = String(body.accountType || '');
    const accountType =
      rawType === '現金' || rawType === '信用卡' || rawType === '電子支付'
        ? rawType
        : '銀行存款';
    const state = addFamilyAccountMaster({
      name: typeof body.name === 'string' ? body.name : '',
      accountType,
      openingBalanceNtd: Number(body.openingBalanceNtd) || 0,
      note: typeof body.note === 'string' ? body.note : '',
    });
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/masters/items', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawGroup = String(body.groupName || '');
    const groupName =
      rawGroup === '食品生鮮' ||
      rawGroup === '醫療保健' ||
      rawGroup === '居家耗材' ||
      rawGroup === '衣物家電'
        ? rawGroup
        : '日用消耗';
    const state = addFamilyItemMaster({
      name: typeof body.name === 'string' ? body.name : '',
      sku: typeof body.sku === 'string' ? body.sku : '',
      groupName,
      unit: typeof body.unit === 'string' ? body.unit : '個',
      safetyStock: Number(body.safetyStock) || 1,
      defaultUnitPriceNtd: Number(body.defaultUnitPriceNtd) || 100,
      preferredVendor: typeof body.preferredVendor === 'string' ? body.preferredVendor : '',
      storageLocation: typeof body.storageLocation === 'string' ? body.storageLocation : '',
      defaultCategoryCode:
        typeof body.defaultCategoryCode === 'string' ? body.defaultCategoryCode : undefined,
    });
    res.json({ ok: true, state });
  });

  app.delete('/api/family-erp/masters/:kind/:id', (req, res) => {
    const kindRaw = String(req.params.kind || '');
    if (kindRaw !== 'members' && kindRaw !== 'accounts' && kindRaw !== 'items') {
      res.status(400).json({ ok: false, error: '不支援的主檔類型。' });
      return;
    }
    const state = deleteFamilyMaster(kindRaw, String(req.params.id || ''));
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/subscription/activate-trial', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = activateFamilyErpTrial({
      subscriberName: typeof body.subscriberName === 'string' ? body.subscriberName : undefined,
      subscriberPhone: typeof body.subscriberPhone === 'string' ? body.subscriberPhone : undefined,
      subscriberEmail: typeof body.subscriberEmail === 'string' ? body.subscriberEmail : undefined,
    });
    res.json({ ok: true, state });
  });

  app.post('/api/family-erp/subscription/subscribe-monthly', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const state = subscribeFamilyErpMonthly({
      subscriberName: typeof body.subscriberName === 'string' ? body.subscriberName : undefined,
      subscriberPhone: typeof body.subscriberPhone === 'string' ? body.subscriberPhone : undefined,
      subscriberEmail: typeof body.subscriberEmail === 'string' ? body.subscriberEmail : undefined,
      autoRenew: typeof body.autoRenew === 'boolean' ? body.autoRenew : true,
    });
    res.json({ ok: true, state });
  });

  app.options('/api/boardroom/rooms/:roomId', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.get('/api/boardroom/rooms/:roomId', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, ...getPublicBoardroomSummary(String(req.params.roomId || '')) });
  });

  app.get('/api/boardroom/active', requireHqRole, (_req, res) => {
    res.json({ ok: true, rooms: listActiveBoardrooms() });
  });

  app.get('/api/boardroom/archives', (req, res) => {
    const session = getRequestSession(req);
    const isHq = session?.role === 'HQ_STAFF';
    const requestedKey = typeof req.query.companyKey === 'string' ? req.query.companyKey : '';
    const scopeKey = isHq
      ? requestedKey || undefined
      : session?.userId || requestedKey || 'EXEC-DEMO-CORP';
    res.json({
      ok: true,
      archives: executiveBoardroomStore.listArchives(scopeKey, isHq),
    });
  });

  app.post('/api/boardroom/ai-minutes', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkSfuApiRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: 'AI 會議紀要生成過於頻繁，請稍候再試' });
      return;
    }
    const session = getRequestSession(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const roomId = sanitizePublicText(body.roomId, 32) || 'EXEC-ADHOC';
    const companyKey = session?.userId || sanitizePublicText(body.companyKey, 48) || 'EXEC-DEMO-CORP';
    const meetingTitle = sanitizePublicText(body.meetingTitle, 90) || '企業高管策略例會';
    const hostName = sanitizePublicText(body.hostName, 40) || session?.displayName || '會議主席';
    const agenda = Array.isArray(body.agenda)
      ? body.agenda.map((a) => sanitizePublicText(a, 120)).filter(Boolean).slice(0, 12)
      : [];
    const participantNames = Array.isArray(body.participants)
      ? body.participants
          .slice(0, 100)
          .map((p: any) => {
            if (typeof p === 'string') return sanitizePublicText(p, 48);
            const name = sanitizePublicText(p?.displayName, 28);
            const title = sanitizePublicText(p?.title, 20);
            return name ? (title ? `${name}(${title})` : name) : '';
          })
          .filter(Boolean)
      : [hostName];
    const transcript = Array.isArray(body.transcript)
      ? body.transcript
          .slice(0, 400)
          .map((t: any) => ({
            speakerName: sanitizePublicText(t?.speakerName, 40) || '與會主管',
            speakerTitle: sanitizePublicText(t?.speakerTitle, 40) || '',
            roomName: sanitizePublicText(t?.roomName, 48) || '主會議室',
            text: sanitizePublicText(t?.text, 600),
            createdAt: typeof t?.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
          }))
          .filter((t) => t.text.length > 0)
      : [];

    if (transcript.length === 0) {
      res.status(400).json({ ok: false, error: '請先累積至少一則逐字稿或會議發言紀錄，再請 AI 產出高管紀要。' });
      return;
    }

    const breakoutRoomsUsed = Array.from(
      new Set(transcript.map((t) => t.roomName).filter((name) => name && name !== '主會議室'))
    );

    try {
      const minutes = await generateExecutiveMeetingMinutes({
        meetingTitle,
        todayDateIso: new Date().toISOString().slice(0, 10),
        agenda,
        participants: participantNames,
        transcript,
      });

      const archive = executiveBoardroomStore.saveMinutesArchive({
        roomId,
        companyKey,
        meetingTitle,
        hostName,
        heldAt: new Date().toISOString(),
        participantNames,
        breakoutRoomsUsed,
        transcriptCount: transcript.length,
        executiveSummary: minutes.executiveSummary,
        keyDecisions: minutes.keyDecisions,
        breakoutHighlights: minutes.breakoutHighlights,
        actionItems: minutes.actionItems,
        risksAndFollowups: minutes.risksAndFollowups,
        modelUsed: minutes.modelUsed,
      });

      res.json({ ok: true, archive });
    } catch (err: any) {
      res.status(502).json({
        ok: false,
        error: err?.message || 'Gemini AI 會議紀要服務暫時無法使用，請稍後重試。',
      });
    }
  });

  app.post(
    '/api/boardroom/dispatch-todos',
    requireAuth,
    verifyHqMutationOrigin,
    async (req: AuthedRequest, res) => {
      const session = req.erpSession!;
      const body = (req.body || {}) as Record<string, unknown>;
      const requestedMid = sanitizePublicText(body.targetMid, 32).toUpperCase();
      const targetMid = requestedMid || session.userId.toUpperCase();

      if (!canAccessMemberWorkspace(session, targetMid)) {
        res.status(403).json({ ok: false, error: '權限不足：僅能寫入本人或授權企業工作區之 ERP 代辦清單' });
        return;
      }

      const archiveId = sanitizePublicText(body.archiveId, 48);
      const meetingTitle = sanitizePublicText(body.meetingTitle, 80) || '高管 AI 會議決議';
      const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
      if (rawItems.length === 0) {
        res.status(400).json({ ok: false, error: '請至少勾選一項高管決議待辦事項' });
        return;
      }

      const nowIso = new Date().toISOString();
      const createdTodos: Array<Record<string, string>> = [];
      let gasSuccessCount = 0;

      for (let i = 0; i < rawItems.length; i++) {
        const item = rawItems[i] as Record<string, unknown>;
        const actionId = sanitizePublicText(item.id, 48);
        const title = sanitizePublicText(item.title, 100);
        if (!title) continue;
        const owner =
          sanitizePublicText(item.ownerName ?? item.owner, 40) || session.displayName || '專案負責人';
        const dept = sanitizePublicText(item.department, 40) || '管理部';
        const dueDate =
          sanitizePublicText(item.dueDate, 16) ||
          new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
        const priorityRaw = sanitizePublicText(item.priority, 8);
        const priority = priorityRaw === '高' || priorityRaw === '低' ? priorityRaw : '中';
        const detail = sanitizePublicText(item.detail, 400);
        const todoId = `TDT-${Date.now().toString(36).toUpperCase()}-${(i + 1).toString().padStart(2, '0')}`;

        const record: Record<string, string> = {
          ID: todoId,
          狀態: '進行中',
          事項標題: title,
          專案名稱: `[高管例會] ${meetingTitle}`,
          優先級: priority,
          截止日期: dueDate,
          提醒時間: '09:00',
          承辦人: `${owner} (${dept})`,
          結束時間: '',
          詳細說明: detail || `由「${meetingTitle}」AI 會議紀要自動派工`,
          會員MID: targetMid,
          更新時間: nowIso,
        };

        try {
          const saved = serverErpEngine.upsertMemberWorkspaceRecord(targetMid, 'TODO_T', record);
          createdTodos.push(saved as Record<string, string>);
          if (archiveId && actionId) {
            executiveBoardroomStore.markArchiveActionDispatched(archiveId, actionId, todoId);
          }
          const gasOk = await Promise.race([
            forwardErpEventToGas('upsertTodo', {
              memberMid: targetMid,
              todo: saved,
            }).catch(() => false),
            new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1800)),
          ]);
          if (gasOk) gasSuccessCount += 1;
        } catch {
          // Continue dispatching remaining items
        }
      }

      if (createdTodos.length === 0) {
        res.status(400).json({ ok: false, error: '沒有可寫入的有效待辦項目' });
        return;
      }

      res.json({
        ok: true,
        targetMid,
        createdCount: createdTodos.length,
        gasSyncedCount: gasSuccessCount,
        todos: createdTodos,
      });
    }
  );

  // 0-Mall. Public Real-Time Online Live Department Store Counter Directory (merged with live WS presence)
  app.get('/api/mall/booths', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const data = liveMallStore.listBoothsWithLiveStatus();
    res.json({ ok: true, ...data, serverTime: new Date().toISOString() });
  });

  app.post('/api/mall/booths', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '短時間內申請次數過多，請稍後再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const created = liveMallStore.createCustomBooth({
      floorId: body.floorId,
      name: body.name,
      tagline: body.tagline,
      hostName: body.hostName,
      ownerCode: body.ownerCode,
      businessHours: body.businessHours,
      coverKey: body.coverKey,
      signatureTitle: body.signatureTitle,
      signaturePrice: body.signaturePrice,
      signatureNote: body.signatureNote,
    });
    if (!created.ok) {
      res.status(400).json(created);
      return;
    }
    const snapshot = liveMallStore.listBoothsWithLiveStatus();
    res.json({ ok: true, booth: created.booth, ...snapshot });
  });

  app.post('/api/mall/booths/:boothId/reserve', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '送出預約過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = liveMallStore.addReservation(String(req.params.boothId || ''), {
      customerName: body.customerName,
      contactInfo: body.contactInfo,
      topic: body.topic,
      preferredTime: body.preferredTime,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/mall/booths/:boothId/reservations', requireAuth, (req, res) => {
    const reservations = liveMallStore.listReservationsForBooth(String(req.params.boothId || ''));
    res.json({ ok: true, reservations });
  });

  app.patch('/api/mall/booths/:boothId/youtube', requireAuth, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = liveMallStore.updateBoothYouTube(String(req.params.boothId || ''), {
      youtubeUrlOrId: body.youtubeUrlOrId,
      streamTitle: body.streamTitle,
      channelLabel: body.channelLabel,
      enabled: body.enabled,
      clear: body.clear,
    });
    if (!updated.ok) {
      res.status(400).json(updated);
      return;
    }
    const snapshot = liveMallStore.listBoothsWithLiveStatus();
    res.json({
      ok: true,
      youtubeLive: updated.youtubeLive,
      ...snapshot,
      analytics: liveMallStore.getAnalyticsSummary(),
    });
  });

  app.post('/api/mall/booths/:boothId/orders', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '送出訂單過於頻繁，請稍候再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = liveMallStore.recordSalesOrder(String(req.params.boothId || ''), {
      source: body.source,
      itemTitle: body.itemTitle,
      unitPriceNtd: body.unitPriceNtd,
      quantity: body.quantity,
      customerName: body.customerName,
      contactInfo: body.contactInfo,
      referrerCode: body.referrerCode,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    const snapshot = liveMallStore.listBoothsWithLiveStatus();
    res.json({
      ok: true,
      order: result.order,
      ...snapshot,
      analytics: liveMallStore.getAnalyticsSummary(),
    });
  });

  app.get('/api/mall/analytics', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({ ok: true, analytics: liveMallStore.getAnalyticsSummary() });
  });

  app.patch('/api/mall/analytics/config', requireAuth, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    liveMallStore.updateMonetizationConfig({
      platformFeeRatePct: body.platformFeeRatePct,
      hostCommissionRatePct: body.hostCommissionRatePct,
      referrerBonusRatePct: body.referrerBonusRatePct,
      monthlyTargetNtd: body.monthlyTargetNtd,
      targetBonusNtd: body.targetBonusNtd,
      youtubeChannelName: body.youtubeChannelName,
      youtubeSubscribers: body.youtubeSubscribers,
      youtubeWatchHours365d: body.youtubeWatchHours365d,
    });
    res.json({ ok: true, analytics: liveMallStore.getAnalyticsSummary() });
  });

  // 0-Mall-Governance. 3-Gate Contract + Training Exam + HQ Live Supervision Routes
  app.get('/api/mall/training/questions', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({ ok: true, questions: MALL_TRAINING_PUBLIC_QUESTIONS });
  });

  // 0-Live-Tutorials. Interactive Academy + HQ Custom YouTube/MP4 Video Publishing
  app.get('/api/tutorials/videos', (req, res) => {
    const session = getRequestSession(req);
    res.json({
      ok: true,
      videos: liveTutorialStore.listVideos(),
      isHqAdmin: session?.role === 'HQ_STAFF',
    });
  });

  app.post(
    '/api/tutorials/videos',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = liveTutorialStore.createVideo({
        title: body.title,
        category: body.category,
        url: body.url,
        durationLabel: body.durationLabel,
        summary: body.summary,
        pinned: body.pinned,
        publishedBy: req.erpSession?.displayName || '總部教育中心',
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      res.status(201).json({
        ok: true,
        video: result.video,
        videos: liveTutorialStore.listVideos(),
      });
    }
  );

  app.patch(
    '/api/tutorials/videos/:videoId',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = liveTutorialStore.updateVideo(String(req.params.videoId || ''), {
        title: body.title,
        category: body.category,
        url: body.url,
        durationLabel: body.durationLabel,
        summary: body.summary,
        pinned: body.pinned,
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      res.json({
        ok: true,
        video: result.video,
        videos: liveTutorialStore.listVideos(),
      });
    }
  );

  app.delete(
    '/api/tutorials/videos/:videoId',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const result = liveTutorialStore.deleteVideo(String(req.params.videoId || ''));
      if (!result.ok) {
        res.status(404).json(result);
        return;
      }
      res.json({
        ok: true,
        videos: liveTutorialStore.listVideos(),
      });
    }
  );

  app.post('/api/mall/booths/:boothId/contract', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '操作過於頻繁，請稍後再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = liveMallStore.signBoothContract(String(req.params.boothId || ''), {
      signerName: body.signerName,
      businessRef: body.businessRef,
      agreedClauses: body.agreedClauses,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json({ ...result, ...liveMallStore.listBoothsWithLiveStatus() });
  });

  app.post('/api/mall/booths/:boothId/training-exam', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: '作答過於頻繁，請稍後再試' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = liveMallStore.submitTrainingExam(String(req.params.boothId || ''), {
      answers: body.answers,
      completedModules: body.completedModules,
      candidateName: body.candidateName,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json({ ...result, ...liveMallStore.listBoothsWithLiveStatus() });
  });

  app.get('/api/mall/governance/summary', requireHqRole, (_req, res) => {
    res.json({
      ok: true,
      governance: liveMallStore.getGovernanceSummary(),
      subscriptions: liveSubscriptionStore.listAdminOverview(),
    });
  });

  app.post(
    '/api/mall/booths/:boothId/governance/review',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const action =
        body.action === 'approve' ||
        body.action === 'suspend' ||
        body.action === 'certify_training' ||
        body.action === 'restore'
          ? body.action
          : null;
      if (!action) {
        res.status(400).json({ ok: false, error: '無效的總部審核動作' });
        return;
      }
      const boothId = String(req.params.boothId || '');
      const result = liveMallStore.reviewBoothGovernanceByHq(boothId, {
        action,
        actorName: req.erpSession?.displayName || '總部督導',
        note: typeof body.note === 'string' ? body.note : '',
      });
      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      if (action === 'suspend') {
        const booth = liveMallStore.getBoothById(boothId);
        if (booth?.isLive) {
          forceEndLiveRoomByHq(
            booth.roomId,
            typeof body.note === 'string' && body.note.trim()
              ? body.note.trim()
              : '專櫃已被總部暫停開播權限',
            req.erpSession?.displayName || '總部督導'
          );
        }
      }
      res.json({
        ...result,
        governance: liveMallStore.getGovernanceSummary(),
        ...liveMallStore.listBoothsWithLiveStatus(),
      });
    }
  );

  app.post(
    '/api/mall/booths/:boothId/supervise/warn',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const message =
        typeof body.message === 'string' && body.message.trim()
          ? body.message.trim()
          : '請遵守雲端星光百貨直播規範，切勿誇大商品療效或引導私下交易。';
      const actor = req.erpSession?.displayName || '總部督導';
      const recRes = liveMallStore.recordSupervisionEvent(
        String(req.params.boothId || ''),
        'hq_warning',
        actor,
        message,
        false
      );
      if (!recRes.ok) {
        res.status(400).json(recRes);
        return;
      }
      const wsRes = sendHqWarningToLiveRoom(recRes.booth.roomId, message, actor);
      res.json({
        ok: true,
        deliveredLive: wsRes.ok,
        governance: liveMallStore.getGovernanceSummary(),
        ...liveMallStore.listBoothsWithLiveStatus(),
      });
    }
  );

  app.post(
    '/api/mall/booths/:boothId/supervise/force-end',
    requireHqRole,
    verifyHqMutationOrigin,
    (req: AuthedRequest, res) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim()
          : '違反雲端星光百貨直播合規條款，總部督導處立即強制結束本場直播。';
      const suspendBooth = Boolean(body.suspendBooth);
      const actor = req.erpSession?.displayName || '總部督導';
      const recRes = liveMallStore.recordSupervisionEvent(
        String(req.params.boothId || ''),
        'hq_force_end',
        actor,
        reason,
        suspendBooth
      );
      if (!recRes.ok) {
        res.status(400).json(recRes);
        return;
      }
      const ended = forceEndLiveRoomByHq(recRes.booth.roomId, reason, actor);
      res.json({
        ok: true,
        wasLive: ended.wasLive,
        suspended: suspendBooth,
        governance: liveMallStore.getGovernanceSummary(),
        ...liveMallStore.listBoothsWithLiveStatus(),
      });
    }
  );

  // 0. Public Unauthenticated Onboarding Routes (Strict Input Validation + Rate Limit, Zero PII Leakage)
  app.get('/api/public/sponsor-info', (req, res) => {
    const rawSponsor = typeof req.query.sponsor === 'string' ? req.query.sponsor : '';
    const info = serverErpEngine.getPublicSponsorInfo(sanitizePublicText(rawSponsor, 24));
    res.json({ ok: true, ...info });
  });

  app.post('/api/public/register', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPublicRegisterRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: '短時間內送出次數過多，請稍候 10 分鐘再試或聯繫您的推薦人協助。',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizePublicText(body.name, 50);
    const phone = sanitizePublicText(body.phone, 20);
    const tel = sanitizePublicText(body.tel, 25);
    const line = sanitizePublicText(body.line, 50);
    const email = sanitizePublicText(body.email, 100);
    const address = sanitizePublicText(body.address, 150);
    const idNumberMasked = sanitizePublicText(body.idNumberMasked, 20);
    const rawSponsor = sanitizePublicText(body.sponsorMid, 24).toUpperCase();
    const storeId = sanitizePublicText(body.storeId, 30) || 'S-TAIPEI-01';
    const centerId = sanitizePublicText(body.centerId, 30) || 'EDU-GLOBAL-01';
    const activateBookingSystem = body.activateBookingSystem !== false;

    if (!name || name.length < 1) {
      res.status(400).json({ ok: false, error: '請填寫您的真實姓名' });
      return;
    }
    const phoneDigits = phone.replace(/[\s\-+()]/g, '');
    if (!phoneDigits || !/^\d{8,15}$/.test(phoneDigits)) {
      res.status(400).json({ ok: false, error: '請輸入正確的手機號碼（例如 0912345678）' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Email 格式不正確，請重新確認或留空' });
      return;
    }

    const sponsorInfo = serverErpEngine.getPublicSponsorInfo(rawSponsor);

    try {
      const result = serverErpEngine.registerNewMember({
        name,
        phone,
        tel,
        line,
        email,
        address,
        idNumberMasked,
        sponsorMid: sponsorInfo.sponsorMid,
        storeId,
        centerId,
        discussionContent: `公開掃碼自助入會開通 AI 軟體 1+1（推薦人：${sponsorInfo.sponsorMid}）`,
        nextStepPlan: '使用核發的會員編號登入個人工作台，開始 30 天免費體驗',
        activateBookingSystem,
      });

      void forwardErpEventToGas('register', {
        mid: result.member.mid,
        name: result.member.name,
        phone: result.member.phone,
        tel: result.member.tel,
        line: result.member.line,
        email: result.member.email,
        address: result.member.address,
        photoUrl: result.member.photoUrl,
        idNumberMasked: result.member.idNumberMasked,
        sponsorMid: result.member.sponsorMid,
        storeId: result.member.storeId,
        centerId: result.member.centerId,
        registeredAt: result.member.registeredAt,
        trialExpiresAt: result.member.trialExpiresAt,
        monolineNodeId: result.monolineNode?.nodeId || result.member.monolineNodeId,
        monolineParentId: result.monolineNode?.parentId,
        monolineDepth: result.monolineNode?.depth,
        binaryNodeId: result.binaryNode?.nodeId || result.member.binaryNodeId,
        binaryParentId: result.binaryNode?.parentId,
        binaryPosition: result.binaryNode?.placementPosition,
        binaryDepth: result.binaryNode?.depth,
        contactId: result.contact?.id || result.member.contactId,
        trackingId: result.contactTracking?.id,
        discussionContent: result.contactTracking?.discussionContent,
        nextStepPlan: result.contactTracking?.nextStepPlan,
      });

      res.json({
        ok: true,
        registration: {
          mid: result.member.mid,
          name: result.member.name,
          phone: result.member.phone,
          sponsorMid: result.member.sponsorMid,
          monolineNodeId: result.monolineNode.nodeId,
          binaryNodeId: result.binaryNode.nodeId,
          trialExpiresAt: result.member.trialExpiresAt,
          bookingLicenseId: result.bookingProfile?.licenseId || null,
        },
        message: '恭喜您完成開通！系統已核發您的專屬會員編號與 1+1 AI 軟體 30 天體驗資格。',
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '入會開通處理失敗，請稍後再試' });
    }
  });

  // 1. Server-side Confidential Authentication
  app.post('/api/auth/login', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ success: false, error: '嘗試登入次數過多，請稍後再試' });
      return;
    }

    const { role, identifier, passcode } = (req.body || {}) as {
      role?: UserRole;
      identifier?: string;
      passcode?: string;
    };

    if (!role || !['HQ_STAFF', 'MEMBER', 'STORE', 'CENTER'].includes(role)) {
      res.status(400).json({ success: false, error: '無效的身分角色' });
      return;
    }
    if (!identifier || !identifier.trim()) {
      res.status(400).json({ success: false, error: '請輸入帳號 / 專屬編號' });
      return;
    }
    if (!passcode || !passcode.trim()) {
      res.status(401).json({ success: false, error: '請輸入安全驗證密碼' });
      return;
    }

    // Enforce strict server-side scrypt passcode verification for ALL roles first
    if (!verifyRolePasscode(role, passcode.trim())) {
      res.status(401).json({
        success: false,
        error: '帳號或安全驗證密碼不正確',
      });
      return;
    }

    await ensureHydratedBeforeRead();

    const authResult = serverErpEngine.authenticateRole(role, identifier.trim(), passcode.trim());
    if (!authResult.success || !authResult.session) {
      res.status(401).json({
        success: false,
        error: authResult.error || '帳號或安全密碼驗證失敗',
      });
      return;
    }

    setSessionCookie(req, res, authResult.session);
    const ephemeralToken = signSessionToken(authResult.session);
    const bootstrap = serverErpEngine.getScopedBootstrap(authResult.session);
    res.json({
      success: true,
      session: authResult.session,
      ephemeralToken,
      bootstrap,
    });
  });

  // 2. Restore Authenticated Session + Role-Scoped Data
  app.get('/api/auth/session', async (req, res) => {
    const session = getRequestSession(req);
    if (!session) {
      res.json({ authenticated: false, session: null, bootstrap: null });
      return;
    }

    const requestedPortalRole =
      typeof req.query.portalRole === 'string' ? req.query.portalRole : null;
    if (requestedPortalRole && requestedPortalRole !== session.role) {
      // Strict role isolation across dedicated portal URLs
      res.json({ authenticated: false, session: null, bootstrap: null });
      return;
    }

    await ensureHydratedBeforeRead();

    const bootstrap = serverErpEngine.getScopedBootstrap(session);
    res.json({
      authenticated: true,
      session,
      bootstrap,
    });
  });

  // 3. Logout
  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  // 3b. Issue Scoped Signed QR Quick-Login Token for Authenticated Member/Store/Center/HQ
  app.get('/api/auth/qr-pass', requireAuth, (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const qrToken = signQrLoginToken(session);
    res.json({
      ok: true,
      qrToken,
      role: session.role,
      userId: session.userId,
      expiresInDays: 30,
    });
  });

  // 3c. Verify Scanned QR Quick-Login Token and Establish Authenticated Session
  app.post('/api/auth/qr-login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ success: false, error: '嘗試驗證次數過多，請稍後再試' });
      return;
    }

    const { qrToken, expectedRole } = (req.body || {}) as {
      qrToken?: string;
      expectedRole?: UserRole | null;
    };

    const verified = verifyQrLoginToken(qrToken);
    if (!verified) {
      res.status(401).json({
        success: false,
        error: 'QR Code 快速登入憑證無效或已過期，請重新產製專屬憑證或改用密碼登入',
      });
      return;
    }

    if (expectedRole && expectedRole !== verified.role) {
      res.status(403).json({
        success: false,
        error: '身分隔離限制：此 QR Code 所屬身分與目前登入入口不符',
      });
      return;
    }

    const authResult = serverErpEngine.authenticateRole(verified.role, verified.userId);
    if (!authResult.success || !authResult.session) {
      res.status(401).json({
        success: false,
        error: authResult.error || '無法識別對應的會員或服務帳號',
      });
      return;
    }

    setSessionCookie(req, res, authResult.session);
    const ephemeralToken = signSessionToken(authResult.session);
    const bootstrap = serverErpEngine.getScopedBootstrap(authResult.session);
    res.json({
      success: true,
      session: authResult.session,
      ephemeralToken,
      bootstrap,
    });
  });

  // 4. HQ-Only Trade Secret Endpoint: Apps Script Source Code & Schema Docs
  app.get('/api/hq/gas-code', requireHqRole, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Export-Version', 'v4.0');
    res.json({
      code: GOOGLE_APPS_SCRIPT_CODE,
      schemaDocs: GOOGLE_SHEETS_SCHEMA_DOCS,
      version: 'v4.0',
    });
  });

  // 4a. HQ-Only Full Project Source ZIP Export (Includes ONLY latest Code-v4.0.gs; excludes old archives, secrets, node_modules, dist)
  app.get('/api/hq/download-project-zip', requireHqRole, (_req, res) => {
    try {
      const { buffer, fileCount } = buildProjectSourceZip(process.cwd(), [
        { relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE },
      ]);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="erp-saas-system-v4.0.zip"');
      res.setHeader('X-Export-Version', 'v4.0');
      res.setHeader('X-Exported-File-Count', String(fileCount));
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '產生專案壓縮檔失敗' });
    }
  });

  // 4a-1a. HQ-Only Live ZIP Archive Summary (exact real-time file counts for Part 1/2/3 & Full ZIP)
  app.get('/api/hq/download-zip-summary', requireHqRole, (_req, res) => {
    try {
      const summary = getProjectZipSummary(process.cwd(), [
        { relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE },
      ]);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.json({ ok: true, version: 'v4.0', ...summary });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '讀取壓縮檔清單失敗' });
    }
  });

  // 4a-1b. HQ-Only GitHub Web Upload Split ZIPs (Strictly < 100 files per archive: Part 1 / Part 2 / Part 3)
  app.get('/api/hq/download-github-part/:part', requireHqRole, (req, res) => {
    try {
      const partNum: 1 | 2 | 3 =
        req.params.part === '3' ? 3 : req.params.part === '2' ? 2 : 1;
      const { buffer, fileCount } = buildGitHubWebPartZip(
        partNum,
        process.cwd(),
        partNum === 1 ? [{ relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE }] : []
      );
      const filename =
        partNum === 1
          ? 'github-part1-core-v4.0.zip'
          : partNum === 2
            ? 'github-part2-modules-v4.0.zip'
            : 'github-part3-images-v4.0.zip';
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Export-Version', 'v4.0');
      res.setHeader('X-Exported-File-Count', String(fileCount));
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '產生 GitHub 分批壓縮檔失敗' });
    }
  });

  // 4a-1c. HQ-Only Chunked Large-Archive Download (4 MiB/chunk — bypasses Cloud Run 32 MiB HTTP/1.1 response limit & resilient across instances)
  const HQ_ARCHIVE_CHUNK_SIZE = 4 * 1024 * 1024;
  const HQ_ARCHIVE_TTL_MS = 600_000;
  const HQ_DIRECT_TICKET_SECRET = crypto
    .createHash('sha256')
    .update(process.env.SESSION_SECRET || process.env.HQ_STAFF_PASSCODE || 'erp-hq-dl-ticket-v4')
    .digest();

  const hqArchiveCache = new Map<
    string,
    {
      buffer: Buffer;
      filename: string;
      fileCount: number;
      userId: string;
      kind: string;
      createdAt: number;
    }
  >();

  function buildHqArchiveByKind(kindRaw: string): {
    buffer: Buffer;
    fileCount: number;
    filename: string;
    contentType: string;
    kind: string;
  } {
    const kind = String(kindRaw || 'full').trim().toLowerCase();
    if (kind === 'gas') {
      const buffer = Buffer.from(GOOGLE_APPS_SCRIPT_CODE, 'utf8');
      return {
        buffer,
        fileCount: 1,
        filename: 'Code-v4.0.gs',
        contentType: 'text/plain; charset=utf-8',
        kind: 'gas',
      };
    }
    if (kind === 'codeonly') {
      const built = buildCodeOnlySourceZip(process.cwd(), [
        { relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE },
      ]);
      return {
        ...built,
        filename: 'erp-saas-code-only-v4.0.zip',
        contentType: 'application/zip',
        kind: 'codeonly',
      };
    }
    if (kind === 'part1') {
      const built = buildGitHubWebPartZip(1, process.cwd(), [
        { relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE },
      ]);
      return {
        ...built,
        filename: 'github-part1-core-v4.0.zip',
        contentType: 'application/zip',
        kind: 'part1',
      };
    }
    if (kind === 'part2') {
      const built = buildGitHubWebPartZip(2, process.cwd(), []);
      return {
        ...built,
        filename: 'github-part2-modules-v4.0.zip',
        contentType: 'application/zip',
        kind: 'part2',
      };
    }
    if (kind === 'part3a') {
      const built = buildGitHubWebPart3HalfZip('a', process.cwd());
      return {
        ...built,
        filename: 'github-part3a-images-v4.0.zip',
        contentType: 'application/zip',
        kind: 'part3a',
      };
    }
    if (kind === 'part3b') {
      const built = buildGitHubWebPart3HalfZip('b', process.cwd());
      return {
        ...built,
        filename: 'github-part3b-images-v4.0.zip',
        contentType: 'application/zip',
        kind: 'part3b',
      };
    }
    if (kind === 'part3') {
      const built = buildGitHubWebPartZip(3, process.cwd(), []);
      return {
        ...built,
        filename: 'github-part3-images-v4.0.zip',
        contentType: 'application/zip',
        kind: 'part3',
      };
    }
    if (kind === 'breakfast') {
      const built = buildStandaloneBreakfastPosZip(process.cwd());
      return {
        ...built,
        filename: 'breakfast-pos-standalone-template.zip',
        contentType: 'application/zip',
        kind: 'breakfast',
      };
    }
    const built = buildProjectSourceZip(process.cwd(), [
      { relPath: 'Code-v4.0.gs', content: GOOGLE_APPS_SCRIPT_CODE },
    ]);
    return {
      ...built,
      filename: 'erp-saas-system-v4.0.zip',
      contentType: 'application/zip',
      kind: 'full',
    };
  }

  function signHqDownloadTicket(kind: string, userId: string): string {
    const payload = Buffer.from(
      JSON.stringify({ kind, userId, exp: Date.now() + 15 * 60_000 }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', HQ_DIRECT_TICKET_SECRET)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyHqDownloadTicket(ticket: string): { kind: string; userId: string } | null {
    const parts = String(ticket || '').split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', HQ_DIRECT_TICKET_SECRET)
      .update(payload)
      .digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        kind?: string;
        userId?: string;
        exp?: number;
      };
      if (!parsed.kind || !parsed.exp || Date.now() > parsed.exp) return null;
      return { kind: parsed.kind, userId: parsed.userId || 'HQ' };
    } catch {
      return null;
    }
  }

  function pruneHqArchiveCache(): void {
    const now = Date.now();
    for (const [key, item] of hqArchiveCache.entries()) {
      if (now - item.createdAt > HQ_ARCHIVE_TTL_MS) {
        hqArchiveCache.delete(key);
      }
    }
    while (hqArchiveCache.size > 6) {
      const oldestKey = hqArchiveCache.keys().next().value;
      if (!oldestKey) break;
      hqArchiveCache.delete(oldestKey);
    }
  }

  const DIRECT_TICKET_KINDS = new Set([
    'codeonly',
    'part1',
    'part2',
    'part3a',
    'part3b',
    'gas',
    'breakfast',
  ]);

  app.post('/api/hq/download-ticket', requireHqRole, (req, res) => {
    try {
      const session = getRequestSession(req);
      const kind = String(req.body?.kind || 'codeonly').trim().toLowerCase();
      if (!DIRECT_TICKET_KINDS.has(kind)) {
        res.status(400).json({ ok: false, error: '此檔案大於 32MB，請改下載「純代碼整包」或 Part 3A / Part 3B' });
        return;
      }
      const ticket = signHqDownloadTicket(kind, session?.userId || 'HQ');
      const filename =
        kind === 'gas'
          ? 'Code-v4.0.gs'
          : kind === 'codeonly'
            ? 'erp-saas-code-only-v4.0.zip'
            : kind === 'part1'
              ? 'github-part1-core-v4.0.zip'
              : kind === 'part2'
                ? 'github-part2-modules-v4.0.zip'
                : kind === 'part3a'
                  ? 'github-part3a-images-v4.0.zip'
                  : kind === 'part3b'
                    ? 'github-part3b-images-v4.0.zip'
                    : 'breakfast-pos-standalone-template.zip';
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.json({
        ok: true,
        directUrl: `/api/hq/direct-download/${encodeURIComponent(ticket)}`,
        filename,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '產生直接下載連結失敗' });
    }
  });

  app.get('/api/hq/direct-download/:ticket', (req, res) => {
    try {
      const verified = verifyHqDownloadTicket(String(req.params.ticket || ''));
      if (!verified) {
        res.status(403).send('下載連結已過期或無效，請回系統重新點擊下載按鈕。');
        return;
      }
      const built = buildHqArchiveByKind(verified.kind);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', built.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${built.filename}"`);
      res.setHeader('X-Export-Version', 'v4.0');
      res.setHeader('X-Exported-File-Count', String(built.fileCount));
      res.setHeader('Content-Length', String(built.buffer.length));
      res.send(built.buffer);
    } catch (err: any) {
      res.status(500).send(err?.message || '產生下載檔案失敗');
    }
  });

  app.post('/api/hq/download-archive-init', requireHqRole, (req, res) => {
    try {
      pruneHqArchiveCache();
      const session = getRequestSession(req);
      const built = buildHqArchiveByKind(String(req.body?.kind || 'full'));
      const userId = session?.userId || 'HQ';

      const token = crypto.randomBytes(16).toString('hex');
      hqArchiveCache.set(token, {
        buffer: built.buffer,
        filename: built.filename,
        fileCount: built.fileCount,
        userId,
        kind: built.kind,
        createdAt: Date.now(),
      });
      pruneHqArchiveCache();

      const totalBytes = built.buffer.length;
      const totalChunks = Math.max(1, Math.ceil(totalBytes / HQ_ARCHIVE_CHUNK_SIZE));
      const directUrl =
        totalBytes <= 24 * 1024 * 1024 && DIRECT_TICKET_KINDS.has(built.kind)
          ? `/api/hq/direct-download/${encodeURIComponent(signHqDownloadTicket(built.kind, userId))}`
          : undefined;

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.json({
        ok: true,
        token,
        kind: built.kind,
        filename: built.filename,
        fileCount: built.fileCount,
        totalBytes,
        chunkSize: HQ_ARCHIVE_CHUNK_SIZE,
        totalChunks,
        directUrl,
        version: 'v4.0',
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '初始化壓縮檔分片下載失敗' });
    }
  });

  app.get('/api/hq/download-archive-chunk/:token/:index', requireHqRole, (req, res) => {
    try {
      pruneHqArchiveCache();
      const session = getRequestSession(req);
      const token = String(req.params.token || '').trim();
      const chunkIndex = Number(req.params.index);
      const userId = session?.userId || 'HQ';
      let entry = hqArchiveCache.get(token);

      // Multi-instance Cloud Run resilience: if this container does not hold the in-memory token yet, rebuild deterministically from ?kind=
      const fallbackKind = typeof req.query.kind === 'string' ? req.query.kind.trim().toLowerCase() : '';
      if (
        !entry &&
        fallbackKind &&
        ['full', 'codeonly', 'part1', 'part2', 'part3', 'part3a', 'part3b', 'breakfast'].includes(fallbackKind)
      ) {
        const rebuilt = buildHqArchiveByKind(fallbackKind);
        entry = {
          buffer: rebuilt.buffer,
          filename: rebuilt.filename,
          fileCount: rebuilt.fileCount,
          userId,
          kind: rebuilt.kind,
          createdAt: Date.now(),
        };
        hqArchiveCache.set(token, entry);
      }

      if (!entry || entry.userId !== userId) {
        res.status(404).json({ ok: false, error: '下載工作階段已逾時，請重新點擊下載按鈕' });
        return;
      }

      const totalChunks = Math.max(1, Math.ceil(entry.buffer.length / HQ_ARCHIVE_CHUNK_SIZE));
      if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= totalChunks) {
        res.status(400).json({ ok: false, error: '無效的分片索引' });
        return;
      }

      const start = chunkIndex * HQ_ARCHIVE_CHUNK_SIZE;
      const end = Math.min(entry.buffer.length, start + HQ_ARCHIVE_CHUNK_SIZE);
      const slice = entry.buffer.subarray(start, end);

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(slice.length));
      res.setHeader('X-Chunk-Index', String(chunkIndex));
      res.setHeader('X-Total-Chunks', String(totalChunks));
      res.send(slice);

      if (chunkIndex === totalChunks - 1) {
        setTimeout(() => {
          hqArchiveCache.delete(token);
        }, 30_000);
      }
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '讀取壓縮檔分片失敗' });
    }
  });

  // 4a-2. HQ-Only Direct Download of Latest Code-v4.0.gs
  app.get('/api/hq/download-gas-code', requireHqRole, (_req, res) => {
    try {
      const buf = Buffer.from(GOOGLE_APPS_SCRIPT_CODE, 'utf8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="Code-v4.0.gs"');
      res.setHeader('X-Export-Version', 'v4.0');
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '產生最新 Code-v4.0.gs 失敗' });
    }
  });

  // 4a-3. HQ-Only Standalone Breakfast POS Custom Template Project ZIP Export
  app.get('/api/hq/download-breakfast-pos-zip', requireHqRole, (_req, res) => {
    try {
      const { buffer, fileCount } = buildStandaloneBreakfastPosZip(process.cwd());
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="breakfast-pos-standalone-template.zip"'
      );
      res.setHeader('X-Exported-File-Count', String(fileCount));
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '產生獨立早餐店 POS 樣本壓縮檔失敗' });
    }
  });

  // 4a-4. Breakfast POS Master Initial Default (Public Read for Fresh Member Boot + HQ Write to Override Initial Values)
  app.get('/api/breakfast-pos/master-default', (_req, res) => {
    try {
      const template = loadBreakfastMasterTemplate(process.cwd());
      res.json({ ok: true, template });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '讀取早餐店開機初始值失敗' });
    }
  });

  app.post('/api/hq/breakfast-pos/master-default', requireHqRole, (req, res) => {
    try {
      const result = saveBreakfastMasterTemplate(req.body?.template ?? req.body, process.cwd());
      if (!result.ok) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }
      res.json({
        ok: true,
        template: result.snapshot,
        bakedToSource: result.bakedToSource,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || '儲存早餐店開機初始值失敗' });
    }
  });

  // 4b. HQ-Only Server-to-GAS /exec Bidirectional Bridge Config & Live Ping
  app.get('/api/hq/gas-bridge', requireHqRole, (_req, res) => {
    res.json({ ok: true, state: getGasBridgeState() });
  });

  app.post('/api/hq/gas-bridge', requireHqRole, async (req: AuthedRequest, res) => {
    const { gasWebAppUrl, autoSyncEnabled, testPing, hydrateNow } = (req.body || {}) as {
      gasWebAppUrl?: string;
      autoSyncEnabled?: boolean;
      testPing?: boolean;
      hydrateNow?: boolean;
    };
    const updated = updateGasBridgeConfig({ gasWebAppUrl, autoSyncEnabled });
    if (!updated.ok) {
      res.status(400).json({ ok: false, error: updated.error, state: updated.state });
      return;
    }
    const pingResult = testPing ? await pingGasBridge() : null;
    const hydrationResult = hydrateNow ? await hydrateEngineFromGas('manual') : null;
    const bootstrap =
      hydrateNow && req.erpSession
        ? serverErpEngine.getScopedBootstrap(req.erpSession)
        : undefined;
    res.json({
      ok: true,
      state: getGasBridgeState(),
      pingResult,
      hydrationResult,
      bootstrap,
    });
  });

  // 4c. HQ Super Admin Database Direct Editor Routes (Strict HQ RBAC + Origin Guard + Audit Trail + GAS Writeback)
  app.get('/api/hq/db/overview', requireHqRole, (_req, res) => {
    const overview = serverErpEngine.getHqDbOverview();
    res.json({
      ok: true,
      ...overview,
      gasBridge: getGasBridgeState(),
    });
  });

  app.patch('/api/hq/db/member/:mid', requireHqRole, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = String(req.params.mid || '').trim().toUpperCase();
    try {
      const { member, auditEntry } = serverErpEngine.hqUpdateMember(
        targetMid,
        (req.body || {}) as Record<string, unknown>,
        { userId: session.userId, displayName: session.displayName }
      );
      const gasSync = await sendHqDbMutationToGas('hqUpdateMember', {
        mid: member.mid,
        name: member.name,
        phone: member.phone,
        idNumberMasked: member.idNumberMasked,
        sponsorMid: member.sponsorMid,
        storeId: member.storeId,
        centerId: member.centerId,
        trialExpiresAt: member.trialExpiresAt,
        accumulatedRentAmount: member.accumulatedRentAmount,
        tel: member.tel,
        line: member.line,
        email: member.email,
        address: member.address,
      });
      serverErpEngine.updateAuditLogGasSync(auditEntry.id, gasSync.ok, gasSync.message);
      const overview = serverErpEngine.getHqDbOverview();
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        member,
        gasSync,
        overview,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '修改會員資料失敗' });
    }
  });

  // 4c-2. Member Breakfast Shop System Approval Status & Application (Strictly scoped to authenticated MEMBER self)
  app.get('/api/member/breakfast-system/status', requireAuth, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    await ensureHydratedBeforeRead();
    if (session.role === 'HQ_STAFF') {
      res.json({
        ok: true,
        status: 'APPROVED',
        shopName: '',
        bootstrap: serverErpEngine.getScopedBootstrap(session),
      });
      return;
    }
    if (session.role !== 'MEMBER') {
      res.status(403).json({ ok: false, error: '僅限會員與總部帳號查詢早餐店系統核定狀態' });
      return;
    }
    const member = serverErpEngine.getMemberById(session.userId);
    if (!member) {
      res.status(404).json({ ok: false, error: '找不到會員資料' });
      return;
    }
    const nowMs = Date.now();
    const expMs = member.breakfastExpiresAt ? new Date(member.breakfastExpiresAt).getTime() : 0;
    const isExpired = Boolean(expMs && expMs <= nowMs);
    const isTrial = Boolean(member.breakfastIsTrial || member.breakfastPlanCode === 'TRIAL_30D');
    const trialUsed = Boolean(
      member.breakfastTrialUsed || member.breakfastTrialStartedAt || member.breakfastPlanCode === 'TRIAL_30D'
    );
    const hasActiveAccess = member.breakfastSystemStatus === 'APPROVED' && !isExpired;
    res.json({
      ok: true,
      status: member.breakfastSystemStatus || 'NONE',
      shopName: member.breakfastShopName || '',
      planCode: member.breakfastPlanCode || null,
      planAmountNtd: member.breakfastPlanAmountNtd ?? null,
      paymentMethod: member.breakfastPaymentMethod || null,
      paymentRef: member.breakfastPaymentRef || '',
      orderId: member.breakfastOrderId || null,
      expiresAt: member.breakfastExpiresAt || null,
      renewalPending: Boolean(member.breakfastRenewalPending),
      isTrial,
      trialUsed,
      trialStartedAt: member.breakfastTrialStartedAt || null,
      isExpired,
      hasActiveAccess,
      appliedAt: member.breakfastAppliedAt || null,
      approvedAt: member.breakfastApprovedAt || null,
      approvedBy: member.breakfastApprovedBy || null,
      note: member.breakfastApprovalNote || '',
      bootstrap: serverErpEngine.getScopedBootstrap(session),
    });
  });

  app.post('/api/member/breakfast-system/start-trial', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    if (session.role !== 'MEMBER') {
      res.status(403).json({ ok: false, error: '此免費體驗開通端點僅限已登入會員本人使用' });
      return;
    }
    await ensureHydratedBeforeRead();
    try {
      const body = (req.body || {}) as { shopName?: unknown };
      const { member, alreadyActive, trialStarted } = serverErpEngine.memberStartBreakfastTrial(
        session.userId,
        { shopName: body.shopName }
      );
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        alreadyActive,
        trialStarted,
        status: member.breakfastSystemStatus || 'APPROVED',
        isTrial: Boolean(member.breakfastIsTrial || member.breakfastPlanCode === 'TRIAL_30D'),
        trialUsed: true,
        trialStartedAt: member.breakfastTrialStartedAt || null,
        expiresAt: member.breakfastExpiresAt || null,
        hasActiveAccess: true,
        member,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '無法開通 30 天免費體驗' });
    }
  });

  app.post('/api/member/breakfast-system/apply', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    if (session.role !== 'MEMBER') {
      res.status(403).json({ ok: false, error: '此申請端點僅限已登入會員本人送出' });
      return;
    }
    await ensureHydratedBeforeRead();
    try {
      const body = (req.body || {}) as {
        shopName?: unknown;
        planCode?: unknown;
        paymentMethod?: unknown;
        paymentRef?: unknown;
        note?: unknown;
        isRenewal?: unknown;
      };
      const { member, alreadyApproved, renewalSubmitted } =
        serverErpEngine.memberApplyBreakfastSystem(session.userId, {
          shopName: body.shopName,
          planCode: body.planCode,
          paymentMethod: body.paymentMethod,
          paymentRef: body.paymentRef,
          note: body.note,
          isRenewal: body.isRenewal,
        });
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        alreadyApproved,
        renewalSubmitted,
        status: member.breakfastSystemStatus || 'PENDING',
        member,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '送出早餐店系統核定申請失敗' });
    }
  });

  // 4c-3. HQ-Only Member Breakfast Shop System Approval / Revocation Endpoint
  app.post('/api/hq/breakfast-approvals/:mid', requireHqRole, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = String(req.params.mid || '').trim().toUpperCase();
    await ensureHydratedBeforeRead();
    try {
      const body = (req.body || {}) as {
        status?: unknown;
        shopName?: unknown;
        planCode?: unknown;
        paymentRef?: unknown;
        note?: unknown;
      };
      const { member } = serverErpEngine.hqSetMemberBreakfastApproval(
        targetMid,
        {
          status: body.status,
          shopName: body.shopName,
          planCode: body.planCode,
          paymentRef: body.paymentRef,
          note: body.note,
        },
        { userId: session.userId, displayName: session.displayName }
      );
      const overview = serverErpEngine.getHqDbOverview();
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        member,
        overview,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '更新會員早餐店系統核定狀態失敗' });
    }
  });

  app.delete('/api/hq/db/member/:mid', requireHqRole, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = String(req.params.mid || '').trim().toUpperCase();
    const deleteLinkedNodes =
      req.query.deleteLinkedNodes === 'true' || Boolean((req.body || {}).deleteLinkedNodes);
    try {
      const deleted = serverErpEngine.hqDeleteMember(
        targetMid,
        { deleteLinkedNodes },
        { userId: session.userId, displayName: session.displayName }
      );
      const gasSync = await sendHqDbMutationToGas('hqDeleteMember', {
        mid: deleted.deletedMid,
        deleteLinkedNodes,
        deletedMonolineIds: deleted.deletedMonolineIds,
        deletedBinaryIds: deleted.deletedBinaryIds,
      });
      serverErpEngine.updateAuditLogGasSync(deleted.auditEntry.id, gasSync.ok, gasSync.message);
      const overview = serverErpEngine.getHqDbOverview();
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        deleted,
        gasSync,
        overview,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '刪除會員資料失敗' });
    }
  });

  app.patch('/api/hq/db/node/:track/:nodeId', requireHqRole, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const rawTrack = String(req.params.track || '').trim().toUpperCase();
    if (rawTrack !== 'MONOLINE' && rawTrack !== 'BINARY') {
      res.status(400).json({ ok: false, error: '無效的軌道類型（僅支援 MONOLINE 或 BINARY）' });
      return;
    }
    const targetNodeId = String(req.params.nodeId || '').trim().toUpperCase();
    try {
      const { node, auditEntry } = serverErpEngine.hqUpdateNode(
        rawTrack,
        targetNodeId,
        (req.body || {}) as Record<string, unknown>,
        { userId: session.userId, displayName: session.displayName }
      );
      const gasSync = await sendHqDbMutationToGas('hqUpdateNode', {
        track: rawTrack,
        nodeId: node.nodeId,
        name: node.name,
        status: node.status,
        sponsorMid: node.sponsorMid,
        trialExpiresAt: node.trialExpiresAt,
        totalEarnings: node.totalEarnings,
        hqPermanentLocked: node.hqPermanentLocked,
      });
      serverErpEngine.updateAuditLogGasSync(auditEntry.id, gasSync.ok, gasSync.message);
      const overview = serverErpEngine.getHqDbOverview();
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        node,
        gasSync,
        overview,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '修改節點資料失敗' });
    }
  });

  app.delete('/api/hq/db/node/:track/:nodeId', requireHqRole, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const rawTrack = String(req.params.track || '').trim().toUpperCase();
    if (rawTrack !== 'MONOLINE' && rawTrack !== 'BINARY') {
      res.status(400).json({ ok: false, error: '無效的軌道類型（僅支援 MONOLINE 或 BINARY）' });
      return;
    }
    const targetNodeId = String(req.params.nodeId || '').trim().toUpperCase();
    try {
      const deleted = serverErpEngine.hqDeleteNode(
        rawTrack,
        targetNodeId,
        { userId: session.userId, displayName: session.displayName }
      );
      const gasSync = await sendHqDbMutationToGas('hqDeleteNode', {
        track: rawTrack,
        nodeId: deleted.deletedNodeId,
        parentId: deleted.parentId,
      });
      serverErpEngine.updateAuditLogGasSync(deleted.auditEntry.id, gasSync.ok, gasSync.message);
      const overview = serverErpEngine.getHqDbOverview();
      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({
        ok: true,
        deleted,
        gasSync,
        overview,
        bootstrap,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '刪除節點資料失敗' });
    }
  });

  // 5. Server-Authoritative ERP Action Sync (Strict RBAC + Origin/Header CSRF Guard enforced)
  app.post('/api/erp/sync-action', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const { action, payload } = (req.body || {}) as {
      action?: string;
      payload?: Record<string, any>;
    };

    if (!action) {
      res.status(400).json({ ok: false, error: 'Missing action' });
      return;
    }

    try {
      const data = payload || {};
      let result: any = null;

      // HQ-Only Privileged Actions
      const hqOnlyActions = new Set([
        'execute100PointsClosedLoopSettlement',
        'executeBatchSettlement',
        'seedMultiGenReferralChain',
        'restoreCoreLedgerSnapshot',
        'initializeSystem',
        'exportCoreLedgerSnapshot',
      ]);

      if (hqOnlyActions.has(action) && session.role !== 'HQ_STAFF') {
        res.status(403).json({ ok: false, error: '權限不足：僅總部人員可執行此操作' });
        return;
      }

      switch (action) {
        case 'registerNewMember': {
          const safeSponsorMid =
            session.role === 'MEMBER' ? session.userId : data.sponsorMid;
          result = serverErpEngine.registerNewMember({
            name: data.name,
            phone: data.phone,
            tel: data.tel,
            line: data.line,
            email: data.email,
            address: data.address,
            photoUrl: data.photoUrl,
            idNumberMasked: data.idNumberMasked,
            sponsorMid: safeSponsorMid,
            storeId: data.storeId,
            centerId: data.centerId,
            discussionContent: data.discussionContent,
            nextStepPlan: data.nextStepPlan,
            activateBookingSystem: data.activateBookingSystem,
          });
          break;
        }
        case 'updateMemberProfile': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.mid;
          result = serverErpEngine.updateMemberProfile(targetMid, data.updates || {});
          break;
        }
        case 'renewMemberMonthlyFee': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.mid;
          result = serverErpEngine.renewMemberMonthlyFee(targetMid);
          break;
        }
        case 'activateBookingTrial': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.activateBookingTrial(targetMid, data.options);
          break;
        }
        case 'renewBookingMonthlyFee': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.renewBookingMonthlyFee(targetMid, data.options);
          break;
        }
        case 'createAppointment': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.createAppointment({
            ...data,
            ownerMid: targetMid,
          } as any);
          break;
        }
        case 'updateAppointmentStatus': {
          result = serverErpEngine.updateAppointmentStatus(
            data.appointmentId,
            data.status,
            data.convertedMid
          );
          break;
        }
        case 'addBookingService': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.addBookingService(targetMid, data.service);
          break;
        }
        case 'toggleBookingService': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.toggleBookingService(targetMid, data.serviceId);
          break;
        }
        case 'deleteBookingService': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.deleteBookingService(targetMid, data.serviceId);
          break;
        }
        case 'updateBookingProfile': {
          const targetMid = session.role === 'MEMBER' ? session.userId : data.ownerMid;
          result = serverErpEngine.updateBookingProfile(targetMid, data.updates || {});
          break;
        }
        case 'allocateBinaryNodeForSoftware': {
          const targetMid =
            session.role === 'MEMBER' ? session.userId : (data.memberMid || data.mid);
          result = serverErpEngine.allocateBinaryNodeForSoftware({
            ...data,
            memberMid: targetMid,
          } as any);
          break;
        }
        case 'addContact': {
          const safePhoto = sanitizePhotoUrl(data.photoUrl);
          result = serverErpEngine.addContact({
            ...data,
            photoUrl: safePhoto,
            ownerMid: session.role === 'MEMBER' ? session.userId : data.ownerMid,
          } as any);
          break;
        }
        case 'updateContact': {
          const contactId = String(data.contactId || '').trim().toUpperCase();
          const existingContact = serverErpEngine.getContactById(contactId);
          if (
            session.role === 'MEMBER' &&
            existingContact &&
            existingContact.ownerMid &&
            existingContact.ownerMid !== session.userId &&
            existingContact.memberMid !== session.userId
          ) {
            res.status(403).json({ ok: false, error: '無權修改其他會員的通訊錄資料' });
            return;
          }
          const safeUpdates = { ...(data.updates || {}) };
          if ('photoUrl' in safeUpdates) {
            safeUpdates.photoUrl = sanitizePhotoUrl(safeUpdates.photoUrl);
          }
          result = serverErpEngine.updateContact(contactId, safeUpdates);
          break;
        }
        case 'addContactTracking': {
          const safePhoto = sanitizePhotoUrl(data.photoUrl);
          result = serverErpEngine.addContactTracking({
            ...data,
            photoUrl: safePhoto,
            ownerMid: session.role === 'MEMBER' ? session.userId : (data.ownerMid || data.memberMid),
            memberMid: session.role === 'MEMBER' ? session.userId : data.memberMid,
          } as any);
          break;
        }
        case 'updateContactTracking': {
          const trackingId = String(data.trackingId || '').trim().toUpperCase();
          const existingTracking = serverErpEngine.getContactTrackingById(trackingId);
          if (
            session.role === 'MEMBER' &&
            existingTracking &&
            existingTracking.ownerMid &&
            existingTracking.ownerMid !== session.userId &&
            existingTracking.memberMid !== session.userId
          ) {
            res.status(403).json({ ok: false, error: '無權修改其他會員的聯繫紀錄' });
            return;
          }
          const safeUpdates = { ...(data.updates || {}) };
          if ('photoUrl' in safeUpdates) {
            safeUpdates.photoUrl = sanitizePhotoUrl(safeUpdates.photoUrl);
          }
          result = serverErpEngine.updateContactTracking(trackingId, safeUpdates);
          break;
        }
        case 'addEvent': {
          const safePhoto = sanitizePhotoUrl(data.photoUrl);
          result = serverErpEngine.addEvent({ ...data, photoUrl: safePhoto } as any);
          break;
        }
        case 'updateEvent': {
          const safeUpdates = { ...(data.updates || {}) };
          if ('photoUrl' in safeUpdates) {
            safeUpdates.photoUrl = sanitizePhotoUrl(safeUpdates.photoUrl);
          }
          result = serverErpEngine.updateEvent(data.eventId, safeUpdates);
          break;
        }
        case 'addEventTracking': {
          const safePhoto = sanitizePhotoUrl(data.photoUrl);
          result = serverErpEngine.addEventTracking({ ...data, photoUrl: safePhoto } as any);
          break;
        }
        case 'updateEventTracking': {
          const safeUpdates = { ...(data.updates || {}) };
          if ('photoUrl' in safeUpdates) {
            safeUpdates.photoUrl = sanitizePhotoUrl(safeUpdates.photoUrl);
          }
          result = serverErpEngine.updateEventTracking(data.trackingId, safeUpdates);
          break;
        }
        case 'registerNewStore': {
          if (session.role !== 'HQ_STAFF' && session.role !== 'STORE') {
            res.status(403).json({ ok: false, error: '無權新增營業店' });
            return;
          }
          result = serverErpEngine.registerNewStore(data as any);
          break;
        }
        case 'registerNewCenter': {
          if (session.role !== 'HQ_STAFF' && session.role !== 'CENTER') {
            res.status(403).json({ ok: false, error: '無權新增教育中心' });
            return;
          }
          result = serverErpEngine.registerNewCenter(data as any);
          break;
        }
        case 'execute100PointsClosedLoopSettlement': {
          result = serverErpEngine.execute100PointsClosedLoopSettlement(
            data.nodeId,
            data.paidAmount || 100
          );
          break;
        }
        case 'executeBatchSettlement': {
          result = serverErpEngine.executeBatchSettlement(data as any);
          break;
        }
        case 'seedMultiGenReferralChain': {
          result = serverErpEngine.seedMultiGenReferralChain(
            data.rootMid || data.rootSponsorMid,
            data.targetDepth ?? data.generations ?? 5
          );
          break;
        }
        case 'restoreCoreLedgerSnapshot': {
          result = serverErpEngine.restoreCoreLedgerSnapshot(data.snapshot);
          break;
        }
        case 'initializeSystem': {
          serverErpEngine.initializeSystem(Boolean(data.forceReset));
          result = { reset: true };
          break;
        }
        case 'exportCoreLedgerSnapshot': {
          result = serverErpEngine.exportCoreLedgerSnapshot();
          break;
        }
        default: {
          res.status(400).json({ ok: false, error: `Unknown action: ${action}` });
          return;
        }
      }

      // Non-blocking real-time dual-write forward to configured GAS /exec Web App
      if (action === 'registerNewMember' && result?.member) {
        void forwardErpEventToGas('register', {
          mid: result.member.mid,
          name: result.member.name,
          phone: result.member.phone,
          tel: result.member.tel,
          line: result.member.line,
          email: result.member.email,
          address: result.member.address,
          photoUrl: result.member.photoUrl,
          idNumberMasked: result.member.idNumberMasked,
          sponsorMid: result.member.sponsorMid,
          storeId: result.member.storeId,
          centerId: result.member.centerId,
          registeredAt: result.member.registeredAt,
          trialExpiresAt: result.member.trialExpiresAt,
          monolineNodeId: result.monolineNode?.nodeId || result.member.monolineNodeId,
          monolineParentId: result.monolineNode?.parentId,
          monolineDepth: result.monolineNode?.depth,
          binaryNodeId: result.binaryNode?.nodeId || result.member.binaryNodeId,
          binaryParentId: result.binaryNode?.parentId,
          binaryPosition: result.binaryNode?.placementPosition,
          binaryDepth: result.binaryNode?.depth,
          contactId: result.contact?.id || result.member.contactId,
          trackingId: result.contactTracking?.id,
          discussionContent: result.contactTracking?.discussionContent || data.discussionContent,
          nextStepPlan: result.contactTracking?.nextStepPlan || data.nextStepPlan,
        });
      } else if (action === 'execute100PointsClosedLoopSettlement' && result) {
        void forwardErpEventToGas('settle', {
          nodeId: result.nodeId || data.nodeId,
          amount: result.paidAmount || data.paidAmount || 100,
        });
      } else if (action === 'renewMemberMonthlyFee' && result) {
        void forwardErpEventToGas('settle', {
          nodeId: result.nodeId,
          amount: result.paidAmount || 100,
        });
      } else if (action === 'allocateBinaryNodeForSoftware' && result?.binaryNode) {
        const swKey = sanitizePublicText(data.softwareKey || result.binaryNode.softwareKey, 24).toUpperCase();
        if (ALLOWED_WORKSPACE_PACKS.has(swKey)) {
          const curWs = serverErpEngine.getMemberWorkspaceData(result.binaryNode.mid);
          const nextPacks = Array.from(new Set([...(curWs.unlockedPacks || ['CONTACT', 'EVENT']), swKey]));
          serverErpEngine.saveMemberWorkspacePacks(result.binaryNode.mid, nextPacks);
          void forwardErpEventToGas('saveMemberPacks', {
            memberMid: result.binaryNode.mid,
            packs: nextPacks,
          });
        }
        void forwardErpEventToGas('allocateSoftwareBinaryNode', {
          memberMid: result.binaryNode.mid,
          binaryNodeId: result.binaryNode.nodeId,
          parentId: result.binaryNode.parentId,
          position: result.binaryNode.placementPosition,
          depth: result.binaryNode.depth,
          sponsorMid: result.binaryNode.sponsorMid,
          status: result.binaryNode.status,
          expiresAt: result.binaryNode.trialExpiresAt,
          softwareTitle: data.softwareTitle || result.binaryNode.softwareTitle || 'AI 雙軌模組',
          executeSettlement: Boolean(data.executeSettlement),
        });
      } else if (
        (action === 'activateBookingTrial' ||
          action === 'renewBookingMonthlyFee' ||
          action === 'updateBookingProfile' ||
          action === 'addBookingService' ||
          action === 'toggleBookingService' ||
          action === 'deleteBookingService') &&
        result
      ) {
        const bkProfile = action === 'renewBookingMonthlyFee' ? result.profile : result;
        const bkOwnerMid = sanitizePublicText(
          bkProfile?.ownerMid || (session.role === 'MEMBER' ? session.userId : data.ownerMid),
          24
        ).toUpperCase();
        if (bkOwnerMid && bkProfile?.licenseId) {
          const curWs = serverErpEngine.getMemberWorkspaceData(bkOwnerMid);
          const nextPacks = Array.from(new Set([...(curWs.unlockedPacks || ['CONTACT', 'EVENT']), 'BOOKING']));
          serverErpEngine.saveMemberWorkspacePacks(bkOwnerMid, nextPacks);
          void forwardErpEventToGas('saveMemberPacks', {
            memberMid: bkOwnerMid,
            packs: nextPacks,
          });
          void forwardErpEventToGas('upsertWorkspaceRecord', {
            memberMid: bkOwnerMid,
            sysType: '_BOOKING_PROFILE',
            record: { ID: 'PROFILE', ...bkProfile },
          });
        }
        if (action === 'renewBookingMonthlyFee' && result?.binaryNode) {
          void forwardErpEventToGas('allocateSoftwareBinaryNode', {
            memberMid: result.binaryNode.mid,
            binaryNodeId: result.binaryNode.nodeId,
            parentId: result.binaryNode.parentId,
            position: result.binaryNode.placementPosition,
            depth: result.binaryNode.depth,
            sponsorMid: result.binaryNode.sponsorMid,
            status: result.binaryNode.status,
            expiresAt: result.binaryNode.trialExpiresAt,
            softwareTitle: '個人預約系統',
            executeSettlement: true,
          });
        }
      } else if ((action === 'addContact' || action === 'updateContact') && result) {
        const gasP = forwardErpEventToGas('upsertCrmRecord', {
          sysType: 'CONTACT_M',
          record: result,
        });
        await Promise.race([gasP, new Promise<void>((r) => setTimeout(r, 3500))]);
      } else if ((action === 'addContactTracking' || action === 'updateContactTracking') && result) {
        const gasP = forwardErpEventToGas('upsertCrmRecord', {
          sysType: 'CONTACT_T',
          record: result,
        });
        await Promise.race([gasP, new Promise<void>((r) => setTimeout(r, 3500))]);
      } else if ((action === 'addEvent' || action === 'updateEvent') && result) {
        const gasP = forwardErpEventToGas('upsertCrmRecord', {
          sysType: 'EVENT_M',
          record: result,
        });
        await Promise.race([gasP, new Promise<void>((r) => setTimeout(r, 3500))]);
      } else if ((action === 'addEventTracking' || action === 'updateEventTracking') && result) {
        const gasP = forwardErpEventToGas('upsertCrmRecord', {
          sysType: 'EVENT_T',
          record: result,
        });
        await Promise.race([gasP, new Promise<void>((r) => setTimeout(r, 3500))]);
      }

      const bootstrap = serverErpEngine.getScopedBootstrap(session);
      res.json({ ok: true, result, bootstrap });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '操作執行失敗' });
    }
  });

  // 8. Member Five-Star Workspace Cross-Device Cloud Sync Routes (Phone <-> Server <-> Desktop + Google Sheets)
  app.get('/api/member/workspace/:mid', requireAuth, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = sanitizePublicText(req.params.mid, 24).toUpperCase();
    if (!canAccessMemberWorkspace(session, targetMid)) {
      res.status(403).json({ ok: false, error: '權限不足：僅能讀取本人專屬工作區資料' });
      return;
    }
    await ensureHydratedBeforeRead();
    const workspace = serverErpEngine.getMemberWorkspaceData(targetMid);
    const bootstrap = serverErpEngine.getScopedBootstrap(session);
    res.json({
      ok: true,
      mid: targetMid,
      unlockedPacks: workspace.unlockedPacks,
      recordsBySys: workspace.recordsBySys,
      subscriptions: workspace.subscriptions,
      profession: workspace.profession,
      customModules: workspace.customModules,
      orderReceipts: workspace.orderReceipts,
      metaUpdatedAt: workspace.metaUpdatedAt,
      bootstrap,
      syncedAt: new Date().toISOString(),
    });
  });

  app.post('/api/member/workspace/:mid/record', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = sanitizePublicText(req.params.mid, 24).toUpperCase();
    if (!canAccessMemberWorkspace(session, targetMid)) {
      res.status(403).json({ ok: false, error: '權限不足：僅能寫入本人專屬工作區資料' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sysType = sanitizePublicText(body.sysType, 24).toUpperCase();
    if (!/^[A-Z0-9_]{2,24}$/.test(sysType)) {
      res.status(400).json({ ok: false, error: '無效的模組代碼 (sysType)' });
      return;
    }
    const safeRecord = sanitizeWorkspaceRecord(body.record);
    if (!safeRecord || !safeRecord.ID) {
      res.status(400).json({ ok: false, error: '資料格式錯誤或缺少必要欄位 ID' });
      return;
    }
    try {
      const saved = serverErpEngine.upsertMemberWorkspaceRecord(targetMid, sysType, safeRecord);
      let gasSynced = false;
      const gasPromise = forwardErpEventToGas('upsertWorkspaceRecord', {
        memberMid: targetMid,
        sysType,
        record: saved,
      }).then((ok) => {
        gasSynced = ok;
      });
      await Promise.race([
        gasPromise,
        new Promise<void>((resolve) => setTimeout(resolve, 3500)),
      ]);
      res.json({ ok: true, sysType, record: saved, gasSynced, syncedAt: new Date().toISOString() });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || '儲存工作區資料失敗' });
    }
  });

  app.post('/api/member/workspace/:mid/packs', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = sanitizePublicText(req.params.mid, 24).toUpperCase();
    if (!canAccessMemberWorkspace(session, targetMid)) {
      res.status(403).json({ ok: false, error: '權限不足：僅能更新本人已開通模組清單' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (!Array.isArray(body.packs)) {
      res.status(400).json({ ok: false, error: 'packs 必須為陣列格式' });
      return;
    }
    const validPacks = body.packs
      .map((p) => String(p || '').trim().toUpperCase())
      .filter((p) => ALLOWED_WORKSPACE_PACKS.has(p));
    const savedMeta = serverErpEngine.saveMemberWorkspaceMeta(targetMid, {
      unlockedPacks: validPacks,
    });
    const gasSyncPromise = Promise.all([
      forwardErpEventToGas('saveMemberPacks', {
        memberMid: targetMid,
        packs: savedMeta.unlockedPacks,
      }),
      forwardErpEventToGas('upsertWorkspaceRecord', {
        memberMid: targetMid,
        sysType: '_WORKSPACE_META',
        record: {
          ID: 'META',
          unlockedPacks: savedMeta.unlockedPacks,
          subscriptions: savedMeta.subscriptions,
          profession: savedMeta.profession,
          customModules: savedMeta.customModules,
          orderReceipts: savedMeta.orderReceipts,
          updatedAt: savedMeta.updatedAt,
        },
      }),
    ]);
    await Promise.race([
      gasSyncPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
    res.json({
      ok: true,
      unlockedPacks: savedMeta.unlockedPacks,
      metaUpdatedAt: savedMeta.updatedAt,
      syncedAt: new Date().toISOString(),
    });
  });

  app.post('/api/member/workspace/:mid/meta', requireAuth, verifyHqMutationOrigin, async (req: AuthedRequest, res) => {
    const session = req.erpSession!;
    const targetMid = sanitizePublicText(req.params.mid, 24).toUpperCase();
    if (!canAccessMemberWorkspace(session, targetMid)) {
      res.status(403).json({ ok: false, error: '權限不足：僅能更新本人已開通系統與個人設定' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;

    const validPacks = Array.isArray(body.unlockedPacks)
      ? body.unlockedPacks
          .map((p) => String(p || '').trim().toUpperCase())
          .filter((p) => ALLOWED_WORKSPACE_PACKS.has(p))
      : undefined;

    let profession: string | null | undefined = undefined;
    if (body.profession === null) {
      profession = null;
    } else if (typeof body.profession === 'string') {
      const cleanProf = body.profession.trim().toUpperCase();
      if (ALLOWED_PROFESSION_KEYS.has(cleanProf)) {
        profession = cleanProf;
      }
    }

    const subscriptions = sanitizeWorkspaceSubscriptions(body.subscriptions);
    const customModules = sanitizeWorkspaceCustomModules(body.customModules);
    const orderReceipts = sanitizeWorkspaceOrderReceipts(body.orderReceipts);

    const savedMeta = serverErpEngine.saveMemberWorkspaceMeta(targetMid, {
      unlockedPacks: validPacks,
      subscriptions,
      profession,
      customModules,
      orderReceipts,
    });

    const gasSyncPromise = Promise.all([
      forwardErpEventToGas('saveMemberPacks', {
        memberMid: targetMid,
        packs: savedMeta.unlockedPacks,
      }),
      forwardErpEventToGas('upsertWorkspaceRecord', {
        memberMid: targetMid,
        sysType: '_WORKSPACE_META',
        record: {
          ID: 'META',
          unlockedPacks: savedMeta.unlockedPacks,
          subscriptions: savedMeta.subscriptions,
          profession: savedMeta.profession,
          customModules: savedMeta.customModules,
          orderReceipts: savedMeta.orderReceipts,
          updatedAt: savedMeta.updatedAt,
        },
      }),
    ]);

    let gasSynced = false;
    await Promise.race([
      gasSyncPromise.then(() => {
        gasSynced = true;
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 3500)),
    ]);

    res.json({
      ok: true,
      mid: targetMid,
      unlockedPacks: savedMeta.unlockedPacks,
      subscriptions: savedMeta.subscriptions,
      profession: savedMeta.profession,
      customModules: savedMeta.customModules,
      orderReceipts: savedMeta.orderReceipts,
      metaUpdatedAt: savedMeta.updatedAt,
      gasSynced,
      syncedAt: new Date().toISOString(),
    });
  });

  app.post(
    '/api/member/workspace/:mid/provision-cloud',
    requireAuth,
    verifyHqMutationOrigin,
    async (req: AuthedRequest, res) => {
      const session = req.erpSession!;
      const targetMid = sanitizePublicText(req.params.mid, 24).toUpperCase();
      if (!canAccessMemberWorkspace(session, targetMid)) {
        res.status(403).json({ ok: false, error: '權限不足：僅能建立或同步本人專屬 Google 試算表' });
        return;
      }

      const member = serverErpEngine.getMemberById(targetMid);
      if (!member) {
        res.status(404).json({ ok: false, error: `查無會員資料 (${targetMid})` });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawTabs = Array.isArray(body.tabs) ? body.tabs.slice(0, 40) : [];
      const safeTabs = rawTabs
        .map((t: any) => ({
          sysType: sanitizePublicText(t?.sysType, 24).toUpperCase(),
          tabName: sanitizePublicText(t?.tabName, 90),
          canCreate: Boolean(t?.canCreate),
          readOnly: Boolean(t?.readOnly),
        }))
        .filter((t) => t.sysType && t.tabName);

      const safeRowsBySys: Record<
        string,
        { tabName: string; columns: string[]; rows: Array<Record<string, string>> }
      > = {};
      if (body.rowsBySys && typeof body.rowsBySys === 'object' && !Array.isArray(body.rowsBySys)) {
        const entries = Object.entries(body.rowsBySys as Record<string, any>).slice(0, 40);
        for (const [sysKey, tabObj] of entries) {
          const cleanSys = sanitizePublicText(sysKey, 24).toUpperCase();
          if (!cleanSys || !tabObj || typeof tabObj !== 'object') continue;
          const tabName = sanitizePublicText(tabObj.tabName, 90);
          const columns = Array.isArray(tabObj.columns)
            ? tabObj.columns
                .slice(0, 25)
                .map((c: unknown) => sanitizePublicText(c, 60))
                .filter(Boolean)
            : [];
          if (!tabName || columns.length === 0) continue;
          const rawRows = Array.isArray(tabObj.rows) ? tabObj.rows.slice(0, 200) : [];
          const rows = rawRows.map((rowObj: any) => {
            const out: Record<string, string> = {};
            for (const col of columns) {
              const rawVal = rowObj && typeof rowObj === 'object' ? rowObj[col] : '';
              const str = rawVal === undefined || rawVal === null ? '' : String(rawVal);
              out[col] = str.startsWith('data:image/')
                ? '[系統相簿照片]'
                : str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 1500);
            }
            return out;
          });
          safeRowsBySys[cleanSys] = { tabName, columns, rows };
        }
      }

      try {
        const result = await provisionMemberCloudWorkspaceViaGas({
          memberMid: targetMid,
          memberName: member.name || targetMid,
          tabs: safeTabs,
          rowsBySys: Object.keys(safeRowsBySys).length > 0 ? safeRowsBySys : undefined,
        });

        if (!result.ok || !result.spreadsheetId || !result.spreadsheetUrl) {
          res.json({
            ok: false,
            needsGasUpgrade: Boolean(result.needsGasUpgrade),
            message: result.message || '尚未能建立外部 Google 試算表，您仍可先於系統內即時預覽與匯出 CSV。',
          });
          return;
        }

        serverErpEngine.updateMemberCloudVault(targetMid, {
          folderId: result.folderId,
          folderName: result.folderName,
          folderUrl: result.folderUrl,
          spreadsheetId: result.spreadsheetId,
          spreadsheetName: result.spreadsheetName,
          spreadsheetUrl: result.spreadsheetUrl,
        });

        const bootstrap = serverErpEngine.getScopedBootstrap(session);
        res.json({
          ok: true,
          vault: {
            folderId: result.folderId || '',
            folderName: result.folderName || '',
            folderUrl: result.folderUrl || '',
            spreadsheetId: result.spreadsheetId,
            spreadsheetName: result.spreadsheetName || '',
            spreadsheetUrl: result.spreadsheetUrl,
          },
          bootstrap,
          message: result.message,
          syncedAt: new Date().toISOString(),
        });
      } catch (err: any) {
        res.status(500).json({
          ok: false,
          message: err?.message || '建立專屬 Google 試算表時發生例外錯誤',
        });
      }
    }
  );

  // Mount static dist/ in production when built, otherwise mount Vite middleware (prevents 404 if dist/ is missing)
  const distDir = path.resolve(process.cwd(), 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));

  if (!IS_PROD || !hasBuiltDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Graceful error handler so malformed JSON/URI never leaves an empty HTTP 400 error page
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof URIError) {
      res.redirect(302, '/');
      return;
    }
    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
      res.status(400).json({ ok: false, error: '請求資料格式有誤，請重新操作' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      res.status(err?.status || 500).json({ ok: false, error: err?.message || '伺服器處理失敗' });
      return;
    }
    next(err);
  });

  // Increase maxHeaderSize (64KB) so browsers carrying large Google/AI Studio cookies never hit HTTP 400/431
  const httpServer = http.createServer({ maxHeaderSize: 65536 }, app);
  attachLiveRoomWebSocketServer(httpServer, {
    checkMallBoothLivePermission: (roomId) => liveMallStore.checkBoothCanGoLiveByRoomId(roomId),
    resolveHqSession: (req) => {
      const sess = getRequestSession(req as Request);
      if (sess && sess.role === 'HQ_STAFF') {
        return { displayName: sess.displayName, userId: sess.userId };
      }
      return null;
    },
  });
  attachExecutiveBoardroomWebSocketServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Confidential ERP Server] Listening on http://0.0.0.0:${PORT} (mode=${IS_PROD ? 'production' : 'development'}, ws=/ws/live,/ws/boardroom)`);
    // Shared cold-start hydration promise (awaited by login/session/workspace reads so Render sleep never resets activated systems)
    void triggerSharedHydration('startup');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
