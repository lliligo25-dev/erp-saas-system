/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Independent Cloud Database ID & Google Spreadsheet ID Provisioning Service
 * for Taiwan Civic Officials (立法委員 / 縣市議員 / 里長 / 鄰長).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { provisionMemberCloudWorkspaceViaGas } from './gasBridgeForwarder.ts';

export type CivicVaultRoleId =
  | 'legislator'
  | 'councilor'
  | 'village_chief'
  | 'neighborhood_chief';

export interface CivicVaultSnapshotPayload {
  role: CivicVaultRoleId;
  officeName: string;
  districtLabel: string;
  cases: any[];
  events: any[];
  careResidents: any[];
  broadcastTitle: string;
  broadcastScript: string;
}

export interface CivicCloudVaultRecord {
  cloudDbId: string;
  role: CivicVaultRoleId;
  roleLabel: string;
  officeName: string;
  districtLabel: string;
  spreadsheetId: string;
  spreadsheetName: string;
  spreadsheetUrl: string;
  spreadsheetMode: 'google_live' | 'custom_bound' | 'local_sheet_id';
  folderId: string;
  folderUrl: string;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt: string;
  syncCount: number;
  snapshot: CivicVaultSnapshotPayload;
}

const ROLE_PREFIX: Record<CivicVaultRoleId, string> = {
  legislator: 'LEG',
  councilor: 'CNL',
  village_chief: 'VLG',
  neighborhood_chief: 'NBH',
};

const ROLE_LABELS: Record<CivicVaultRoleId, string> = {
  legislator: '立法委員',
  councilor: '縣市議員',
  village_chief: '里長',
  neighborhood_chief: '鄰長',
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VAULT_FILE = path.join(DATA_DIR, 'civic_cloud_vaults.json');

let vaultStore: Record<string, CivicCloudVaultRecord> = {};
let loaded = false;

function ensureLoaded(): void {
  if (loaded) return;
  loaded = true;
  try {
    if (fs.existsSync(VAULT_FILE)) {
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        vaultStore = parsed as Record<string, CivicCloudVaultRecord>;
      }
    }
  } catch {
    vaultStore = {};
  }
}

function persistStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(VAULT_FILE, JSON.stringify(vaultStore, null, 2), 'utf8');
  } catch {
    // ignore disk write issues in read-only sandboxes
  }
}

export function normalizeRoleId(raw: unknown): CivicVaultRoleId {
  const val = String(raw || '').trim();
  if (
    val === 'legislator' ||
    val === 'councilor' ||
    val === 'village_chief' ||
    val === 'neighborhood_chief'
  ) {
    return val;
  }
  return 'councilor';
}

export function generateIndependentCloudDbId(role: CivicVaultRoleId): string {
  const prefix = ROLE_PREFIX[role];
  const hex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CIVIC-DB-${prefix}-${hex}`;
}

export function generateLocalSpreadsheetId(role: CivicVaultRoleId): string {
  const prefix = ROLE_PREFIX[role];
  const token = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `GS-CIVIC-${prefix}-${token}`;
}

export function extractSpreadsheetIdFromInput(input: string): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{12,})/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  const clean = trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, 120);
}

export function extractFolderIdFromInput(input: string): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  const clean = trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, 120);
}

function isRealGoogleSheetId(id: string): boolean {
  const s = String(id || '').trim();
  return Boolean(s && !s.startsWith('GS-CIVIC-') && !s.startsWith('GSHEET-') && s.length >= 20);
}

function buildRowsBySysFromSnapshot(snapshot: CivicVaultSnapshotPayload): Record<
  string,
  { tabName: string; columns: string[]; rows: Array<Record<string, string>> }
> {
  const casesRows = (Array.isArray(snapshot.cases) ? snapshot.cases : [])
    .slice(0, 200)
    .map((c: any) => ({
      案號: String(c?.caseNo || ''),
      類別: String(c?.category || ''),
      案件主旨: String(c?.title || ''),
      陳情人: String(c?.constituentName || ''),
      聯絡電話: String(c?.phone || ''),
      會勘地點: String(c?.location || ''),
      權責單位: String(c?.agency || ''),
      狀態: String(c?.status || ''),
      處理進度: String(c?.progressNote || ''),
      更新日期: String(c?.updatedAt || ''),
    }));

  const eventsRows = (Array.isArray(snapshot.events) ? snapshot.events : [])
    .slice(0, 200)
    .map((e: any) => ({
      日期: String(e?.date || ''),
      時段: String(e?.timeSlot || ''),
      類別: String(e?.type || ''),
      主家活動名稱: String(e?.hostFamily || ''),
      地點會場: String(e?.venue || ''),
      出席方式: String(e?.attendMode || ''),
      花籃輓聯備註: String(e?.giftNote || ''),
      關係備註: String(e?.relationNote || ''),
      已完成: e?.done ? '是' : '否',
    }));

  const careRows = (Array.isArray(snapshot.careResidents) ? snapshot.careResidents : [])
    .slice(0, 200)
    .map((r: any) => ({
      姓名: String(r?.name || ''),
      鄰別: String(r?.neighborNo || ''),
      住址: String(r?.address || ''),
      聯絡電話: String(r?.contactPhone || ''),
      關懷標籤: String(r?.careTag || ''),
      重點關懷: r?.urgentFlag ? '是' : '否',
      最近訪視: String(r?.lastVisitDate || ''),
      訪視物資紀錄: String(r?.lastAidNote || ''),
    }));

  const broadcastRows = [
    {
      更新時間: new Date().toISOString().slice(0, 16).replace('T', ' '),
      公告標題: String(snapshot.broadcastTitle || ''),
      廣播內容: String(snapshot.broadcastScript || ''),
    },
  ];

  return {
    CIVIC_CASES: {
      tabName: '選民服務與會勘追蹤',
      columns: ['案號', '類別', '案件主旨', '陳情人', '聯絡電話', '會勘地點', '權責單位', '狀態', '處理進度', '更新日期'],
      rows: casesRows,
    },
    CIVIC_EVENTS: {
      tabName: '紅白帖與跑攤行程',
      columns: ['日期', '時段', '類別', '主家活動名稱', '地點會場', '出席方式', '花籃輓聯備註', '關係備註', '已完成'],
      rows: eventsRows,
    },
    CIVIC_CARE: {
      tabName: '獨居長輩與弱勢關懷',
      columns: ['姓名', '鄰別', '住址', '聯絡電話', '關懷標籤', '重點關懷', '最近訪視', '訪視物資紀錄'],
      rows: careRows,
    },
    CIVIC_BROADCAST: {
      tabName: '里鄰廣播與防災公告',
      columns: ['更新時間', '公告標題', '廣播內容'],
      rows: broadcastRows,
    },
  };
}

export async function provisionCivicCloudVault(input: {
  role: CivicVaultRoleId;
  officeName: string;
  districtLabel: string;
  existingCloudDbId?: string;
  forceNew?: boolean;
  snapshot?: Partial<CivicVaultSnapshotPayload>;
}): Promise<{
  ok: boolean;
  vault: CivicCloudVaultRecord;
  gasProvisioned: boolean;
  message: string;
}> {
  ensureLoaded();
  const role = normalizeRoleId(input.role);
  const roleLabel = ROLE_LABELS[role];
  const officeName = String(input.officeName || `${roleLabel}服務處`).trim().slice(0, 80);
  const districtLabel = String(input.districtLabel || '').trim().slice(0, 120);
  const now = new Date().toISOString();

  const existingId = String(input.existingCloudDbId || '').trim().toUpperCase();
  const existingRecord =
    !input.forceNew && existingId && vaultStore[existingId] ? vaultStore[existingId] : null;

  const cloudDbId = existingRecord ? existingRecord.cloudDbId : generateIndependentCloudDbId(role);

  const snapshot: CivicVaultSnapshotPayload = {
    role,
    officeName,
    districtLabel,
    cases: Array.isArray(input.snapshot?.cases)
      ? input.snapshot!.cases
      : existingRecord?.snapshot.cases || [],
    events: Array.isArray(input.snapshot?.events)
      ? input.snapshot!.events
      : existingRecord?.snapshot.events || [],
    careResidents: Array.isArray(input.snapshot?.careResidents)
      ? input.snapshot!.careResidents
      : existingRecord?.snapshot.careResidents || [],
    broadcastTitle:
      typeof input.snapshot?.broadcastTitle === 'string'
        ? input.snapshot.broadcastTitle
        : existingRecord?.snapshot.broadcastTitle || '',
    broadcastScript:
      typeof input.snapshot?.broadcastScript === 'string'
        ? input.snapshot.broadcastScript
        : existingRecord?.snapshot.broadcastScript || '',
  };

  let spreadsheetId = existingRecord?.spreadsheetId || generateLocalSpreadsheetId(role);
  let spreadsheetName =
    existingRecord?.spreadsheetName || `${officeName}（${roleLabel}獨立選服試算表）`;
  let spreadsheetUrl = existingRecord?.spreadsheetUrl || '';
  let spreadsheetMode: CivicCloudVaultRecord['spreadsheetMode'] =
    existingRecord?.spreadsheetMode || 'local_sheet_id';
  let folderId = existingRecord?.folderId || '';
  let folderUrl = existingRecord?.folderUrl || '';
  let gasProvisioned = false;
  let message = `已自動配發「${roleLabel}」獨立雲端資料庫 ID（${cloudDbId}）與獨立試算表 ID（${spreadsheetId}）`;

  // Attempt automatic real Google Spreadsheet provisioning via configured GAS Web App if not custom-bound
  if (spreadsheetMode !== 'custom_bound') {
    try {
      const rowsBySys = buildRowsBySysFromSnapshot(snapshot);
      const gasResult = await provisionMemberCloudWorkspaceViaGas({
        memberMid: cloudDbId,
        memberName: `${roleLabel}-${officeName}`,
        tabs: [
          { sysType: 'CIVIC_CASES', tabName: '選民服務與會勘追蹤', canCreate: true, readOnly: false },
          { sysType: 'CIVIC_EVENTS', tabName: '紅白帖與跑攤行程', canCreate: true, readOnly: false },
          { sysType: 'CIVIC_CARE', tabName: '獨居長輩與弱勢關懷', canCreate: true, readOnly: false },
          { sysType: 'CIVIC_BROADCAST', tabName: '里鄰廣播與防災公告', canCreate: true, readOnly: false },
        ],
        rowsBySys,
      });

      if (gasResult.ok && gasResult.spreadsheetId && gasResult.spreadsheetUrl) {
        spreadsheetId = gasResult.spreadsheetId;
        spreadsheetName = gasResult.spreadsheetName || spreadsheetName;
        spreadsheetUrl = gasResult.spreadsheetUrl;
        spreadsheetMode = 'google_live';
        folderId = gasResult.folderId || folderId;
        folderUrl = gasResult.folderUrl || folderUrl;
        gasProvisioned = true;
        message = `已自動建立獨立雲端資料庫（${cloudDbId}）並於 Google Drive 建好專屬試算表（${spreadsheetId}）！`;
      }
    } catch {
      // Gracefully keep independent server cloud DB + local spreadsheet ID
    }
  }

  const record: CivicCloudVaultRecord = {
    cloudDbId,
    role,
    roleLabel,
    officeName,
    districtLabel,
    spreadsheetId,
    spreadsheetName,
    spreadsheetUrl,
    spreadsheetMode,
    folderId,
    folderUrl,
    createdAt: existingRecord?.createdAt || now,
    updatedAt: now,
    lastSyncedAt: now,
    syncCount: (existingRecord?.syncCount || 0) + 1,
    snapshot,
  };

  vaultStore[cloudDbId] = record;
  persistStore();

  return {
    ok: true,
    vault: record,
    gasProvisioned,
    message,
  };
}

export async function syncCivicCloudVault(input: {
  cloudDbId: string;
  snapshot: CivicVaultSnapshotPayload;
}): Promise<{
  ok: boolean;
  vault?: CivicCloudVaultRecord;
  gasSynced: boolean;
  message: string;
}> {
  ensureLoaded();
  const cleanId = String(input.cloudDbId || '').trim().toUpperCase();
  if (!cleanId) {
    return { ok: false, gasSynced: false, message: '請先提供有效的獨立雲端資料庫 ID' };
  }

  const existing = vaultStore[cleanId];
  const role = normalizeRoleId(input.snapshot?.role || existing?.role);
  const roleLabel = ROLE_LABELS[role];
  const now = new Date().toISOString();

  const officeName = String(
    input.snapshot?.officeName || existing?.officeName || `${roleLabel}服務處`
  )
    .trim()
    .slice(0, 80);
  const districtLabel = String(
    input.snapshot?.districtLabel ?? existing?.districtLabel ?? ''
  )
    .trim()
    .slice(0, 120);

  const record: CivicCloudVaultRecord = {
    cloudDbId: cleanId,
    role,
    roleLabel,
    officeName,
    districtLabel,
    spreadsheetId: existing?.spreadsheetId || generateLocalSpreadsheetId(role),
    spreadsheetName: existing?.spreadsheetName || `${officeName}（${roleLabel}獨立選服試算表）`,
    spreadsheetUrl: existing?.spreadsheetUrl || '',
    spreadsheetMode: existing?.spreadsheetMode || 'local_sheet_id',
    folderId: existing?.folderId || '',
    folderUrl: existing?.folderUrl || '',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    lastSyncedAt: now,
    syncCount: (existing?.syncCount || 0) + 1,
    snapshot: {
      role,
      officeName,
      districtLabel,
      cases: Array.isArray(input.snapshot?.cases) ? input.snapshot.cases : [],
      events: Array.isArray(input.snapshot?.events) ? input.snapshot.events : [],
      careResidents: Array.isArray(input.snapshot?.careResidents)
        ? input.snapshot.careResidents
        : [],
      broadcastTitle: String(input.snapshot?.broadcastTitle || ''),
      broadcastScript: String(input.snapshot?.broadcastScript || ''),
    },
  };

  let gasSynced = false;
  if (record.spreadsheetMode === 'google_live' || record.spreadsheetMode === 'local_sheet_id') {
    try {
      const rowsBySys = buildRowsBySysFromSnapshot(record.snapshot);
      const gasResult = await provisionMemberCloudWorkspaceViaGas({
        memberMid: cleanId,
        memberName: `${roleLabel}-${officeName}`,
        rowsBySys,
      });
      if (gasResult.ok && gasResult.spreadsheetId && gasResult.spreadsheetUrl) {
        record.spreadsheetId = gasResult.spreadsheetId;
        record.spreadsheetName = gasResult.spreadsheetName || record.spreadsheetName;
        record.spreadsheetUrl = gasResult.spreadsheetUrl;
        record.spreadsheetMode = 'google_live';
        if (gasResult.folderId) record.folderId = gasResult.folderId;
        if (gasResult.folderUrl) record.folderUrl = gasResult.folderUrl;
        gasSynced = true;
      }
    } catch {
      // keep server sync success
    }
  }

  vaultStore[cleanId] = record;
  persistStore();

  return {
    ok: true,
    vault: record,
    gasSynced,
    message: gasSynced
      ? `已同步至獨立雲端資料庫（${cleanId}）並更新 Google 試算表（${record.spreadsheetId}）`
      : `已同步儲存至獨立雲端資料庫（${cleanId}），團隊成員憑此 ID 即可跨裝置讀取最新資料`,
  };
}

export function getCivicCloudVault(cloudDbId: string): CivicCloudVaultRecord | null {
  ensureLoaded();
  const cleanId = String(cloudDbId || '').trim().toUpperCase();
  if (!cleanId) return null;
  return vaultStore[cleanId] || null;
}

export function bindCustomSpreadsheetToCivicVault(input: {
  cloudDbId: string;
  spreadsheetInput: string;
  spreadsheetName?: string;
  folderInput?: string;
}): { ok: boolean; vault?: CivicCloudVaultRecord; message: string } {
  ensureLoaded();
  const cleanId = String(input.cloudDbId || '').trim().toUpperCase();
  const existing = vaultStore[cleanId];
  if (!existing) {
    return { ok: false, message: '找不到該雲端資料庫 ID，請先自動配發資料庫' };
  }

  const parsedSheetId = extractSpreadsheetIdFromInput(input.spreadsheetInput);
  if (!parsedSheetId || parsedSheetId.length < 8) {
    return { ok: false, message: '請輸入有效的 Google 試算表 ID 或試算表完整網址' };
  }

  const parsedFolderId = extractFolderIdFromInput(input.folderInput || '');
  const now = new Date().toISOString();
  const isGoogle = isRealGoogleSheetId(parsedSheetId);

  const updated: CivicCloudVaultRecord = {
    ...existing,
    spreadsheetId: parsedSheetId,
    spreadsheetName:
      String(input.spreadsheetName || '').trim() ||
      existing.spreadsheetName ||
      `${existing.officeName}專屬試算表`,
    spreadsheetUrl: isGoogle
      ? `https://docs.google.com/spreadsheets/d/${parsedSheetId}/edit`
      : existing.spreadsheetUrl,
    spreadsheetMode: isGoogle ? 'custom_bound' : 'local_sheet_id',
    folderId: parsedFolderId || existing.folderId,
    folderUrl: parsedFolderId
      ? `https://drive.google.com/drive/folders/${parsedFolderId}`
      : existing.folderUrl,
    updatedAt: now,
  };

  vaultStore[cleanId] = updated;
  persistStore();

  return {
    ok: true,
    vault: updated,
    message: `已成功綁定專屬試算表 ID：${parsedSheetId}`,
  };
}

export function listCivicCloudVaults(): Array<Omit<CivicCloudVaultRecord, 'snapshot'> & {
  caseCount: number;
  eventCount: number;
  careCount: number;
}> {
  ensureLoaded();
  return Object.values(vaultStore)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(({ snapshot, ...meta }) => ({
      ...meta,
      caseCount: Array.isArray(snapshot?.cases) ? snapshot.cases.length : 0,
      eventCount: Array.isArray(snapshot?.events) ? snapshot.events.length : 0,
      careCount: Array.isArray(snapshot?.careResidents) ? snapshot.careResidents.length : 0,
    }));
}
