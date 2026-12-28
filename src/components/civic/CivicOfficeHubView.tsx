/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  Landmark,
  Loader2,
  Megaphone,
  Mic,
  Phone,
  Plus,
  Printer,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  BROADCAST_TEMPLATES,
  CIVIC_ROLE_META,
  DEFAULT_CARE_RESIDENTS,
  DEFAULT_CIVIC_EVENTS,
  DEFAULT_SERVICE_CASES,
  SERVICE_CATEGORIES,
  type CareResidentRecord,
  type CasePriority,
  type CaseStatus,
  type CivicAttendMode,
  type CivicEventType,
  type CivicRoleId,
  type CivicRunEvent,
  type ConstituentServiceCase,
} from './civicOfficeData';
import { CivicMediaLiveStudioPanel } from './CivicMediaLiveStudioPanel';
import {
  CivicCloudVaultPanel,
  type CivicVaultInfo,
  type CivicVaultListSummary,
} from './CivicCloudVaultPanel';

export interface CivicOfficeHubViewProps {
  defaultDisplayName?: string;
  onExit: () => void;
  exitLabel?: string;
  onOpenStageHost?: (tab?: 'ceremony' | 'gala' | 'karaoke') => void;
  onOpenAiResearch?: () => void;
  onOpenLiveRoom?: (roomId: string) => void;
}

type CivicWorkspaceTab =
  | 'cases'
  | 'events'
  | 'media_live'
  | 'broadcast'
  | 'care'
  | 'ai_draft'
  | 'cloud_db';

const VAULTS_BY_ROLE_STORAGE_KEY = 'ais_civic_vaults_by_role_v1';

function loadVaultsByRole(): Partial<Record<CivicRoleId, CivicVaultInfo>> {
  try {
    const raw = localStorage.getItem(VAULTS_BY_ROLE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface SavedCivicOfficeState {
  role: CivicRoleId;
  officeName: string;
  districtLabel: string;
  cases: ConstituentServiceCase[];
  events: CivicRunEvent[];
  careResidents: CareResidentRecord[];
  broadcastTitle: string;
  broadcastScript: string;
}

const STORAGE_KEY = 'ais_civic_office_hub_v1';

function loadCivicState(): SavedCivicOfficeState {
  const defaultMeta = CIVIC_ROLE_META.councilor;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedCivicOfficeState>;
      const role: CivicRoleId =
        parsed.role && parsed.role in CIVIC_ROLE_META ? parsed.role : 'councilor';
      const meta = CIVIC_ROLE_META[role];
      return {
        role,
        officeName: parsed.officeName || meta.defaultOfficeName,
        districtLabel: parsed.districtLabel || meta.defaultDistrict,
        cases: Array.isArray(parsed.cases) ? parsed.cases : DEFAULT_SERVICE_CASES,
        events: Array.isArray(parsed.events) ? parsed.events : DEFAULT_CIVIC_EVENTS,
        careResidents: Array.isArray(parsed.careResidents)
          ? parsed.careResidents
          : DEFAULT_CARE_RESIDENTS,
        broadcastTitle: parsed.broadcastTitle || BROADCAST_TEMPLATES[0].title,
        broadcastScript: parsed.broadcastScript || BROADCAST_TEMPLATES[0].script,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    role: 'councilor',
    officeName: defaultMeta.defaultOfficeName,
    districtLabel: defaultMeta.defaultDistrict,
    cases: DEFAULT_SERVICE_CASES,
    events: DEFAULT_CIVIC_EVENTS,
    careResidents: DEFAULT_CARE_RESIDENTS,
    broadcastTitle: BROADCAST_TEMPLATES[0].title,
    broadcastScript: BROADCAST_TEMPLATES[0].script,
  };
}

const CASE_STATUS_META: Record<CaseStatus, { label: string; className: string }> = {
  new: { label: '新受理', className: 'bg-sky-950/80 text-sky-300 border-sky-500/60' },
  dispatched: { label: '已派案會勘', className: 'bg-amber-950/80 text-amber-300 border-amber-500/60' },
  in_progress: { label: '處理追蹤中', className: 'bg-indigo-950/80 text-indigo-200 border-indigo-500/60' },
  resolved: { label: '已結案回覆', className: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/60' },
};

const PRIORITY_META: Record<CasePriority, { label: string; className: string }> = {
  urgent: { label: '緊急', className: 'bg-rose-950/80 text-rose-300 border-rose-500/60' },
  high: { label: '優先', className: 'bg-amber-950/80 text-amber-200 border-amber-500/50' },
  normal: { label: '一般', className: 'bg-slate-800 text-slate-300 border-slate-700' },
};

const EVENT_TYPE_META: Record<CivicEventType, { label: string; className: string }> = {
  wedding: { label: '紅帖・喜宴', className: 'bg-rose-950/70 text-rose-200 border-rose-500/50' },
  funeral: { label: '白帖・追思公奠', className: 'bg-slate-900 text-slate-200 border-slate-500' },
  temple: { label: '宮廟慶典', className: 'bg-amber-950/70 text-amber-200 border-amber-500/50' },
  community: { label: '社區里鄰活動', className: 'bg-sky-950/70 text-sky-200 border-sky-500/50' },
};

const ATTEND_MODE_LABELS: Record<CivicAttendMode, string> = {
  self: '親自出席',
  staff: '主任／秘書代跑',
  flower: '致贈花籃／蘭花',
  banner: '輓聯／中堂致意',
  pending: '待安排確認',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function escapeCsvCell(val: string): string {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

function downloadCsvFile(filename: string, headers: string[], rows: string[][]): void {
  const csv =
    '\ufeff' +
    [headers, ...rows]
      .map((r) => r.map((c) => escapeCsvCell(c)).join(','))
      .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const CivicOfficeHubView: React.FC<CivicOfficeHubViewProps> = ({
  defaultDisplayName = '',
  onExit,
  exitLabel = '返回主系統',
  onOpenStageHost,
  onOpenAiResearch,
  onOpenLiveRoom,
}) => {
  const [state, setState] = useState<SavedCivicOfficeState>(() => loadCivicState());
  const [activeTab, setActiveTab] = useState<CivicWorkspaceTab>('cases');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Case form & filter
  const [caseCategory, setCaseCategory] = useState(SERVICE_CATEGORIES[0]);
  const [caseTitle, setCaseTitle] = useState('');
  const [caseConstituent, setCaseConstituent] = useState('');
  const [casePhone, setCasePhone] = useState('');
  const [caseLocation, setCaseLocation] = useState('');
  const [caseAgency, setCaseAgency] = useState(CIVIC_ROLE_META[state.role].defaultAgencies[0]);
  const [casePriority, setCasePriority] = useState<CasePriority>('high');
  const [caseStatusFilter, setCaseStatusFilter] = useState<'all' | CaseStatus>('all');
  const [caseSearch, setCaseSearch] = useState('');

  // Event form & filter
  const [evDate, setEvDate] = useState(todayIso());
  const [evTime, setEvTime] = useState('12:00');
  const [evType, setEvType] = useState<CivicEventType>('wedding');
  const [evFamily, setEvFamily] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evRelation, setEvRelation] = useState('');
  const [evAttend, setEvAttend] = useState<CivicAttendMode>('self');
  const [evGift, setEvGift] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | CivicEventType>('all');

  // Broadcast TTS state
  const [speaking, setSpeaking] = useState(false);

  // Care resident form & filter
  const [careName, setCareName] = useState('');
  const [careNeighbor, setCareNeighbor] = useState('第 1 鄰');
  const [careAddress, setCareAddress] = useState('');
  const [carePhone, setCarePhone] = useState('');
  const [careTag, setCareTag] = useState('獨居長輩');
  const [careNote, setCareNote] = useState('');
  const [careSearch, setCareSearch] = useState('');

  // AI Draft state
  const roleMeta = CIVIC_ROLE_META[state.role];
  const [draftType, setDraftType] = useState<string>(roleMeta.aiDraftTypes[0]);
  const [draftTopic, setDraftTopic] = useState('');
  const [draftDetails, setDraftDetails] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftOutput, setDraftOutput] = useState('');

  // Independent Cloud Database ID & Spreadsheet ID state per Civic Role
  const [vaultsByRole, setVaultsByRole] = useState<Partial<Record<CivicRoleId, CivicVaultInfo>>>(() =>
    loadVaultsByRole()
  );
  const [allVaults, setAllVaults] = useState<CivicVaultListSummary[]>([]);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultSyncing, setVaultSyncing] = useState(false);
  const autoProvisionedRolesRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef(state);
  stateRef.current = state;

  const activeVault = vaultsByRole[state.role] || null;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(VAULTS_BY_ROLE_STORAGE_KEY, JSON.stringify(vaultsByRole));
    } catch {
      // ignore storage quota errors
    }
  }, [vaultsByRole]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const refreshVaultList = useCallback(async () => {
    try {
      const res = await fetch('/api/civic/vaults', { cache: 'no-store' });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.vaults)) {
        setAllVaults(data.vaults);
      }
    } catch {
      // ignore offline errors
    }
  }, []);

  const handleProvisionVault = useCallback(
    async (forceNew: boolean, silent = false) => {
      const current = stateRef.current;
      const existing = vaultsByRole[current.role];
      setVaultBusy(true);
      try {
        const res = await fetch('/api/civic/vault/provision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: current.role,
            officeName: current.officeName,
            districtLabel: current.districtLabel,
            existingCloudDbId: forceNew ? undefined : existing?.cloudDbId,
            forceNew,
            snapshot: current,
          }),
        });
        const data = await res.json();
        if (data?.ok && data.vault) {
          const { snapshot: _snap, ...vaultMeta } = data.vault;
          setVaultsByRole((prev) => ({ ...prev, [current.role]: vaultMeta }));
          void refreshVaultList();
          if (!silent) {
            showToast(data.message || `已自動配發獨立雲端資料庫 ID：${vaultMeta.cloudDbId}`);
          }
        } else if (!silent) {
          showToast(data?.message || '自動配發獨立資料庫 ID 失敗');
        }
      } catch {
        if (!silent) showToast('連線伺服器配發獨立資料庫失敗，請稍後再試');
      } finally {
        setVaultBusy(false);
      }
    },
    [refreshVaultList, showToast, vaultsByRole]
  );

  // Auto-provision an independent Cloud Database ID & Spreadsheet ID for each role on first entry
  useEffect(() => {
    void refreshVaultList();
  }, [refreshVaultList]);

  useEffect(() => {
    const currentRole = state.role;
    if (vaultsByRole[currentRole]?.cloudDbId) return;
    if (autoProvisionedRolesRef.current[currentRole]) return;
    autoProvisionedRolesRef.current[currentRole] = true;
    void handleProvisionVault(false, true);
  }, [state.role, vaultsByRole, handleProvisionVault]);

  const handleSyncVaultNow = useCallback(async () => {
    const current = stateRef.current;
    const targetVault = vaultsByRole[current.role];
    if (!targetVault?.cloudDbId) {
      await handleProvisionVault(false);
      return;
    }
    setVaultSyncing(true);
    try {
      const res = await fetch('/api/civic/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cloudDbId: targetVault.cloudDbId,
          snapshot: current,
        }),
      });
      const data = await res.json();
      if (data?.ok && data.vault) {
        const { snapshot: _snap, ...vaultMeta } = data.vault;
        setVaultsByRole((prev) => ({ ...prev, [current.role]: vaultMeta }));
        void refreshVaultList();
        showToast(data.message || '已同步至獨立雲端資料庫與試算表');
      } else {
        showToast(data?.message || '同步雲端失敗');
      }
    } catch {
      showToast('雲端同步連線異常，請稍後再試');
    } finally {
      setVaultSyncing(false);
    }
  }, [handleProvisionVault, refreshVaultList, showToast, vaultsByRole]);

  const handlePullVaultById = useCallback(
    async (cloudDbId: string) => {
      setVaultBusy(true);
      try {
        const res = await fetch(`/api/civic/vault/${encodeURIComponent(cloudDbId)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok || !data?.ok || !data.vault) {
          showToast(data?.message || '查無此雲端資料庫 ID');
          return;
        }
        const { snapshot, ...vaultMeta } = data.vault;
        const targetRole: CivicRoleId =
          vaultMeta.role in CIVIC_ROLE_META ? vaultMeta.role : stateRef.current.role;
        const nextMeta = CIVIC_ROLE_META[targetRole];
        setVaultsByRole((prev) => ({ ...prev, [targetRole]: vaultMeta }));
        if (snapshot && typeof snapshot === 'object') {
          setState({
            role: targetRole,
            officeName: snapshot.officeName || vaultMeta.officeName || nextMeta.defaultOfficeName,
            districtLabel: snapshot.districtLabel || vaultMeta.districtLabel || nextMeta.defaultDistrict,
            cases: Array.isArray(snapshot.cases) ? snapshot.cases : DEFAULT_SERVICE_CASES,
            events: Array.isArray(snapshot.events) ? snapshot.events : DEFAULT_CIVIC_EVENTS,
            careResidents: Array.isArray(snapshot.careResidents)
              ? snapshot.careResidents
              : DEFAULT_CARE_RESIDENTS,
            broadcastTitle: snapshot.broadcastTitle || BROADCAST_TEMPLATES[0].title,
            broadcastScript: snapshot.broadcastScript || BROADCAST_TEMPLATES[0].script,
          });
          setCaseAgency(nextMeta.defaultAgencies[0]);
          setDraftType(nextMeta.aiDraftTypes[0]);
        }
        void refreshVaultList();
        showToast(`已成功載入獨立雲端資料庫（${vaultMeta.cloudDbId}｜${vaultMeta.officeName}）`);
      } catch {
        showToast('讀取雲端資料庫失敗，請確認網路連線');
      } finally {
        setVaultBusy(false);
      }
    },
    [refreshVaultList, showToast]
  );

  const handleBindCustomSpreadsheet = useCallback(
    async (spreadsheetInput: string, spreadsheetName: string, folderInput: string) => {
      const current = stateRef.current;
      const targetVault = vaultsByRole[current.role];
      if (!targetVault?.cloudDbId) {
        showToast('請先配發獨立雲端資料庫 ID');
        return;
      }
      setVaultBusy(true);
      try {
        const res = await fetch(
          `/api/civic/vault/${encodeURIComponent(targetVault.cloudDbId)}/spreadsheet`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ spreadsheetInput, spreadsheetName, folderInput }),
          }
        );
        const data = await res.json();
        if (data?.ok && data.vault) {
          const { snapshot: _snap, ...vaultMeta } = data.vault;
          setVaultsByRole((prev) => ({ ...prev, [current.role]: vaultMeta }));
          void refreshVaultList();
          showToast(data.message || `已綁定試算表 ID：${vaultMeta.spreadsheetId}`);
        } else {
          showToast(data?.message || '綁定試算表失敗');
        }
      } catch {
        showToast('綁定試算表時發生網路錯誤');
      } finally {
        setVaultBusy(false);
      }
    },
    [refreshVaultList, showToast, vaultsByRole]
  );

  const handleExportWorkbookBundle = useCallback(() => {
    const current = stateRef.current;
    const v = vaultsByRole[current.role];
    const esc = (s: string) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const renderTable = (title: string, headers: string[], rows: string[][]) =>
      `<h3>${esc(title)}</h3><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${headers
        .map((h) => `<th style="background:#e2e8f0;">${esc(h)}</th>`)
        .join('')}</tr></thead><tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table><br/>`;

    const html = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${esc(
      current.officeName
    )}</title></head><body><h2>${esc(current.officeName)}（${esc(
      CIVIC_ROLE_META[current.role].shortLabel
    )}）獨立雲端資料庫匯出</h2><p>雲端資料庫 ID：${esc(
      v?.cloudDbId || '尚未配發'
    )} ｜ 試算表 ID：${esc(v?.spreadsheetId || '尚未配發')} ｜ 匯出日期：${todayIso()}</p>${renderTable(
      '1. 選民服務與會勘追蹤',
      ['案號', '類別', '主旨', '陳情人', '電話', '地點', '權責單位', '狀態', '處理進度', '更新日期'],
      current.cases.map((c) => [
        c.caseNo,
        c.category,
        c.title,
        c.constituentName,
        c.phone,
        c.location,
        c.agency,
        CASE_STATUS_META[c.status].label,
        c.progressNote,
        c.updatedAt,
      ])
    )}${renderTable(
      '2. 紅白帖與跑攤行程',
      ['日期', '時段', '類別', '主家活動', '地點', '出席方式', '花籃輓聯', '關係備註', '完成'],
      current.events.map((e) => [
        e.date,
        e.timeSlot,
        EVENT_TYPE_META[e.type].label,
        e.hostFamily,
        e.venue,
        ATTEND_MODE_LABELS[e.attendMode],
        e.giftNote,
        e.relationNote,
        e.done ? '已完成' : '待進行',
      ])
    )}${renderTable(
      '3. 獨居長輩與弱勢關懷名冊',
      ['姓名', '鄰別', '住址', '聯絡電話', '關懷標籤', '重點', '最近訪視', '訪視紀錄'],
      current.careResidents.map((r) => [
        r.name,
        r.neighborNo,
        r.address,
        r.contactPhone,
        r.careTag,
        r.urgentFlag ? '是' : '否',
        r.lastVisitDate,
        r.lastAidNote,
      ])
    )}${renderTable(
      '4. 里鄰廣播與防災公告',
      ['公告標題', '廣播內文'],
      [[current.broadcastTitle, current.broadcastScript]]
    )}</body></html>`;

    const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${current.officeName}_${v?.cloudDbId || current.role}_${todayIso()}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已下載 4 合 1 試算表匯入檔 (.xls)，可直接匯入 Google 試算表或 Excel');
  }, [showToast, vaultsByRole]);

  const handleSelectRole = (nextRole: CivicRoleId) => {
    const prevDefault = CIVIC_ROLE_META[state.role].defaultOfficeName;
    const prevDist = CIVIC_ROLE_META[state.role].defaultDistrict;
    const nextMeta = CIVIC_ROLE_META[nextRole];
    setState((prev) => ({
      ...prev,
      role: nextRole,
      officeName: prev.officeName === prevDefault ? nextMeta.defaultOfficeName : prev.officeName,
      districtLabel:
        prev.districtLabel === prevDist ? nextMeta.defaultDistrict : prev.districtLabel,
    }));
    setCaseAgency(nextMeta.defaultAgencies[0]);
    setDraftType(nextMeta.aiDraftTypes[0]);
  };

  // KPI metrics
  const kpi = useMemo(() => {
    const pendingCases = state.cases.filter((c) => c.status !== 'resolved').length;
    const resolvedCases = state.cases.filter((c) => c.status === 'resolved').length;
    const upcomingEvents = state.events.filter((e) => !e.done).length;
    const urgentCare = state.careResidents.filter((r) => r.urgentFlag).length;
    return {
      pendingCases,
      resolvedCases,
      upcomingEvents,
      totalCare: state.careResidents.length,
      urgentCare,
    };
  }, [state.cases, state.events, state.careResidents]);

  const filteredCases = useMemo(() => {
    const kw = caseSearch.trim().toLowerCase();
    return state.cases.filter((c) => {
      if (caseStatusFilter !== 'all' && c.status !== caseStatusFilter) return false;
      if (!kw) return true;
      return (
        c.caseNo.toLowerCase().includes(kw) ||
        c.title.toLowerCase().includes(kw) ||
        c.constituentName.toLowerCase().includes(kw) ||
        c.location.toLowerCase().includes(kw) ||
        c.agency.toLowerCase().includes(kw)
      );
    });
  }, [state.cases, caseStatusFilter, caseSearch]);

  const filteredEvents = useMemo(() => {
    return state.events
      .filter((e) => (eventFilter === 'all' ? true : e.type === eventFilter))
      .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`));
  }, [state.events, eventFilter]);

  const filteredCare = useMemo(() => {
    const kw = careSearch.trim().toLowerCase();
    return state.careResidents.filter((r) => {
      if (!kw) return true;
      return (
        r.name.toLowerCase().includes(kw) ||
        r.neighborNo.toLowerCase().includes(kw) ||
        r.address.toLowerCase().includes(kw) ||
        r.careTag.toLowerCase().includes(kw)
      );
    });
  }, [state.careResidents, careSearch]);

  // Handlers: Constituent Service Cases
  const handleAddCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseTitle.trim() || !caseConstituent.trim()) return;
    const nextNum = String(state.cases.length + 1).padStart(3, '0');
    const created: ConstituentServiceCase = {
      id: `cs-${Date.now()}`,
      caseNo: `SV-${new Date().getFullYear()}-${nextNum}`,
      category: caseCategory,
      title: caseTitle.trim(),
      constituentName: caseConstituent.trim(),
      phone: casePhone.trim() || '未留電話',
      location: caseLocation.trim() || '選區現場',
      agency: caseAgency.trim() || roleMeta.defaultAgencies[0],
      priority: casePriority,
      status: 'new',
      createdAt: todayIso(),
      updatedAt: todayIso(),
      progressNote: '服務處已受理登錄，安排承辦人員聯繫確認並派案。',
    };
    setState((prev) => ({ ...prev, cases: [created, ...prev.cases] }));
    setCaseTitle('');
    setCaseConstituent('');
    setCasePhone('');
    setCaseLocation('');
    showToast(`已登錄選服案件 ${created.caseNo}`);
  };

  const handleCopyCaseLineMessage = async (c: ConstituentServiceCase) => {
    const msg = `【${state.officeName}｜選民服務進度回覆】\n${c.constituentName} 您好：\n感謝您反映「${c.title}」（地點：${c.location}，案號：${c.caseNo}）。\n目前進度：【${CASE_STATUS_META[c.status].label}】\n權責協調單位：${c.agency}\n最新處理說明：${c.progressNote}\n\n如有任何補充需求請隨時聯繫本服務處，我們將持續為您追蹤到底！`;
    try {
      await navigator.clipboard.writeText(msg);
      showToast(`已複製 ${c.caseNo} 回覆民眾 LINE 訊息`);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCasesCsv = () => {
    downloadCsvFile(
      `${state.officeName}_選民服務紀錄表_${todayIso()}.csv`,
      ['案號', '狀態', '緊急度', '類別', '陳情內容', '陳情人', '電話', '地點', '權責單位', '受理日', '最新處理進度'],
      state.cases.map((c) => [
        c.caseNo,
        CASE_STATUS_META[c.status].label,
        PRIORITY_META[c.priority].label,
        c.category,
        c.title,
        c.constituentName,
        c.phone,
        c.location,
        c.agency,
        c.createdAt,
        c.progressNote,
      ])
    );
    showToast('已匯出選民服務 Excel CSV 報表');
  };

  // Handlers: Red/White Events
  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evFamily.trim() || !evVenue.trim()) return;
    const created: CivicRunEvent = {
      id: `ev-${Date.now()}`,
      date: evDate || todayIso(),
      timeSlot: evTime || '12:00',
      type: evType,
      hostFamily: evFamily.trim(),
      venue: evVenue.trim(),
      relationNote: evRelation.trim(),
      attendMode: evAttend,
      giftNote: evGift.trim() || '依服務處禮俗標準準備',
      done: false,
    };
    setState((prev) => ({ ...prev, events: [created, ...prev.events] }));
    setEvFamily('');
    setEvVenue('');
    setEvRelation('');
    setEvGift('');
    showToast('已新增紅白帖／跑攤行程');
  };

  const handleCopyEventGreeting = async (ev: CivicRunEvent) => {
    const text =
      ev.type === 'funeral'
        ? `【${state.officeName} 敬悼】\n獲悉「${ev.hostFamily}」仙逝，內心至感不捨與哀痛。謹此致上最深切之慰問，祈願家屬節哀順變、保重身體。本服務處已安排於 ${ev.date} ${ev.timeSlot} 前往 ${ev.venue} 致意（${ev.giftNote}）。`
        : ev.type === 'wedding'
        ? `【${state.officeName} 敬賀】\n欣聞「${ev.hostFamily}」良緣天定、百年好合！謹祝新人永結同心、早生貴子、闔家幸福美滿！期待於 ${ev.date} ${ev.timeSlot} 在 ${ev.venue} 共同見證喜悅時刻。`
        : `【${state.officeName} 敬賀】\n預祝「${ev.hostFamily}」活動圓滿成功、香火鼎盛、地方平安順遂！本服務處將於 ${ev.date} ${ev.timeSlot} 前往 ${ev.venue} 共襄盛舉，感謝主辦團隊辛勞付出！`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('已複製得體致意／祝賀短訊（可直接貼 LINE）');
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSendEventToAiSpeech = (ev: CivicRunEvent) => {
    setDraftType(
      roleMeta.aiDraftTypes.find((t) => t.includes('致詞') || t.includes('慰問')) ||
        roleMeta.aiDraftTypes[0]
    );
    setDraftTopic(`${EVENT_TYPE_META[ev.type].label}：${ev.hostFamily} 現場致詞與慰問稿`);
    setDraftDetails(`時間：${ev.date} ${ev.timeSlot}｜地點：${ev.venue}｜背景：${ev.relationNote || '地方鄉親邀請'}`);
    setActiveTab('ai_draft');
  };

  // Handlers: Broadcast TTS
  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('此瀏覽器不支援語音試播，可直接複製文稿廣播。');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = `${state.officeName}報告。${state.broadcastScript}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-TW';
    utter.rate = 0.92;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleCopyBroadcast = async () => {
    const full = `【${state.officeName}｜${state.broadcastTitle}】\n\n${state.broadcastScript}\n\n— ${state.officeName} 關心您`;
    try {
      await navigator.clipboard.writeText(full);
      showToast('已複製廣播與里民 LINE 群組公告');
    } catch {
      // ignore clipboard errors
    }
  };

  // Handlers: Care Residents
  const handleAddCareResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!careName.trim()) return;
    const created: CareResidentRecord = {
      id: `cr-${Date.now()}`,
      name: careName.trim(),
      neighborNo: careNeighbor.trim() || '第 1 鄰',
      address: careAddress.trim() || '本里轄區',
      contactPhone: carePhone.trim() || '未留電話',
      careTag: careTag.trim() || '關懷對象',
      lastVisitDate: todayIso(),
      lastAidNote: careNote.trim() || '初次建立關懷建檔。',
      urgentFlag: false,
    };
    setState((prev) => ({ ...prev, careResidents: [created, ...prev.careResidents] }));
    setCareName('');
    setCareAddress('');
    setCarePhone('');
    setCareNote('');
    showToast(`已建檔關懷戶：${created.name}`);
  };

  const handleLogVisitToday = (id: string) => {
    setState((prev) => ({
      ...prev,
      careResidents: prev.careResidents.map((r) =>
        r.id === id ? { ...r, lastVisitDate: todayIso() } : r
      ),
    }));
    showToast('已更新今日關懷訪視日期');
  };

  const handleExportCareCsv = () => {
    downloadCsvFile(
      `${state.officeName}_獨居與弱勢關懷名冊_${todayIso()}.csv`,
      ['重點關懷', '鄰別', '姓名', '關懷類型', '地址', '聯絡電話', '最近訪視日', '關懷與物資紀錄'],
      state.careResidents.map((r) => [
        r.urgentFlag ? '重點優先' : '一般',
        r.neighborNo,
        r.name,
        r.careTag,
        r.address,
        r.contactPhone,
        r.lastVisitDate,
        r.lastAidNote,
      ])
    );
    showToast('已匯出關懷名冊 Excel CSV');
  };

  // Handlers: AI Civic Draft
  const handleGenerateCivicDraft = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (draftTopic.trim().length < 2) {
      setDraftError('請輸入至少 2 個字的主題、會勘內容或致詞場合。');
      return;
    }
    setDraftLoading(true);
    setDraftError(null);
    try {
      const res = await fetch('/api/civic/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleLabel: roleMeta.shortLabel,
          officeName: state.officeName,
          draftType,
          topic: draftTopic.trim(),
          details: draftDetails.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.draft) {
        throw new Error(data?.error || 'AI 政務文稿產生失敗，請稍後重試。');
      }
      setDraftOutput(data.draft.content || '');
    } catch (err: any) {
      const raw = typeof err?.message === 'string' ? err.message.trim() : '';
      if (raw.toUpperCase().includes('429') || raw.toUpperCase().includes('RESOURCE_EXHAUSTED')) {
        setDraftError(
          '目前 AI 服務使用額度已達上限（代碼 429）。請稍候約 1 分鐘後再試，或至 AI Studio 的「Settings > Secrets」切換計費 API 金鑰。'
        );
      } else {
        setDraftError(raw || 'AI 政務文稿產生發生錯誤，請稍後再試。');
      }
    } finally {
      setDraftLoading(false);
    }
  };

  const handleDownloadDraftWord = () => {
    if (!draftOutput.trim()) return;
    const safeTitle = `${state.officeName}_${draftType}`.replace(/[\\/:*?"<>|]/g, '_');
    const escaped = draftOutput
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>');
    const html = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${safeTitle}</title><style>body{font-family:"Microsoft JhengHei",sans-serif;line-height:1.8;max-width:780px;margin:28px auto;color:#111;}</style></head><body><h2>${state.officeName}｜${draftType}</h2><p style="color:#555;font-size:12px;">日期：${todayIso()}｜身分：${roleMeta.shortLabel}</p><hr/><div>${escaped}</div></body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeTitle}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col">
      {/* 3-Zone Top Header */}
      <header className="sticky top-0 z-40 bg-[#0D1424]/95 backdrop-blur-md border-b border-slate-800 print:hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Landmark className="w-5 h-5 text-[#E5A93B] shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
              立委・議員・里長・鄰長｜政務選服輔助系統
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-1 bg-[#090E1A] p-1 rounded-lg border border-slate-800">
            {(Object.keys(CIVIC_ROLE_META) as CivicRoleId[]).map((rId) => {
              const item = CIVIC_ROLE_META[rId];
              const active = state.role === rId;
              return (
                <button
                  key={rId}
                  type="button"
                  onClick={() => handleSelectRole(rId)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#E5A93B] text-[#0B0C0E]'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onExit}
            className="h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-xl print:hidden">
            {toastMsg}
          </div>
        )}

        {/* Role & Office Identity Panel + KPI Strip */}
        <section className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-4 print:hidden">
          {/* Mobile Role Switcher */}
          <div className="grid grid-cols-4 gap-1.5 lg:hidden">
            {(Object.keys(CIVIC_ROLE_META) as CivicRoleId[]).map((rId) => {
              const item = CIVIC_ROLE_META[rId];
              const active = state.role === rId;
              return (
                <button
                  key={rId}
                  type="button"
                  onClick={() => handleSelectRole(rId)}
                  className={`h-9 rounded-lg text-xs font-bold border cursor-pointer ${
                    active
                      ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-[280px]">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  服務處／里辦公處名稱（自動帶入公文、廣播與回覆訊息）
                </span>
                <input
                  type="text"
                  value={state.officeName}
                  onChange={(e) => setState((p) => ({ ...p, officeName: e.target.value }))}
                  placeholder={roleMeta.defaultOfficeName}
                  className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-bold"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-400">
                  服務選區／里鄰轄區說明{defaultDisplayName ? ` · 登入者：${defaultDisplayName}` : ''}
                </span>
                <input
                  type="text"
                  value={state.districtLabel}
                  onChange={(e) => setState((p) => ({ ...p, districtLabel: e.target.value }))}
                  placeholder={roleMeta.defaultDistrict}
                  className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('media_live')}
                className="h-10 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>活動拍照・直播與回放區</span>
              </button>
              {onOpenStageHost && (
                <button
                  type="button"
                  onClick={() => onOpenStageHost('ceremony')}
                  className="h-10 px-3.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/50 text-rose-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5 text-rose-400" />
                  <span>婚喪喜慶・大會主持台</span>
                </button>
              )}
              {onOpenAiResearch && (
                <button
                  type="button"
                  onClick={onOpenAiResearch}
                  className="h-10 px-3.5 rounded-lg bg-sky-950/70 hover:bg-sky-900/80 border border-sky-500/50 text-sky-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                  <span>AI 專題與講稿搜尋</span>
                </button>
              )}
            </div>
          </div>

          {/* Independent Cloud Database ID & Spreadsheet ID Live Bar */}
          <div className="rounded-lg border border-emerald-500/35 bg-[#0B111E] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <div className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-slate-400">{roleMeta.shortLabel}獨立雲端資料庫 ID：</span>
                <code className="font-mono font-bold text-emerald-300">
                  {activeVault?.cloudDbId || (vaultBusy ? '自動配發中...' : '待配發')}
                </code>
                {activeVault?.cloudDbId && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(activeVault.cloudDbId);
                        showToast(`已複製獨立雲端資料庫 ID：${activeVault.cloudDbId}`);
                      } catch {
                        // ignore
                      }
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    title="複製雲端資料庫 ID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="text-slate-400">獨立試算表 ID：</span>
                <code className="font-mono font-bold text-sky-300 max-w-[200px] truncate">
                  {activeVault?.spreadsheetId || (vaultBusy ? '自動配發中...' : '待配發')}
                </code>
                {activeVault?.spreadsheetId && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(activeVault.spreadsheetId);
                        showToast(`已複製獨立試算表 ID：${activeVault.spreadsheetId}`);
                      } catch {
                        // ignore
                      }
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    title="複製試算表 ID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={vaultSyncing || vaultBusy}
                onClick={() => void handleSyncVaultNow()}
                className="h-8 px-3 rounded-md bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {vaultSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>{vaultSyncing ? '同步中...' : '同步雲端'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cloud_db')}
                className="h-8 px-3 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>管理獨立資料庫與試算表</span>
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-400">
            <strong className="text-[#E5A93B]">{roleMeta.title}重點任務：</strong>
            {roleMeta.focusSummary}
          </div>

          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('cases')}
              className="text-left p-3.5 rounded-xl bg-[#0B111E] hover:bg-slate-900 border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-xs text-slate-400">待處理選服／會勘</div>
              <div className="mt-1 text-2xl font-black text-amber-300 tabular-nums">
                {kpi.pendingCases} <span className="text-xs font-semibold text-slate-500">件</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className="text-left p-3.5 rounded-xl bg-[#0B111E] hover:bg-slate-900 border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-xs text-slate-400">待跑攤紅白帖／活動</div>
              <div className="mt-1 text-2xl font-black text-rose-300 tabular-nums">
                {kpi.upcomingEvents} <span className="text-xs font-semibold text-slate-500">場</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('care')}
              className="text-left p-3.5 rounded-xl bg-[#0B111E] hover:bg-slate-900 border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-xs text-slate-400">獨居／弱勢關懷建檔</div>
              <div className="mt-1 text-2xl font-black text-sky-300 tabular-nums">
                {kpi.totalCare}{' '}
                <span className="text-xs font-semibold text-rose-400">
                  （重點 {kpi.urgentCare} 戶）
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cases')}
              className="text-left p-3.5 rounded-xl bg-[#0B111E] hover:bg-slate-900 border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-xs text-slate-400">累計選服結案績效</div>
              <div className="mt-1 text-2xl font-black text-emerald-400 tabular-nums">
                {kpi.resolvedCases}{' '}
                <span className="text-xs font-semibold text-slate-500">
                  / {state.cases.length} 件
                </span>
              </div>
            </button>
          </div>
        </section>

        {/* Primary 7-Module Navigation */}
        <nav
          className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-800 print:hidden"
          aria-label="民意代表與里鄰功能切換"
        >
          {(
            [
              { id: 'cases', label: '選民服務與會勘追蹤', Icon: ClipboardList },
              { id: 'events', label: '紅白帖與跑攤行程', Icon: Calendar },
              { id: 'media_live', label: '活動拍照・直播與回放區', Icon: Camera },
              { id: 'broadcast', label: '里鄰廣播與防災公告', Icon: Megaphone },
              { id: 'care', label: '獨居長輩與弱勢關懷', Icon: HeartHandshake },
              { id: 'ai_draft', label: 'AI 政務講稿與公文助手', Icon: Sparkles },
              { id: 'cloud_db', label: '雲端資料庫與試算表 ID', Icon: Database },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-4 py-2.5 rounded-t-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#E5A93B] border-[#E5A93B] bg-[#10182A]'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: Constituent Service & Site Inspection Tracker */}
        {activeTab === 'cases' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddCase}
              className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  快速登錄選民服務／會勘陳情案件
                </h2>
                <button
                  type="button"
                  onClick={handleExportCasesCsv}
                  className="h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>匯出選服 Excel CSV</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <select
                  value={caseCategory}
                  onChange={(e) => setCaseCategory(e.target.value)}
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={caseTitle}
                  onChange={(e) => setCaseTitle(e.target.value)}
                  placeholder="陳情或會勘事項摘要（必填，例如：○○巷口路燈故障、增設斑馬線）"
                  className="lg:col-span-6 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-bold"
                />
                <select
                  value={casePriority}
                  onChange={(e) => setCasePriority(e.target.value as CasePriority)}
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                >
                  <option value="urgent">緊急優先（立即通報）</option>
                  <option value="high">優先處理</option>
                  <option value="normal">一般排程</option>
                </select>

                <input
                  type="text"
                  required
                  value={caseConstituent}
                  onChange={(e) => setCaseConstituent(e.target.value)}
                  placeholder="陳情人姓名／鄰別（必填）"
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-semibold"
                />
                <input
                  type="text"
                  value={casePhone}
                  onChange={(e) => setCasePhone(e.target.value)}
                  placeholder="聯絡電話"
                  className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
                />
                <input
                  type="text"
                  value={caseLocation}
                  onChange={(e) => setCaseLocation(e.target.value)}
                  placeholder="發生地點／門牌／電桿編號"
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
                />
                <select
                  value={caseAgency}
                  onChange={(e) => setCaseAgency(e.target.value)}
                  className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                >
                  {roleMeta.defaultAgencies.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="lg:col-span-2 h-10 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>建單受理</span>
                </button>
              </div>
            </form>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1 bg-[#10182A] p-1 rounded-lg border border-slate-800">
                {(
                  [
                    { id: 'all', label: `全部 (${state.cases.length})` },
                    { id: 'new', label: '新受理' },
                    { id: 'dispatched', label: '已派案會勘' },
                    { id: 'in_progress', label: '處理追蹤中' },
                    { id: 'resolved', label: '已結案' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCaseStatusFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                      caseStatusFilter === tab.id
                        ? 'bg-[#E5A93B] text-[#0B0C0E]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={caseSearch}
                  onChange={(e) => setCaseSearch(e.target.value)}
                  placeholder="搜尋案號、陳情人、地點或局處..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300"
                />
              </div>
            </div>

            {/* Cases List */}
            <div className="space-y-3">
              {filteredCases.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#10182A] p-8 text-center text-sm text-slate-400">
                  目前沒有符合條件的選民服務案件。
                </div>
              ) : (
                filteredCases.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-800 bg-[#10182A] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-400">{c.caseNo}</span>
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-bold ${PRIORITY_META[c.priority].className}`}
                          >
                            {PRIORITY_META[c.priority].label}
                          </span>
                          <span className="text-sky-300 font-semibold">{c.category}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-amber-200 font-semibold">權責：{c.agency}</span>
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-white">
                          {c.title}
                        </div>
                        <div className="text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                          <span>陳情人：{c.constituentName}</span>
                          <span>電話：{c.phone}</span>
                          <span>地點：{c.location}</span>
                          <span className="tabular-nums">受理日：{c.createdAt}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <select
                          value={c.status}
                          onChange={(e) => {
                            const nextSt = e.target.value as CaseStatus;
                            setState((prev) => ({
                              ...prev,
                              cases: prev.cases.map((item) =>
                                item.id === c.id
                                  ? { ...item, status: nextSt, updatedAt: todayIso() }
                                  : item
                              ),
                            }));
                          }}
                          className="h-8 px-2.5 rounded-lg bg-white text-black text-xs font-bold border border-slate-300"
                        >
                          <option value="new">新受理</option>
                          <option value="dispatched">已派案會勘</option>
                          <option value="in_progress">處理追蹤中</option>
                          <option value="resolved">已結案回覆</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => void handleCopyCaseLineMessage(c)}
                          className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>複製回覆 LINE</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              cases: prev.cases.filter((item) => item.id !== c.id),
                            }))
                          }
                          aria-label="刪除案件"
                          className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">
                        最新處理進度：
                      </span>
                      <input
                        type="text"
                        value={c.progressNote}
                        onChange={(e) => {
                          const val = e.target.value;
                          setState((prev) => ({
                            ...prev,
                            cases: prev.cases.map((item) =>
                              item.id === c.id
                                ? { ...item, progressNote: val, updatedAt: todayIso() }
                                : item
                            ),
                          }));
                        }}
                        className="flex-1 h-9 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB 2: Red/White Events & Community Runs */}
        {activeTab === 'events' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddEvent}
              className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3"
            >
              <h2 className="text-sm sm:text-base font-extrabold text-white">
                新增紅白帖・宮廟慶典・社區跑攤行程
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <input
                  type="date"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="lg:col-span-2 h-10 px-2.5 rounded-lg bg-white text-black text-xs font-mono font-bold border border-slate-300"
                />
                <input
                  type="time"
                  value={evTime}
                  onChange={(e) => setEvTime(e.target.value)}
                  className="lg:col-span-2 h-10 px-2.5 rounded-lg bg-white text-black text-xs font-mono font-bold border border-slate-300"
                />
                <select
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as CivicEventType)}
                  className="lg:col-span-2 h-10 px-2.5 rounded-lg bg-white text-black text-xs font-bold border border-slate-300"
                >
                  <option value="wedding">紅帖・喜宴</option>
                  <option value="funeral">白帖・追思公奠</option>
                  <option value="temple">宮廟慶典</option>
                  <option value="community">社區里鄰活動</option>
                </select>
                <input
                  type="text"
                  required
                  value={evFamily}
                  onChange={(e) => setEvFamily(e.target.value)}
                  placeholder="主家／活動名稱（必填）"
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs font-bold border border-slate-300"
                />
                <input
                  type="text"
                  required
                  value={evVenue}
                  onChange={(e) => setEvVenue(e.target.value)}
                  placeholder="會館／廳別／地址（必填）"
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300"
                />

                <input
                  type="text"
                  value={evRelation}
                  onChange={(e) => setEvRelation(e.target.value)}
                  placeholder="人脈關係／備註（如巡守隊副隊長、是否上台致詞）"
                  className="lg:col-span-4 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300"
                />
                <select
                  value={evAttend}
                  onChange={(e) => setEvAttend(e.target.value as CivicAttendMode)}
                  className="lg:col-span-2 h-10 px-2.5 rounded-lg bg-white text-black text-xs font-bold border border-slate-300"
                >
                  {(Object.keys(ATTEND_MODE_LABELS) as CivicAttendMode[]).map((k) => (
                    <option key={k} value={k}>
                      {ATTEND_MODE_LABELS[k]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={evGift}
                  onChange={(e) => setEvGift(e.target.value)}
                  placeholder="禮金／花籃／輓聯／中堂安排"
                  className="lg:col-span-4 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300"
                />
                <button
                  type="submit"
                  className="lg:col-span-2 h-10 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>加入行程</span>
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `全部行程 (${state.events.length})` },
                  { id: 'wedding', label: '紅帖・喜宴' },
                  { id: 'funeral', label: '白帖・追思公奠' },
                  { id: 'temple', label: '宮廟慶典' },
                  { id: 'community', label: '社區活動' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEventFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    eventFilter === tab.id
                      ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                      : 'bg-[#10182A] text-slate-300 border-slate-800 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {filteredEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    ev.done
                      ? 'bg-[#0B0F18] border-slate-800/70 opacity-65'
                      : 'bg-[#10182A] border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#E5A93B] tabular-nums">
                          {ev.date} {ev.timeSlot}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-bold ${EVENT_TYPE_META[ev.type].className}`}
                        >
                          {EVENT_TYPE_META[ev.type].label}
                        </span>
                        <span className="text-sky-300 font-semibold">
                          {ATTEND_MODE_LABELS[ev.attendMode]}
                        </span>
                      </div>
                      <div className="text-base font-extrabold text-white">{ev.hostFamily}</div>
                      <div className="text-xs text-slate-300">地點：{ev.venue}</div>
                      {ev.relationNote && (
                        <div className="text-xs text-slate-400">關係與備註：{ev.relationNote}</div>
                      )}
                      <div className="text-xs text-amber-200/90">致意安排：{ev.giftNote}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          events: prev.events.map((item) =>
                            item.id === ev.id ? { ...item, done: !item.done } : item
                          ),
                        }))
                      }
                      className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                        ev.done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-emerald-700 text-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{ev.done ? '已致意' : '標記完成'}</span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyEventGreeting(ev)}
                        className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>複製 LINE 祝賀／慰問詞</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendEventToAiSpeech(ev)}
                        className="h-8 px-2.5 rounded-lg bg-sky-900/70 hover:bg-sky-800 border border-sky-500/40 text-sky-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI 寫此場致詞稿</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          events: prev.events.filter((item) => item.id !== ev.id),
                        }))
                      }
                      aria-label="刪除行程"
                      className="h-8 w-8 rounded-lg bg-slate-900 hover:bg-rose-700 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: Community Broadcast & Emergency Notices */}
        {activeTab === 'broadcast' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#10182A] p-4 space-y-3 print:hidden">
              <h2 className="text-sm font-extrabold text-white">
                里鄰廣播與防災公告快捷範本（點擊載入）
              </h2>
              <div className="space-y-2">
                {BROADCAST_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        broadcastTitle: tpl.title,
                        broadcastScript: tpl.script,
                      }))
                    }
                    className="w-full text-left p-3 rounded-lg bg-[#0B111E] hover:bg-slate-800 border border-slate-800 hover:border-[#E5A93B]/60 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-bold text-[#E5A93B]">{tpl.category}</div>
                    <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                      {tpl.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#E5A93B]" />
                  <span>里鄰口播廣播台與 LINE 公告編輯</span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className={`h-9 px-3.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                      speaking
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E]'
                    }`}
                  >
                    {speaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-4 h-4" />}
                    <span>{speaking ? '停止語音播報' : '現場國語語音試播'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyBroadcast()}
                    className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>複製貼里民 LINE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>列印公告海報</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-400 print:hidden">公告標題</span>
                  <input
                    type="text"
                    value={state.broadcastTitle}
                    onChange={(e) => setState((p) => ({ ...p, broadcastTitle: e.target.value }))}
                    className="w-full h-11 px-3.5 rounded-lg bg-white text-black border border-slate-300 text-base font-extrabold"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-400 print:hidden">
                    大字體廣播／公告內容（可直接修改日期、時間與地點）
                  </span>
                  <textarea
                    rows={8}
                    value={state.broadcastScript}
                    onChange={(e) => setState((p) => ({ ...p, broadcastScript: e.target.value }))}
                    className="w-full p-4 rounded-xl bg-white text-black border border-slate-300 text-base sm:text-lg font-bold leading-relaxed"
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: Elderly & Vulnerable Care Roster */}
        {activeTab === 'care' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddCareResident}
              className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  獨居長輩與弱勢家庭關懷建檔（里長／鄰長日常巡視名冊）
                </h2>
                <button
                  type="button"
                  onClick={handleExportCareCsv}
                  className="h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>匯出關懷名冊 CSV</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={careNeighbor}
                  onChange={(e) => setCareNeighbor(e.target.value)}
                  placeholder="鄰別（如第 3 鄰）"
                  className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black text-xs font-bold border border-slate-300"
                />
                <input
                  type="text"
                  required
                  value={careName}
                  onChange={(e) => setCareName(e.target.value)}
                  placeholder="長輩／關懷戶姓名（必填）"
                  className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black text-xs font-bold border border-slate-300"
                />
                <input
                  type="text"
                  value={careTag}
                  onChange={(e) => setCareTag(e.target.value)}
                  placeholder="關懷類別（獨居長輩、中低收...）"
                  className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                />
                <input
                  type="text"
                  value={carePhone}
                  onChange={(e) => setCarePhone(e.target.value)}
                  placeholder="聯絡電話／緊急聯絡人"
                  className="lg:col-span-5 h-10 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                />
                <input
                  type="text"
                  value={careAddress}
                  onChange={(e) => setCareAddress(e.target.value)}
                  placeholder="住址"
                  className="lg:col-span-5 h-10 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                />
                <input
                  type="text"
                  value={careNote}
                  onChange={(e) => setCareNote(e.target.value)}
                  placeholder="健康提醒、物資需求或長照資源備註"
                  className="lg:col-span-5 h-10 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                />
                <button
                  type="submit"
                  className="lg:col-span-2 h-10 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>加入名冊</span>
                </button>
              </div>
            </form>

            <div className="relative max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={careSearch}
                onChange={(e) => setCareSearch(e.target.value)}
                placeholder="搜尋鄰別、姓名、住址或關懷類型..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {filteredCare.map((r) => (
                <div
                  key={r.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    r.urgentFlag
                      ? 'bg-[#19121B] border-rose-500/50'
                      : 'bg-[#10182A] border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#E5A93B]">{r.neighborNo}</span>
                        <span className="text-sky-300 font-semibold">{r.careTag}</span>
                        {r.urgentFlag && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/60 text-[10px] font-bold">
                            重點關懷
                          </span>
                        )}
                      </div>
                      <div className="text-base font-extrabold text-white mt-0.5">{r.name}</div>
                      <div className="text-xs text-slate-300 mt-0.5">住址：{r.address}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{r.contactPhone}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="text-[11px] text-emerald-300 font-mono tabular-nums">
                        最近訪視：{r.lastVisitDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLogVisitToday(r.id)}
                        className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>今日已電訪／家訪</span>
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={r.lastAidNote}
                    onChange={(e) => {
                      const val = e.target.value;
                      setState((prev) => ({
                        ...prev,
                        careResidents: prev.careResidents.map((item) =>
                          item.id === r.id ? { ...item, lastAidNote: val } : item
                        ),
                      }));
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-white text-black text-xs border border-slate-300"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          careResidents: prev.careResidents.map((item) =>
                            item.id === r.id ? { ...item, urgentFlag: !item.urgentFlag } : item
                          ),
                        }))
                      }
                      className="text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                    >
                      {r.urgentFlag ? '取消重點優先標記' : '設為寒流／颱風重點優先關懷'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          careResidents: prev.careResidents.filter((item) => item.id !== r.id),
                        }))
                      }
                      className="text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      移除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 5: AI Civic Speech, Proposal & Press Release Studio */}
        {activeTab === 'ai_draft' && (
          <section className="rounded-xl border border-slate-800 bg-[#10182A] p-5 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-400" />
                <span>{roleMeta.shortLabel}專屬 AI 政務講稿、質詢提案與新聞稿助手</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                自動依「{state.officeName}（{roleMeta.shortLabel}）」身分口吻撰寫質詢稿、會勘協調通知、紅白場致詞、FB／LINE 政績貼文與公文草稿。
              </p>
            </div>

            <form onSubmit={(e) => void handleGenerateCivicDraft(e)} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-400">文稿類型</span>
                  <select
                    value={draftType}
                    onChange={(e) => setDraftType(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs sm:text-sm font-bold"
                  >
                    {roleMeta.aiDraftTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-400">主題／會勘事項／活動場合</span>
                  <input
                    type="text"
                    required
                    value={draftTopic}
                    onChange={(e) => setDraftTopic(e.target.value)}
                    placeholder="例如：爭取仁愛國小通學步道改善經費會勘、重陽敬老餐會致詞..."
                    className="w-full h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs sm:text-sm font-bold"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-400">
                  補充細節（時間、地點、出席貴賓、訴求數據或特別提醒，選填）
                </span>
                <textarea
                  rows={3}
                  value={draftDetails}
                  onChange={(e) => setDraftDetails(e.target.value)}
                  placeholder="例如：週五上午10點於仁愛國小後門會勘，邀集交通局與工務局，期望改善300公尺人行道..."
                  className="w-full p-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs sm:text-sm"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={draftLoading}
                  className="h-11 px-5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {draftLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI 撰稿中...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>AI 產生{roleMeta.shortLabel}專屬文稿</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {draftError && (
              <div className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs sm:text-sm">
                {draftError}
              </div>
            )}

            {draftOutput && (
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-sky-300">
                    已產出：{state.officeName} · {draftType}（可直接編輯修改）
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(draftOutput);
                          showToast('已複製 AI 政務文稿');
                        } catch {
                          // ignore
                        }
                      }}
                      className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>複製全文</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadDraftWord}
                      className="h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>下載 Word</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={12}
                  value={draftOutput}
                  onChange={(e) => setDraftOutput(e.target.value)}
                  className="w-full p-4 rounded-xl bg-white text-black border border-slate-300 text-sm sm:text-base font-medium leading-relaxed"
                />
              </div>
            )}
          </section>
        )}

        {/* TAB 6: Activity Photography, Video Recording & Live Broadcast Zone */}
        {activeTab === 'media_live' && (
          <CivicMediaLiveStudioPanel
            role={state.role}
            officeName={state.officeName}
            districtLabel={state.districtLabel}
            onShowToast={showToast}
            onOpenLiveRoom={onOpenLiveRoom}
            onSendToAiDraft={(topic, details) => {
              setDraftTopic(topic);
              setDraftDetails(details);
              setActiveTab('ai_draft');
              showToast('已將活動照片資訊帶入 AI 政務助手，請點選產生新聞稿');
            }}
          />
        )}

        {/* TAB 7: Independent Cloud Database ID & Spreadsheet ID Center */}
        {activeTab === 'cloud_db' && (
          <CivicCloudVaultPanel
            role={state.role}
            officeName={state.officeName}
            districtLabel={state.districtLabel}
            activeVault={activeVault}
            allVaults={allVaults}
            busy={vaultBusy}
            syncing={vaultSyncing}
            onProvisionVault={(forceNew) => handleProvisionVault(forceNew, false)}
            onSyncNow={handleSyncVaultNow}
            onPullByCloudDbId={handlePullVaultById}
            onBindCustomSpreadsheet={handleBindCustomSpreadsheet}
            onExportWorkbookBundle={handleExportWorkbookBundle}
            onRefreshVaultList={refreshVaultList}
            onShowToast={showToast}
          />
        )}
      </main>
    </div>
  );
};
