/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  CloudUpload,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CIVIC_ROLE_META, type CivicRoleId } from './civicOfficeData';

export interface CivicVaultInfo {
  cloudDbId: string;
  role: CivicRoleId;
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
}

export interface CivicVaultListSummary extends CivicVaultInfo {
  caseCount: number;
  eventCount: number;
  careCount: number;
}

export interface CivicCloudVaultPanelProps {
  role: CivicRoleId;
  officeName: string;
  districtLabel: string;
  activeVault: CivicVaultInfo | null;
  allVaults: CivicVaultListSummary[];
  busy: boolean;
  syncing: boolean;
  onProvisionVault: (forceNew: boolean) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onPullByCloudDbId: (cloudDbId: string) => Promise<void>;
  onBindCustomSpreadsheet: (
    spreadsheetInput: string,
    spreadsheetName: string,
    folderInput: string
  ) => Promise<void>;
  onExportWorkbookBundle: () => void;
  onRefreshVaultList: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '尚未同步';
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${day} ${hh}:${mm}`;
  } catch {
    return iso;
  }
}

function buildPrivateCivicGasCode(vault: CivicVaultInfo | null, officeName: string, roleLabel: string): string {
  const dbId = vault?.cloudDbId || 'CIVIC-DB-AUTO';
  const sheetId =
    vault && vault.spreadsheetMode !== 'local_sheet_id'
      ? vault.spreadsheetId
      : '請貼上您的Google試算表ID或留空自動新建';

  return `/**
 * ${officeName}（${roleLabel}）獨立雲端資料庫 & Google 試算表同步腳本
 * 專屬雲端資料庫 ID：${dbId}
 * 使用方式：開啟 Google 試算表 -> 擴充功能 -> Apps Script -> 貼上本段程式 -> 部署為網路應用程式
 */
var CIVIC_CLOUD_DB_ID = "${dbId}";
var TARGET_SPREADSHEET_ID = "${sheetId}";

function initCivicSpreadsheet_() {
  var ss = TARGET_SPREADSHEET_ID && TARGET_SPREADSHEET_ID.indexOf("請貼上") === -1
    ? SpreadsheetApp.openById(TARGET_SPREADSHEET_ID)
    : SpreadsheetApp.create("${officeName}（${roleLabel}獨立選服試算表）");

  var schemas = {
    "選民服務與會勘追蹤": ["案號", "類別", "案件主旨", "陳情人", "聯絡電話", "會勘地點", "權責單位", "狀態", "處理進度", "更新日期"],
    "紅白帖與跑攤行程": ["日期", "時段", "類別", "主家活動名稱", "地點會場", "出席方式", "花籃輓聯備註", "關係備註", "已完成"],
    "獨居長輩與弱勢關懷": ["姓名", "鄰別", "住址", "聯絡電話", "關懷標籤", "重點關懷", "最近訪視", "訪視物資紀錄"],
    "里鄰廣播與防災公告": ["更新時間", "公告標題", "廣播內容"]
  };

  Object.keys(schemas).forEach(function(tabName) {
    var sh = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
    if (sh.getLastRow() === 0) {
      sh.appendRow(schemas[tabName]);
      sh.setFrozenRows(1);
    }
  });
  return ss;
}

function doPost(e) {
  var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  var ss = initCivicSpreadsheet_();
  var rowsBySys = body.rowsBySys || {};
  Object.keys(rowsBySys).forEach(function(key) {
    var block = rowsBySys[key];
    if (!block || !block.tabName || !block.columns) return;
    var sh = ss.getSheetByName(block.tabName) || ss.insertSheet(block.tabName);
    sh.clearContents();
    sh.appendRow(block.columns);
    (block.rows || []).forEach(function(r) {
      sh.appendRow(block.columns.map(function(col) { return r[col] || ""; }));
    });
  });
  return ContentService.createTextOutput(JSON.stringify({
    success: true,
    cloudDbId: CIVIC_CLOUD_DB_ID,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl()
  })).setMimeType(ContentService.MimeType.JSON);
}`;
}

export const CivicCloudVaultPanel: React.FC<CivicCloudVaultPanelProps> = ({
  role,
  officeName,
  districtLabel,
  activeVault,
  allVaults,
  busy,
  syncing,
  onProvisionVault,
  onSyncNow,
  onPullByCloudDbId,
  onBindCustomSpreadsheet,
  onExportWorkbookBundle,
  onRefreshVaultList,
  onShowToast,
}) => {
  const roleMeta = CIVIC_ROLE_META[role];
  const [pullDbIdInput, setPullDbIdInput] = useState('');
  const [customSheetInput, setCustomSheetInput] = useState('');
  const [customSheetName, setCustomSheetName] = useState('');
  const [customFolderInput, setCustomFolderInput] = useState('');
  const [showGasCode, setShowGasCode] = useState(false);

  const privateGasCode = useMemo(
    () => buildPrivateCivicGasCode(activeVault, officeName, roleMeta.shortLabel),
    [activeVault, officeName, roleMeta.shortLabel]
  );

  const copyText = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onShowToast(`已複製${label}`);
    } catch {
      onShowToast('複製失敗，請手動選取');
    }
  };

  const handleBindSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSheetInput.trim()) {
      onShowToast('請輸入 Google 試算表 ID 或完整試算表網址');
      return;
    }
    await onBindCustomSpreadsheet(customSheetInput, customSheetName, customFolderInput);
    setCustomSheetInput('');
    setCustomSheetName('');
    setCustomFolderInput('');
  };

  const handlePullSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pullDbIdInput.trim()) {
      onShowToast('請輸入要載入的獨立雲端資料庫 ID（例：CIVIC-DB-CNL-XXXXXX）');
      return;
    }
    await onPullByCloudDbId(pullDbIdInput.trim().toUpperCase());
    setPullDbIdInput('');
  };

  const modeBadge =
    activeVault?.spreadsheetMode === 'google_live'
      ? { text: '已自動建立真實 Google 試算表', className: 'text-emerald-300' }
      : activeVault?.spreadsheetMode === 'custom_bound'
        ? { text: '已綁定自有 Google 試算表', className: 'text-sky-300' }
        : { text: '已配發獨立試算表識別 ID（可綁定自有 Google 表單）', className: 'text-amber-300' };

  return (
    <section className="space-y-5">
      {/* Primary Active Role Independent Cloud DB & Spreadsheet ID Card */}
      <div className="rounded-xl border border-emerald-500/45 bg-[#10182A] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-400" />
              <span>{roleMeta.shortLabel}專屬・獨立雲端資料庫 ID 與試算表 ID</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              立法委員、縣市議員、里長與鄰長各自獨立資料庫與試算表 ID，資料嚴格隔離不混雜，支援跨手機電腦同步
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing || busy || !activeVault}
              onClick={() => void onSyncNow()}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {syncing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudUpload className="w-4 h-4" />
              )}
              <span>{syncing ? '同步中...' : '立即同步至雲端與試算表'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onProvisionVault(true)}
              className="h-10 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] disabled:bg-slate-800 text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>自動新配發一組獨立 ID</span>
            </button>
          </div>
        </div>

        {/* Two Core ID Readouts */}
        {activeVault ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Independent Cloud Database ID */}
            <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>獨立雲端資料庫 ID（跨裝置同步鑰匙）</span>
                </span>
                <span className="font-mono tabular-nums text-[11px]">
                  同步 {activeVault.syncCount} 次
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5">
                <code className="text-base sm:text-lg font-mono font-black text-emerald-300 tracking-wide truncate">
                  {activeVault.cloudDbId}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(activeVault.cloudDbId, '獨立雲端資料庫 ID')}
                  className="h-8 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>複製 ID</span>
                </button>
              </div>

              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>身分：{activeVault.roleLabel}</span>
                <span>·</span>
                <span>單位：{officeName || activeVault.officeName}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  最後同步：{formatDateTime(activeVault.lastSyncedAt)}
                </span>
              </div>
            </div>

            {/* Independent Spreadsheet ID */}
            <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-sky-300 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>獨立 Google 試算表 ID</span>
                </span>
                <span className={`text-[11px] font-bold ${modeBadge.className}`}>
                  {modeBadge.text}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5">
                <code className="text-sm sm:text-base font-mono font-black text-sky-300 tracking-wide truncate">
                  {activeVault.spreadsheetId}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(activeVault.spreadsheetId, '獨立試算表 ID')}
                  className="h-8 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>複製 ID</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-400 truncate">
                  名稱：{activeVault.spreadsheetName}
                </span>
                <div className="flex items-center gap-2">
                  {activeVault.spreadsheetUrl && (
                    <a
                      href={activeVault.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 rounded-md bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>開啟 Google 試算表</span>
                    </a>
                  )}
                  {activeVault.folderUrl && (
                    <a
                      href={activeVault.folderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <FolderOpen className="w-3 h-3 text-[#E5A93B]" />
                      <span>雲端資料夾</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onExportWorkbookBundle}
                    className="h-8 px-2.5 rounded-md bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>下載完整試算表匯入檔</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B111E] py-8 px-4 text-center space-y-3">
            <Cloud className="w-8 h-8 text-slate-500 mx-auto" />
            <div className="text-sm font-bold text-white">
              正在為「{roleMeta.shortLabel}」準備專屬獨立雲端資料庫 ID 與試算表 ID...
            </div>
            <button
              type="button"
              onClick={() => void onProvisionVault(false)}
              className="h-10 px-5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
            >
              立即自動配發獨立 ID
            </button>
          </div>
        )}
      </div>

      {/* 2-Column Utility Row: Bind Custom Google Spreadsheet + Cross-Device Pull by DB ID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bind Own Google Spreadsheet ID */}
        <form
          onSubmit={handleBindSubmit}
          className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3"
        >
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-sky-400" />
              <span>綁定自有 Google 試算表 ID（選用）</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              若服務處已有慣用的 Google 試算表，直接貼上「試算表網址」或「試算表 ID」，系統會自動擷取並完成專屬綁定
            </p>
          </div>

          <div className="space-y-2.5">
            <input
              type="text"
              value={customSheetInput}
              onChange={(e) => setCustomSheetInput(e.target.value)}
              placeholder="貼上 Google 試算表網址或 ID（例：1BxiMVs0XRA5nFMd...）"
              className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={customSheetName}
                onChange={(e) => setCustomSheetName(e.target.value)}
                placeholder="自訂試算表名稱（選填）"
                className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
              />
              <input
                type="text"
                value={customFolderInput}
                onChange={(e) => setCustomFolderInput(e.target.value)}
                placeholder="Google Drive 資料夾網址或 ID（選填）"
                className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!activeVault || busy}
                className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>儲存綁定此試算表 ID</span>
              </button>
            </div>
          </div>
        </form>

        {/* Cross-Device Team Sync by Cloud Database ID */}
        <form
          onSubmit={handlePullSubmit}
          className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4 text-[#E5A93B]" />
                <span>團隊跨裝置連線・依雲端資料庫 ID 回讀同步</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                將服務處的「獨立雲端資料庫 ID」交給秘書、主任或里幹事，在另一台手機或電腦輸入即可立即載入完整選服、紅白帖與關懷資料
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={pullDbIdInput}
                onChange={(e) => setPullDbIdInput(e.target.value)}
                placeholder="輸入雲端資料庫 ID（例：CIVIC-DB-CNL-A1B2C3）"
                className="flex-1 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold uppercase"
              />
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                載入同步
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
            提示：每個角色（立委／議員／里長／鄰長）在系統中皆各自保存獨立資料庫 ID，上方切換角色時會自動切換為該角色的專屬雲端資料庫與試算表 ID。
          </div>
        </form>
      </div>

      {/* All Provisioned Civic Independent Cloud Databases Table */}
      <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              已自動建檔之各公職獨立雲端資料庫清單（{allVaults.length} 組）
            </h3>
            <p className="text-xs text-slate-400">
              可快速切換檢視立法委員、縣市議員、里長、鄰長各自獨立的資料庫 ID 與試算表 ID
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRefreshVaultList()}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>重新整理清單</span>
          </button>
        </div>

        {allVaults.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            尚無其他已建立的公職獨立雲端資料庫。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-bold">公職身分</th>
                  <th className="py-2.5 px-3 font-bold">服務處／里鄰名稱</th>
                  <th className="py-2.5 px-3 font-bold">獨立雲端資料庫 ID</th>
                  <th className="py-2.5 px-3 font-bold">獨立試算表 ID</th>
                  <th className="py-2.5 px-3 font-bold text-right">資料筆數</th>
                  <th className="py-2.5 pl-3 font-bold text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {allVaults.map((v) => {
                  const isCurrent = activeVault?.cloudDbId === v.cloudDbId;
                  return (
                    <tr
                      key={v.cloudDbId}
                      className={isCurrent ? 'bg-emerald-950/25' : 'hover:bg-slate-900/50'}
                    >
                      <td className="py-2.5 pr-3 font-bold text-[#E5A93B] whitespace-nowrap">
                        {v.roleLabel}
                      </td>
                      <td className="py-2.5 px-3 text-white font-semibold">
                        <div>{v.officeName}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {formatDateTime(v.lastSyncedAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-300 whitespace-nowrap">
                        {v.cloudDbId}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-sky-300 max-w-[200px] truncate">
                        {v.spreadsheetId}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        選服 {v.caseCount} · 行程 {v.eventCount} · 關懷 {v.careCount}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        {isCurrent ? (
                          <span className="text-emerald-400 font-bold">目前使用中</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onPullByCloudDbId(v.cloudDbId)}
                            className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold cursor-pointer"
                          >
                            切換載入
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Optional Private Google Apps Script Generator for 100% Private Google Sheets */}
      <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
              <Code2 className="w-4 h-4 text-[#E5A93B]" />
              <span>私有 Google 試算表專用 Apps Script（Code.gs）</span>
            </h3>
            <p className="text-xs text-slate-400">
              若需直接將 4 大選服分頁寫入公職人員個人 Google 雲端硬碟試算表，可一鍵複製此專屬客製腳本
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText(privateGasCode, '專屬獨立試算表 Code.gs')}
              className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>複製專屬 Code.gs</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGasCode((v) => !v)}
              className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              {showGasCode ? '隱藏程式碼' : '檢視程式碼'}
            </button>
          </div>
        </div>

        {showGasCode && (
          <pre className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-200 overflow-x-auto max-h-72 leading-relaxed">
            {privateGasCode}
          </pre>
        )}
      </div>
    </section>
  );
};
