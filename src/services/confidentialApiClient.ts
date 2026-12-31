/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  AuthSession,
  BreakfastPaymentMethod,
  BreakfastPlanCode,
  BreakfastSystemApprovalStatus,
  Member,
  UserRole,
} from '../types/erp.ts';
import type { BreakfastPosMasterSnapshot } from './breakfastPosEngine.ts';

export interface ScopedBootstrapPayload {
  role: UserRole;
  stats: any;
  snapshot: any;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  session: AuthSession | null;
  bootstrap: ScopedBootstrapPayload | null;
}

export interface LoginResponse {
  success: boolean;
  session?: AuthSession;
  ephemeralToken?: string;
  bootstrap?: ScopedBootstrapPayload;
  error?: string;
}

export interface SheetSchemaColumnDoc {
  name: string;
  type: string;
  key: boolean;
}

export interface SheetSchemaDoc {
  sheetName: string;
  color: string;
  description: string;
  columns: SheetSchemaColumnDoc[];
}

// 僅保存在 JS 模組閉包記憶體中（絕不寫入 localStorage/sessionStorage），解決 Google 協作平台等跨網域 iframe 封鎖第三方 Cookie 問題
let memorySessionToken: string | null = null;

export function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (memorySessionToken) {
    headers['Authorization'] = `Bearer ${memorySessionToken}`;
  }
  return headers;
}

export async function apiLogin(
  role: UserRole,
  identifier: string,
  passcode: string
): Promise<LoginResponse> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ role, identifier, passcode }),
    });
    const data = (await res.json()) as LoginResponse;
    if (data.success && data.ephemeralToken) {
      memorySessionToken = data.ephemeralToken;
    }
    return data;
  } catch {
    return { success: false, error: '無法連線至安全驗證伺服器，請稍後再試' };
  }
}

export async function apiIssueQrPassToken(): Promise<{
  ok: boolean;
  qrToken?: string;
  role?: UserRole;
  userId?: string;
  expiresInDays?: number;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/qr-pass', {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error || '無法簽發快速登入 QR 憑證' };
    }
    return data;
  } catch {
    return { ok: false, error: '無法連線至安全憑證伺服器' };
  }
}

export async function apiQrLogin(
  qrToken: string,
  expectedRole?: UserRole | null
): Promise<LoginResponse> {
  try {
    const res = await fetch('/api/auth/qr-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ qrToken, expectedRole: expectedRole || null }),
    });
    const data = (await res.json()) as LoginResponse;
    if (data.success && data.ephemeralToken) {
      memorySessionToken = data.ephemeralToken;
    }
    return data;
  } catch {
    return { success: false, error: '無法連線至安全驗證伺服器，請稍後再試' };
  }
}

export async function apiGetSession(portalRole?: UserRole | null): Promise<AuthSessionResponse> {
  try {
    const query = portalRole ? `?portalRole=${encodeURIComponent(portalRole)}` : '';
    const res = await fetch(`/api/auth/session${query}`, {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      return { authenticated: false, session: null, bootstrap: null };
    }
    return (await res.json()) as AuthSessionResponse;
  } catch {
    return { authenticated: false, session: null, bootstrap: null };
  }
}

export async function apiLogout(): Promise<void> {
  memorySessionToken = null;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore network error
  }
}

export async function apiFetchHqGasCode(): Promise<{
  code: string;
  schemaDocs: SheetSchemaDoc[];
}> {
  const res = await fetch(`/api/hq/gas-code?t=${Date.now()}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('未授權或僅總部人員可存取此程式碼機密介面');
  }
  return (await res.json()) as { code: string; schemaDocs: SheetSchemaDoc[] };
}

export async function apiSyncErpAction(
  action: string,
  payload: Record<string, any> = {}
): Promise<{ ok: boolean; result?: any; bootstrap?: ScopedBootstrapPayload; error?: string }> {
  try {
    const res = await fetch('/api/erp/sync-action', {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify({ action, payload }),
    });
    return (await res.json()) as {
      ok: boolean;
      result?: any;
      bootstrap?: ScopedBootstrapPayload;
      error?: string;
    };
  } catch {
    return { ok: false, error: '後端同步連線異常' };
  }
}

export interface GasHydrationStatusRemote {
  ok: boolean;
  source: 'startup' | 'manual';
  message: string;
  timestamp: string;
  importedMembers: number;
  importedMonolineNodes: number;
  importedBinaryNodes: number;
  importedContacts: number;
}

export interface GasBridgeRemoteState {
  gasWebAppUrl: string;
  autoSyncEnabled: boolean;
  lastSyncStatus: {
    ok: boolean;
    action: string;
    message: string;
    timestamp: string;
    remoteStats?: Record<string, any> | null;
  } | null;
  lastHydrationStatus?: GasHydrationStatusRemote | null;
}

export interface PublicSponsorInfoResponse {
  ok: boolean;
  valid: boolean;
  sponsorMid: string;
  sponsorName: string;
}

export interface PublicRegisterPayload {
  name: string;
  phone: string;
  tel?: string;
  line?: string;
  email?: string;
  address?: string;
  idNumberMasked?: string;
  sponsorMid?: string;
  activateBookingSystem?: boolean;
}

export interface PublicRegisterResponse {
  ok: boolean;
  registration?: {
    mid: string;
    name: string;
    phone: string;
    sponsorMid: string;
    monolineNodeId: string;
    binaryNodeId: string;
    trialExpiresAt: string;
    bookingLicenseId: string | null;
  };
  message?: string;
  error?: string;
}

export async function apiGetPublicSponsorInfo(
  sponsorMid?: string | null
): Promise<PublicSponsorInfoResponse> {
  try {
    const query = sponsorMid ? `?sponsor=${encodeURIComponent(sponsorMid.trim())}` : '';
    const res = await fetch(`/api/public/sponsor-info${query}`, {
      method: 'GET',
      credentials: 'omit',
    });
    if (!res.ok) {
      return { ok: false, valid: false, sponsorMid: '', sponsorName: '' };
    }
    return (await res.json()) as PublicSponsorInfoResponse;
  } catch {
    return { ok: false, valid: false, sponsorMid: '', sponsorName: '' };
  }
}

export async function apiPublicRegisterMember(
  payload: PublicRegisterPayload
): Promise<PublicRegisterResponse> {
  try {
    const res = await fetch('/api/public/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as PublicRegisterResponse;
    return data;
  } catch {
    return { ok: false, error: '無法連線至註冊伺服器，請檢查網路後再試' };
  }
}

export async function apiGetHqGasBridge(): Promise<{
  ok: boolean;
  state?: GasBridgeRemoteState;
  error?: string;
}> {
  try {
    const res = await fetch('/api/hq/gas-bridge', {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    return await res.json();
  } catch {
    return { ok: false, error: '無法讀取 GAS 伺服器串接狀態' };
  }
}

export async function apiSaveAndTestHqGasBridge(params: {
  gasWebAppUrl?: string;
  autoSyncEnabled?: boolean;
  testPing?: boolean;
  hydrateNow?: boolean;
}): Promise<{
  ok: boolean;
  state?: GasBridgeRemoteState;
  pingResult?: GasBridgeRemoteState['lastSyncStatus'];
  hydrationResult?: GasHydrationStatusRemote | null;
  bootstrap?: ScopedBootstrapPayload;
  error?: string;
}> {
  try {
    const res = await fetch('/api/hq/gas-bridge', {
      method: 'POST',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch {
    return { ok: false, error: '無法測試 GAS /exec 連線' };
  }
}

export interface HqArchiveDownloadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  chunkIndex: number;
  totalChunks: number;
}

type HqArchiveKind = 'full' | 'codeonly' | 'part1' | 'part2' | 'part3' | 'part3a' | 'part3b' | 'breakfast';
type HqDirectTicketKind = 'codeonly' | 'part1' | 'part2' | 'part3a' | 'part3b' | 'gas' | 'breakfast';

export interface HqDownloadResult {
  ok: boolean;
  fileCount?: number;
  filename?: string;
  totalBytes?: number;
  blobUrl?: string;
  directUrl?: string;
  fullUrl?: string;
  error?: string;
}

const activeBlobUrls: string[] = [];
function registerRetainedBlobUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  activeBlobUrls.push(url);
  while (activeBlobUrls.length > 6) {
    const old = activeBlobUrls.shift();
    if (old) URL.revokeObjectURL(old);
  }
  return url;
}

function toAbsoluteUrl(relOrAbs?: string): string | undefined {
  if (!relOrAbs) return undefined;
  if (/^https?:\/\//i.test(relOrAbs)) return relOrAbs;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${relOrAbs.startsWith('/') ? '' : '/'}${relOrAbs}`;
  }
  return relOrAbs;
}

function triggerBrowserSave(href: string, filename: string, openTopLevel = false): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  if (openTopLevel && !href.startsWith('blob:')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  } else {
    a.rel = 'noopener';
  }
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Instant browser-native direct HTTP download (< 10ms ticket call, streams straight to local PC Downloads
 * folder via top-level navigation — bypasses AI Studio cross-origin iframe Blob restrictions).
 */
export async function apiRequestHqDirectDownload(
  kind: HqDirectTicketKind,
  fallbackError: string
): Promise<HqDownloadResult> {
  try {
    const res = await fetch(`/api/hq/download-ticket?t=${Date.now()}`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify({ kind }),
    });
    if (!res.ok) {
      let msg = `${fallbackError}（HTTP ${res.status}）`;
      try {
        const data = await res.json();
        if (data?.error) msg = data.error;
      } catch {
        // ignore
      }
      return { ok: false, error: msg };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      directUrl?: string;
      filename?: string;
      error?: string;
    };
    if (!data?.ok || !data.directUrl || !data.filename) {
      return { ok: false, error: data?.error || fallbackError };
    }
    const fullUrl = toAbsoluteUrl(data.directUrl);
    triggerBrowserSave(data.directUrl, data.filename, true);
    return {
      ok: true,
      filename: data.filename,
      directUrl: data.directUrl,
      fullUrl,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message ? `${fallbackError}（${err.message}）` : fallbackError,
    };
  }
}

async function downloadHqArchiveChunked(
  kind: HqArchiveKind,
  fallbackError: string,
  onProgress?: (progress: HqArchiveDownloadProgress) => void
): Promise<HqDownloadResult> {
  try {
    const initRes = await fetch(`/api/hq/download-archive-init?t=${Date.now()}`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify({ kind }),
    });
    if (!initRes.ok) {
      if (
        initRes.status !== 401 &&
        initRes.status !== 403 &&
        (kind === 'part1' || kind === 'part2' || kind === 'breakfast')
      ) {
        const directEndpoint =
          kind === 'part1'
            ? '/api/hq/download-github-part/1'
            : kind === 'part2'
              ? '/api/hq/download-github-part/2'
              : '/api/hq/download-breakfast-pos-zip';
        const directRes = await fetch(`${directEndpoint}?t=${Date.now()}`, {
          method: 'GET',
          headers: buildAuthHeaders(),
          credentials: 'include',
          cache: 'no-store',
        });
        if (directRes.ok) {
          const blob = await directRes.blob();
          const filename =
            kind === 'part1'
              ? 'github-part1-core-v4.0.zip'
              : kind === 'part2'
                ? 'github-part2-modules-v4.0.zip'
                : 'breakfast-pos-standalone-template.zip';
          const blobUrl = registerRetainedBlobUrl(blob);
          triggerBrowserSave(blobUrl, filename, false);
          const countHdr = Number(directRes.headers.get('X-Exported-File-Count') || '0');
          return {
            ok: true,
            fileCount: countHdr || undefined,
            filename,
            totalBytes: blob.size,
            blobUrl,
          };
        }
      }

      let msg = `${fallbackError}（HTTP ${initRes.status}）`;
      try {
        const data = await initRes.json();
        if (data?.error) msg = data.error;
      } catch {
        // ignore json parse failure
      }
      return { ok: false, error: msg };
    }

    const meta = (await initRes.json()) as {
      ok?: boolean;
      token?: string;
      filename?: string;
      fileCount?: number;
      totalBytes?: number;
      totalChunks?: number;
      directUrl?: string;
      error?: string;
    };

    if (!meta?.ok || !meta.token || !meta.filename || !meta.totalChunks || !meta.totalBytes) {
      return { ok: false, error: meta?.error || fallbackError };
    }

    // If the server issued a direct HTTP URL (< 24 MB), immediately save natively via top-level browser download!
    if (meta.directUrl) {
      const fullUrl = toAbsoluteUrl(meta.directUrl);
      triggerBrowserSave(meta.directUrl, meta.filename, true);
      onProgress?.({
        loadedBytes: meta.totalBytes,
        totalBytes: meta.totalBytes,
        percent: 100,
        chunkIndex: 1,
        totalChunks: 1,
      });
      return {
        ok: true,
        fileCount: meta.fileCount,
        filename: meta.filename,
        totalBytes: meta.totalBytes,
        directUrl: meta.directUrl,
        fullUrl,
      };
    }

    const chunks: ArrayBuffer[] = [];
    let loadedBytes = 0;

    for (let i = 0; i < meta.totalChunks; i++) {
      let chunkBuf: ArrayBuffer | null = null;
      let lastErr = '';

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const chunkRes = await fetch(
            `/api/hq/download-archive-chunk/${encodeURIComponent(meta.token)}/${i}?kind=${encodeURIComponent(kind)}&t=${Date.now()}`,
            {
              method: 'GET',
              headers: buildAuthHeaders(),
              credentials: 'include',
              cache: 'no-store',
            }
          );
          if (!chunkRes.ok) {
            let errMsg = `HTTP ${chunkRes.status}`;
            try {
              const errJson = await chunkRes.json();
              if (errJson?.error) errMsg = errJson.error;
            } catch {
              // ignore non-json error body
            }
            lastErr = errMsg;
            if (chunkRes.status === 401 || chunkRes.status === 403) {
              return { ok: false, error: errMsg };
            }
            continue;
          }
          chunkBuf = await chunkRes.arrayBuffer();
          break;
        } catch (err: any) {
          lastErr = err?.message || '網路分片傳輸中斷';
        }
      }

      if (!chunkBuf) {
        return {
          ok: false,
          error: `下載分片 (${i + 1}/${meta.totalChunks}) 失敗：${lastErr || '請稍後再試'}`,
        };
      }

      chunks.push(chunkBuf);
      loadedBytes += chunkBuf.byteLength;
      onProgress?.({
        loadedBytes,
        totalBytes: meta.totalBytes,
        percent: Math.min(100, Math.round((loadedBytes / meta.totalBytes) * 100)),
        chunkIndex: i + 1,
        totalChunks: meta.totalChunks,
      });
    }

    if (loadedBytes !== meta.totalBytes) {
      return {
        ok: false,
        error: `檔案完整性驗證未通過（預期 ${meta.totalBytes} bytes，實收 ${loadedBytes} bytes），請重新下載`,
      };
    }

    const blob = new Blob(chunks, { type: 'application/zip' });
    const blobUrl = registerRetainedBlobUrl(blob);
    triggerBrowserSave(blobUrl, meta.filename, false);

    return {
      ok: true,
      fileCount: meta.fileCount,
      filename: meta.filename,
      totalBytes: meta.totalBytes,
      blobUrl,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message ? `${fallbackError}（${err.message}）` : fallbackError,
    };
  }
}

export async function apiDownloadHqCodeOnlyZip(): Promise<HqDownloadResult> {
  return apiRequestHqDirectDownload(
    'codeonly',
    '下載純代碼完整壓縮檔失敗，請確認已登入總部帳號後再試'
  );
}

export async function apiDownloadHqProjectZip(
  onProgress?: (progress: HqArchiveDownloadProgress) => void
): Promise<HqDownloadResult> {
  return downloadHqArchiveChunked(
    'full',
    '下載專案壓縮檔失敗，請確認已登入總部帳號後再試',
    onProgress
  );
}

export interface HqZipSummary {
  totalFiles: number;
  part1Files: number;
  part2Files: number;
  part3Files: number;
  version?: string;
}

export async function apiFetchHqZipSummary(): Promise<{
  ok: boolean;
  summary?: HqZipSummary;
}> {
  try {
    const res = await fetch(`/api/hq/download-zip-summary?t=${Date.now()}`, {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (data?.ok) {
      return {
        ok: true,
        summary: {
          totalFiles: Number(data.totalFiles) || 0,
          part1Files: Number(data.part1Files) || 0,
          part2Files: Number(data.part2Files) || 0,
          part3Files: Number(data.part3Files) || 0,
          version: data.version,
        },
      };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function apiDownloadHqGitHubPartZip(
  part: 1 | 2 | 3 | '3a' | '3b',
  onProgress?: (progress: HqArchiveDownloadProgress) => void
): Promise<HqDownloadResult> {
  if (part === 1 || part === 2 || part === '3a' || part === '3b') {
    const ticketKind: HqDirectTicketKind =
      part === 1 ? 'part1' : part === 2 ? 'part2' : part === '3a' ? 'part3a' : 'part3b';
    return apiRequestHqDirectDownload(
      ticketKind,
      '下載 GitHub 分批壓縮檔失敗，請確認已登入總部帳號後再試'
    );
  }
  return downloadHqArchiveChunked(
    'part3',
    '下載 GitHub 分批壓縮檔失敗，請確認已登入總部帳號後再試',
    onProgress
  );
}

export async function apiDownloadHqGasCode(): Promise<{
  ok: boolean;
  bytes?: number;
  filename?: string;
  blobUrl?: string;
  directUrl?: string;
  fullUrl?: string;
  error?: string;
}> {
  const direct = await apiRequestHqDirectDownload(
    'gas',
    '僅限總部授權人員下載最新版 Code-v4.0.gs'
  );
  if (direct.ok) {
    return {
      ok: true,
      filename: direct.filename || 'Code-v4.0.gs',
      directUrl: direct.directUrl,
      fullUrl: direct.fullUrl,
    };
  }
  // Fallback to direct fetch blob
  try {
    const res = await fetch(`/api/hq/download-gas-code?t=${Date.now()}`, {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      let msg = direct.error || '僅限總部授權人員下載最新版 Code-v4.0.gs';
      try {
        const data = await res.json();
        if (data?.error) msg = data.error;
      } catch {
        // ignore json parse failure
      }
      return { ok: false, error: msg };
    }
    const blob = await res.blob();
    const blobUrl = registerRetainedBlobUrl(blob);
    triggerBrowserSave(blobUrl, 'Code-v4.0.gs', false);
    return { ok: true, bytes: blob.size, filename: 'Code-v4.0.gs', blobUrl };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message
        ? `下載最新版 Code-v4.0.gs 失敗（${err.message}）`
        : '下載最新版 Code-v4.0.gs 失敗，請稍後再試',
    };
  }
}

export async function apiDownloadStandaloneBreakfastPosZip(): Promise<HqDownloadResult> {
  return apiRequestHqDirectDownload(
    'breakfast',
    '請先以總部管理員身分登入，再下載獨立早餐店 POS 客製樣本 (.zip)'
  );
}

export async function apiPublishBreakfastPosMasterDefault(
  snapshot: BreakfastPosMasterSnapshot
): Promise<{
  ok: boolean;
  template?: BreakfastPosMasterSnapshot;
  bakedToSource?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch('/api/hq/breakfast-pos/master-default', {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(snapshot),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || '請先以總部管理員身分登入，再設定全體會員開機初始值',
      };
    }
    return {
      ok: true,
      template: data.template as BreakfastPosMasterSnapshot,
      bakedToSource: Boolean(data.bakedToSource),
    };
  } catch {
    return { ok: false, error: '上傳早餐店開機初始值連線異常，請稍後再試' };
  }
}

export interface HqDbAuditEntry {
  id: string;
  timestamp: string;
  operatorId: string;
  operatorName: string;
  action: 'UPDATE_MEMBER' | 'DELETE_MEMBER' | 'UPDATE_NODE' | 'DELETE_NODE';
  targetType: 'MEMBER' | 'MONOLINE_NODE' | 'BINARY_NODE';
  targetId: string;
  summary: string;
  gasSyncOk?: boolean;
  gasSyncMessage?: string;
}

export interface HqDbOverviewData {
  members: any[];
  monolineNodes: any[];
  binaryNodes: any[];
  stores: Array<{ storeId: string; name: string }>;
  centers: Array<{ centerId: string; name: string }>;
  auditLogs: HqDbAuditEntry[];
  gasBridge?: GasBridgeRemoteState;
}

export interface HqDbMutationResponse {
  ok: boolean;
  error?: string;
  gasSync?: {
    ok: boolean;
    message: string;
    needsGasUpgrade?: boolean;
  };
  overview?: HqDbOverviewData;
  bootstrap?: ScopedBootstrapPayload;
}

export async function apiHqDbGetOverview(): Promise<{
  ok: boolean;
  data?: HqDbOverviewData;
  error?: string;
}> {
  try {
    const res = await fetch('/api/hq/db/overview', {
      method: 'GET',
      headers: buildAuthHeaders({ 'X-Requested-With': 'XMLHttpRequest' }),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      return { ok: false, error: json?.error || '無法讀取總部資料庫清單' };
    }
    return { ok: true, data: json as HqDbOverviewData };
  } catch {
    return { ok: false, error: '連線總部資料庫失敗，請稍後再試' };
  }
}

export async function apiHqDbUpdateMember(
  mid: string,
  updates: Record<string, unknown>
): Promise<HqDbMutationResponse> {
  try {
    const res = await fetch(`/api/hq/db/member/${encodeURIComponent(mid)}`, {
      method: 'PATCH',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(updates),
    });
    return (await res.json()) as HqDbMutationResponse;
  } catch {
    return { ok: false, error: '修改會員資料連線異常' };
  }
}

export async function apiHqDbDeleteMember(
  mid: string,
  deleteLinkedNodes: boolean
): Promise<HqDbMutationResponse> {
  try {
    const res = await fetch(
      `/api/hq/db/member/${encodeURIComponent(mid)}?deleteLinkedNodes=${deleteLinkedNodes ? 'true' : 'false'}`,
      {
        method: 'DELETE',
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        }),
        credentials: 'include',
        body: JSON.stringify({ deleteLinkedNodes }),
      }
    );
    return (await res.json()) as HqDbMutationResponse;
  } catch {
    return { ok: false, error: '刪除會員資料連線異常' };
  }
}

export async function apiHqDbUpdateNode(
  track: 'MONOLINE' | 'BINARY',
  nodeId: string,
  updates: Record<string, unknown>
): Promise<HqDbMutationResponse> {
  try {
    const res = await fetch(
      `/api/hq/db/node/${encodeURIComponent(track)}/${encodeURIComponent(nodeId)}`,
      {
        method: 'PATCH',
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        }),
        credentials: 'include',
        body: JSON.stringify(updates),
      }
    );
    return (await res.json()) as HqDbMutationResponse;
  } catch {
    return { ok: false, error: '修改節點資料連線異常' };
  }
}

export async function apiHqDbDeleteNode(
  track: 'MONOLINE' | 'BINARY',
  nodeId: string
): Promise<HqDbMutationResponse> {
  try {
    const res = await fetch(
      `/api/hq/db/node/${encodeURIComponent(track)}/${encodeURIComponent(nodeId)}`,
      {
        method: 'DELETE',
        headers: buildAuthHeaders({
          'X-Requested-With': 'XMLHttpRequest',
        }),
        credentials: 'include',
      }
    );
    return (await res.json()) as HqDbMutationResponse;
  } catch {
    return { ok: false, error: '刪除節點資料連線異常' };
  }
}

export interface MemberWorkspaceCloudPayload {
  ok: boolean;
  mid?: string;
  unlockedPacks?: string[] | null;
  recordsBySys?: Record<string, Array<Record<string, any>>>;
  subscriptions?: Record<string, Record<string, any>> | null;
  profession?: string | null;
  customModules?: Array<Record<string, any>> | null;
  orderReceipts?: Array<Record<string, any>> | null;
  metaUpdatedAt?: string | null;
  bootstrap?: ScopedBootstrapPayload;
  syncedAt?: string;
  error?: string;
}

export async function apiFetchMemberWorkspace(
  mid: string
): Promise<MemberWorkspaceCloudPayload> {
  try {
    const res = await fetch(`/api/member/workspace/${encodeURIComponent(mid)}`, {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    return (await res.json()) as MemberWorkspaceCloudPayload;
  } catch {
    return { ok: false, error: '無法連線至雲端同步伺服器' };
  }
}

export async function apiSaveMemberWorkspaceRecord(
  mid: string,
  sysType: string,
  record: Record<string, any>
): Promise<{ ok: boolean; record?: Record<string, any>; error?: string }> {
  try {
    const res = await fetch(`/api/member/workspace/${encodeURIComponent(mid)}/record`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify({ sysType, record }),
    });
    return await res.json();
  } catch {
    return { ok: false, error: '雲端同步儲存失敗' };
  }
}

export async function apiSaveMemberWorkspacePacks(
  mid: string,
  packs: string[]
): Promise<{ ok: boolean; unlockedPacks?: string[]; metaUpdatedAt?: string; error?: string }> {
  try {
    const res = await fetch(`/api/member/workspace/${encodeURIComponent(mid)}/packs`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify({ packs }),
    });
    return await res.json();
  } catch {
    return { ok: false, error: '雲端同步模組設定失敗' };
  }
}

export interface SaveMemberWorkspaceMetaInput {
  unlockedPacks?: string[];
  subscriptions?: Record<string, Record<string, any>>;
  profession?: string | null;
  customModules?: Array<Record<string, any>>;
  orderReceipts?: Array<Record<string, any>>;
}

export async function apiSaveMemberWorkspaceMeta(
  mid: string,
  payload: SaveMemberWorkspaceMetaInput
): Promise<{
  ok: boolean;
  unlockedPacks?: string[];
  subscriptions?: Record<string, Record<string, any>>;
  profession?: string | null;
  customModules?: Array<Record<string, any>>;
  orderReceipts?: Array<Record<string, any>>;
  metaUpdatedAt?: string;
  gasSynced?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch(`/api/member/workspace/${encodeURIComponent(mid)}/meta`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch {
    return { ok: false, error: '雲端同步已開通系統設定失敗' };
  }
}

export interface ProvisionCloudWorkspaceResponse {
  ok: boolean;
  vault?: {
    folderId: string;
    folderName: string;
    folderUrl: string;
    spreadsheetId: string;
    spreadsheetName: string;
    spreadsheetUrl: string;
  };
  bootstrap?: ScopedBootstrapPayload;
  message?: string;
  needsGasUpgrade?: boolean;
  error?: string;
}

export async function apiProvisionMemberCloudWorkspace(
  mid: string,
  payload: {
    tabs?: Array<{ sysType: string; tabName: string; canCreate: boolean; readOnly: boolean }>;
    rowsBySys?: Record<string, { tabName: string; columns: string[]; rows: Array<Record<string, string>> }>;
  }
): Promise<ProvisionCloudWorkspaceResponse> {
  try {
    const res = await fetch(`/api/member/workspace/${encodeURIComponent(mid)}/provision-cloud`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return (await res.json()) as ProvisionCloudWorkspaceResponse;
  } catch {
    return { ok: false, message: '無法連線至雲端試算表建置伺服器，請稍後再試' };
  }
}

export interface MemberBreakfastApprovalResponse {
  ok: boolean;
  alreadyApproved?: boolean;
  alreadyActive?: boolean;
  trialStarted?: boolean;
  renewalSubmitted?: boolean;
  status?: BreakfastSystemApprovalStatus;
  shopName?: string;
  planCode?: BreakfastPlanCode | null;
  planAmountNtd?: number | null;
  paymentMethod?: BreakfastPaymentMethod | null;
  paymentRef?: string;
  orderId?: string | null;
  expiresAt?: string | null;
  renewalPending?: boolean;
  isTrial?: boolean;
  trialUsed?: boolean;
  trialStartedAt?: string | null;
  isExpired?: boolean;
  hasActiveAccess?: boolean;
  appliedAt?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  note?: string;
  member?: Member;
  bootstrap?: ScopedBootstrapPayload;
  error?: string;
}

export async function apiMemberRefreshBreakfastStatus(): Promise<MemberBreakfastApprovalResponse> {
  try {
    const res = await fetch('/api/member/breakfast-system/status', {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
    });
    return (await res.json()) as MemberBreakfastApprovalResponse;
  } catch {
    return { ok: false, error: '無法查詢核定狀態，請稍後再試' };
  }
}

export async function apiMemberStartBreakfastTrial(payload?: {
  shopName?: string;
}): Promise<MemberBreakfastApprovalResponse> {
  try {
    const res = await fetch('/api/member/breakfast-system/start-trial', {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(payload || {}),
    });
    return (await res.json()) as MemberBreakfastApprovalResponse;
  } catch {
    return { ok: false, error: '開通 30 天免費體驗連線異常，請稍後再試' };
  }
}

export async function apiMemberApplyBreakfastSystem(payload: {
  shopName?: string;
  planCode?: BreakfastPlanCode;
  paymentMethod?: BreakfastPaymentMethod;
  paymentRef?: string;
  note?: string;
  isRenewal?: boolean;
}): Promise<MemberBreakfastApprovalResponse> {
  try {
    const res = await fetch('/api/member/breakfast-system/apply', {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return (await res.json()) as MemberBreakfastApprovalResponse;
  } catch {
    return { ok: false, error: '送出早餐店系統購買／核定申請連線異常' };
  }
}

export async function apiHqSetMemberBreakfastApproval(
  mid: string,
  payload: {
    status: BreakfastSystemApprovalStatus;
    shopName?: string;
    planCode?: BreakfastPlanCode;
    paymentRef?: string;
    note?: string;
  }
): Promise<HqDbMutationResponse> {
  try {
    const res = await fetch(`/api/hq/breakfast-approvals/${encodeURIComponent(mid)}`, {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      }),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return (await res.json()) as HqDbMutationResponse;
  } catch {
    return { ok: false, error: '更新會員早餐店系統核定狀態連線異常' };
  }
}




