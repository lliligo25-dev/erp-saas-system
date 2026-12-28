/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ListMusic,
  Maximize2,
  Mic,
  Music,
  Plus,
  Search,
  Send,
  SkipForward,
  Star,
  Trash2,
} from 'lucide-react';
import { KARAOKE_SONGBOOK } from './stageHostData';
import { stageAudioEngine } from './stageAudioEngine';

export type GuestSongStatus = 'waiting' | 'singing' | 'done' | 'skipped';

export interface GalaGuestSongRecord {
  id: string;
  guestName: string;
  tableOrUnit: string;
  songTitle: string;
  artist: string;
  songCode?: string;
  keyNote: string;
  dedicationNote: string;
  isVipPriority: boolean;
  status: GuestSongStatus;
  createdAt: string;
  completedAt?: string;
  sentToKtv?: boolean;
}

export const DEFAULT_GALA_GUEST_SONG_LOGS: GalaGuestSongRecord[] = [
  {
    id: 'gs-1',
    guestName: '陳董事長 賢伉儷',
    tableOrUnit: '主桌',
    songTitle: '愛拚才會贏',
    artist: '葉啟田',
    songCode: '1001',
    keyNote: '原調',
    dedicationNote: '祝全體夥伴新年業績長紅',
    isVipPriority: true,
    status: 'waiting',
    createdAt: '18:35',
  },
  {
    id: 'gs-2',
    guestName: '林總經理',
    tableOrUnit: '第 2 桌',
    songTitle: '月亮代表我的心',
    artist: '鄧麗君',
    songCode: '2001',
    keyNote: '降 1 Key',
    dedicationNote: '感謝全體同仁一年辛勞',
    isVipPriority: false,
    status: 'waiting',
    createdAt: '18:42',
  },
  {
    id: 'gs-3',
    guestName: '業務一部 王經理',
    tableOrUnit: '第 5 桌',
    songTitle: '朋友',
    artist: '周華健',
    songCode: '2002',
    keyNote: '原調・大合唱',
    dedicationNote: '邀請第 5 桌全體同仁上台合唱',
    isVipPriority: false,
    status: 'waiting',
    createdAt: '18:48',
  },
];

export interface GalaGuestSongLogPanelProps {
  eventTitle: string;
  records: GalaGuestSongRecord[];
  onChangeRecords: (updater: (prev: GalaGuestSongRecord[]) => GalaGuestSongRecord[]) => void;
  onProjectSinger: (record: GalaGuestSongRecord) => void;
  onSendToKtv?: (record: GalaGuestSongRecord) => Promise<boolean> | boolean;
}

const STATUS_META: Record<
  GuestSongStatus,
  { label: string; className: string }
> = {
  waiting: {
    label: '候唱中',
    className: 'bg-slate-800 text-slate-200 border-slate-600',
  },
  singing: {
    label: '獻唱中',
    className: 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]',
  },
  done: {
    label: '已唱完',
    className: 'bg-emerald-950/80 text-emerald-300 border-emerald-600/60',
  },
  skipped: {
    label: '暫過號',
    className: 'bg-slate-900 text-slate-400 border-slate-700',
  },
};

function nowTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function escapeCsvCell(val: string): string {
  const safe = String(val ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export const GalaGuestSongLogPanel: React.FC<GalaGuestSongLogPanelProps> = ({
  eventTitle,
  records,
  onChangeRecords,
  onProjectSinger,
  onSendToKtv,
}) => {
  const [guestName, setGuestName] = useState('');
  const [tableOrUnit, setTableOrUnit] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [keyNote, setKeyNote] = useState('原調');
  const [dedicationNote, setDedicationNote] = useState('');
  const [isVipPriority, setIsVipPriority] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | GuestSongStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [copiedLog, setCopiedLog] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sendingKtvId, setSendingKtvId] = useState<string | null>(null);
  const [ktvToast, setKtvToast] = useState<string | null>(null);

  const stats = useMemo(() => {
    let waiting = 0;
    let singing = 0;
    let done = 0;
    for (const r of records) {
      if (r.status === 'waiting') waiting += 1;
      else if (r.status === 'singing') singing += 1;
      else if (r.status === 'done') done += 1;
    }
    return { total: records.length, waiting, singing, done };
  }, [records]);

  const currentSinger = useMemo(
    () => records.find((r) => r.status === 'singing') || null,
    [records]
  );

  const nextWaiting = useMemo(
    () => records.find((r) => r.status === 'waiting') || null,
    [records]
  );

  const filteredRecords = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!kw) return true;
      return (
        r.guestName.toLowerCase().includes(kw) ||
        r.tableOrUnit.toLowerCase().includes(kw) ||
        r.songTitle.toLowerCase().includes(kw) ||
        r.artist.toLowerCase().includes(kw) ||
        r.dedicationNote.toLowerCase().includes(kw)
      );
    });
  }, [records, statusFilter, searchText]);

  const handleSongTitleChange = (val: string) => {
    setSongTitle(val);
    const matched = KARAOKE_SONGBOOK.find(
      (s) => s.title === val.trim() || `${s.code} ${s.title}` === val.trim()
    );
    if (matched) {
      setSongTitle(matched.title);
      if (!artist.trim()) setArtist(matched.artist);
    }
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGuest = guestName.trim();
    const cleanSong = songTitle.trim();
    if (!cleanGuest || !cleanSong) return;

    const matchedSong = KARAOKE_SONGBOOK.find((s) => s.title === cleanSong);
    const created: GalaGuestSongRecord = {
      id: `gs-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      guestName: cleanGuest,
      tableOrUnit: tableOrUnit.trim() || '現場貴賓',
      songTitle: cleanSong,
      artist: artist.trim() || matchedSong?.artist || '自選曲',
      songCode: matchedSong?.code,
      keyNote: keyNote.trim() || '原調',
      dedicationNote: dedicationNote.trim(),
      isVipPriority,
      status: 'waiting',
      createdAt: nowTimeLabel(),
    };

    onChangeRecords((prev) => {
      if (!isVipPriority) return [...prev, created];
      // Insert VIP right after any currently singing record
      const singingIdx = prev.findIndex((r) => r.status === 'singing');
      if (singingIdx >= 0) {
        const next = [...prev];
        next.splice(singingIdx + 1, 0, created);
        return next;
      }
      return [created, ...prev];
    });

    setGuestName('');
    setTableOrUnit('');
    setSongTitle('');
    setArtist('');
    setKeyNote('原調');
    setDedicationNote('');
    setIsVipPriority(false);
    stageAudioEngine.playSfx('countdown_beep');
  };

  const handleCallOnStage = (record: GalaGuestSongRecord) => {
    onChangeRecords((prev) =>
      prev.map((r) => {
        if (r.id === record.id) {
          return { ...r, status: 'singing' };
        }
        if (r.status === 'singing') {
          return { ...r, status: 'done', completedAt: nowTimeLabel() };
        }
        return r;
      })
    );
    stageAudioEngine.playSfx('applause');
  };

  const handleSetStatus = (id: string, status: GuestSongStatus) => {
    onChangeRecords((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              completedAt: status === 'done' ? nowTimeLabel() : r.completedAt,
            }
          : r
      )
    );
  };

  const handleMove = (id: string, dir: -1 | 1) => {
    onChangeRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handlePromoteTop = (id: string) => {
    onChangeRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx <= 0) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      const singingIdx = next.findIndex((r) => r.status === 'singing');
      const insertAt = singingIdx >= 0 ? singingIdx + 1 : 0;
      next.splice(insertAt, 0, { ...item, isVipPriority: true });
      return next;
    });
  };

  const handleUpdateNote = (id: string, nextNote: string) => {
    onChangeRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, dedicationNote: nextNote } : r))
    );
  };

  const handleDelete = (id: string) => {
    onChangeRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handlePushKtv = async (record: GalaGuestSongRecord) => {
    if (!onSendToKtv) return;
    setSendingKtvId(record.id);
    try {
      const ok = await onSendToKtv(record);
      if (ok) {
        onChangeRecords((prev) =>
          prev.map((r) => (r.id === record.id ? { ...r, sentToKtv: true } : r))
        );
        setKtvToast(`已將「${record.guestName} — ${record.songTitle}」排入卡拉OK點歌系統`);
        window.setTimeout(() => setKtvToast(null), 3200);
      }
    } finally {
      setSendingKtvId(null);
    }
  };

  const handleCopyTextLog = async () => {
    const lines = records.map(
      (r, idx) =>
        `${idx + 1}. [${STATUS_META[r.status].label}] ${r.tableOrUnit}｜${r.guestName} —《${r.songTitle}》(${r.artist} / ${r.keyNote})${
          r.dedicationNote ? `｜備註：${r.dedicationNote}` : ''
        }${r.isVipPriority ? ' ★貴賓優先' : ''}`
    );
    const fullText = `${eventTitle}｜晚會主持人專用來賓點歌紀錄表（共 ${records.length} 首）\n${lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedLog(true);
      window.setTimeout(() => setCopiedLog(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCsv = () => {
    const headers = [
      '順序',
      '狀態',
      '貴賓優先',
      '桌次/單位',
      '來賓姓名',
      '點唱曲名',
      '原唱',
      '音調/演唱方式',
      '祝福詞/主持備註',
      '登記時間',
      '唱畢時間',
    ];
    const rows = records.map((r, idx) => [
      String(idx + 1),
      STATUS_META[r.status].label,
      r.isVipPriority ? '是' : '否',
      r.tableOrUnit,
      r.guestName,
      r.songTitle,
      r.artist,
      r.keyNote,
      r.dedicationNote,
      r.createdAt,
      r.completedAt || '',
    ]);
    const csvContent =
      '\ufeff' +
      [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `晚會來賓點歌紀錄表_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-4">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-[#E5A93B]" />
            <span>晚會主持人專用來賓點歌紀錄表</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            即時登記桌次來賓點唱歌曲、排唱調度、大銀幕登台唱名投影、一鍵送入卡拉OK並匯出 Excel 紀錄。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0A0E17] border border-slate-800 text-xs tabular-nums">
            <span className="text-slate-300">
              總計 <strong className="text-white">{stats.total}</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="text-amber-300">
              候唱 <strong>{stats.waiting}</strong>
            </span>
            <span className="text-slate-700">|</span>
            <span className="text-emerald-300">
              已唱 <strong>{stats.done}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyTextLog}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedLog ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedLog ? '已複製清單' : '複製紀錄'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>匯出 Excel CSV</span>
          </button>
        </div>
      </div>

      {/* Live On-Stage & Next-Up Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#E5A93B]/50 bg-[#0B101C] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#E5A93B] flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              <span>目前登台獻唱來賓</span>
            </div>
            {currentSinger ? (
              <div className="mt-1">
                <div className="text-sm sm:text-base font-extrabold text-white truncate">
                  {currentSinger.tableOrUnit} · {currentSinger.guestName}
                </div>
                <div className="text-xs text-amber-200 truncate">
                  《{currentSinger.songTitle}》— {currentSinger.artist}（{currentSinger.keyNote}）
                </div>
              </div>
            ) : (
              <div className="mt-1 text-xs text-slate-400">
                尚未呼叫來賓登台，請於下方紀錄表點選「請上台」。
              </div>
            )}
          </div>
          {currentSinger && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onProjectSinger(currentSinger)}
                className="h-9 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>投影大銀幕</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetStatus(currentSinger.id, 'done')}
                className="h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>唱畢</span>
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B101C] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-sky-400 flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" />
              <span>下一位預備登台（提醒場控遞麥克風）</span>
            </div>
            {nextWaiting ? (
              <div className="mt-1">
                <div className="text-sm sm:text-base font-bold text-white truncate">
                  {nextWaiting.tableOrUnit} · {nextWaiting.guestName}
                  {nextWaiting.isVipPriority && (
                    <span className="ml-1.5 text-[11px] font-bold text-[#E5A93B]">★貴賓優先</span>
                  )}
                </div>
                <div className="text-xs text-slate-300 truncate">
                  《{nextWaiting.songTitle}》— {nextWaiting.artist}（{nextWaiting.keyNote}）
                </div>
              </div>
            ) : (
              <div className="mt-1 text-xs text-slate-400">目前候唱名單為空，可立即新增來賓點歌。</div>
            )}
          </div>
          {nextWaiting && (
            <button
              type="button"
              onClick={() => handleCallOnStage(nextWaiting)}
              className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 text-[#E5A93B]" />
              <span>立即請上台</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Guest Song Registration Form */}
      <form
        onSubmit={handleAddRecord}
        className="rounded-xl border border-slate-800 bg-[#0B101C] p-3.5 space-y-2.5"
      >
        <div className="text-xs font-bold text-slate-300">快速登記來賓點歌（支援輸入或選取內建金曲）</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2">
          <input
            type="text"
            value={tableOrUnit}
            onChange={(e) => setTableOrUnit(e.target.value)}
            placeholder="桌次／單位（如主桌、第3桌）"
            className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-semibold"
          />
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="來賓姓名／稱謂（必填）"
            className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-bold"
          />
          <div className="lg:col-span-3">
            <input
              type="text"
              required
              list="gala-ktv-songbook-datalist"
              value={songTitle}
              onChange={(e) => handleSongTitleChange(e.target.value)}
              placeholder="點唱歌曲名稱（必填，可下拉選歌）"
              className="w-full h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-bold"
            />
            <datalist id="gala-ktv-songbook-datalist">
              {KARAOKE_SONGBOOK.map((s) => (
                <option key={s.code} value={s.title}>
                  {s.code} · {s.artist} ({s.category})
                </option>
              ))}
            </datalist>
          </div>
          <input
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="原唱歌手"
            className="lg:col-span-2 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={keyNote}
            onChange={(e) => setKeyNote(e.target.value)}
            placeholder="音調/合唱（如降2Key）"
            className="lg:col-span-3 h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={dedicationNote}
            onChange={(e) => setDedicationNote(e.target.value)}
            placeholder="主持人唱名祝福詞或特別備註（例如：慶祝結婚週年、邀全桌一起乾杯...）"
            className="flex-1 min-w-[220px] h-10 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
          />

          <label className="h-10 px-3 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-amber-200 inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isVipPriority}
              onChange={(e) => setIsVipPriority(e.target.checked)}
              className="accent-[#E5A93B] w-4 h-4"
            />
            <span>貴賓優先插播</span>
          </label>

          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>登記加入點歌表</span>
          </button>
        </div>
      </form>

      {ktvToast && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs font-semibold">
          {ktvToast}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1 bg-[#0A0E17] p-1 rounded-lg border border-slate-800">
          {(
            [
              { id: 'all', label: `全部 (${stats.total})` },
              { id: 'waiting', label: `候唱中 (${stats.waiting})` },
              { id: 'singing', label: `獻唱中 (${stats.singing})` },
              { id: 'done', label: `已唱完 (${stats.done})` },
              { id: 'skipped', label: '暫過號' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[#E5A93B] text-[#0B0C0E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="搜尋桌次、來賓或歌名..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs"
            />
          </div>

          {!confirmClear ? (
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => setConfirmClear(true)}
              className="h-9 px-2.5 rounded-lg bg-slate-900 hover:bg-rose-900/70 border border-slate-700 text-slate-300 text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              清空名單
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onChangeRecords(() => []);
                  setConfirmClear(false);
                }}
                className="h-9 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                確認清空
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="h-9 px-2.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Record Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead className="bg-[#0A0E17] border-b border-slate-800 text-[11px] font-bold text-slate-400">
            <tr>
              <th className="py-2.5 px-3 w-12">順序</th>
              <th className="py-2.5 px-3 w-24">狀態</th>
              <th className="py-2.5 px-3 w-44">桌次／來賓</th>
              <th className="py-2.5 px-3 w-52">點唱歌曲與音調</th>
              <th className="py-2.5 px-3">祝福詞／主持備註（可直接編輯）</th>
              <th className="py-2.5 px-3 text-right w-72">主持人調度操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-xs">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  目前沒有符合條件的來賓點歌紀錄，請使用上方表單登記新曲目。
                </td>
              </tr>
            ) : (
              filteredRecords.map((rec) => {
                const fullIdx = records.findIndex((item) => item.id === rec.id);
                const statusInfo = STATUS_META[rec.status];
                return (
                  <tr
                    key={rec.id}
                    className={`transition-colors ${
                      rec.status === 'singing'
                        ? 'bg-[#1D1B12]'
                        : rec.status === 'done'
                        ? 'bg-[#0B0F18] opacity-70'
                        : 'bg-[#0E1422] hover:bg-[#131B2D]'
                    }`}
                  >
                    <td className="py-3 px-3 font-mono font-bold text-slate-300 tabular-nums align-top">
                      <div>#{fullIdx + 1}</div>
                      <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                        {rec.createdAt}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold whitespace-nowrap ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                      {rec.isVipPriority && (
                        <div className="mt-1 text-[10px] font-bold text-[#E5A93B] flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-[#E5A93B]" />
                          <span>貴賓插播</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="font-extrabold text-white text-sm">{rec.guestName}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{rec.tableOrUnit}</div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="font-bold text-amber-200 text-sm">
                        《{rec.songTitle}》
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {rec.artist} · {rec.keyNote}
                        {rec.songCode ? ` · #${rec.songCode}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <input
                        type="text"
                        value={rec.dedicationNote}
                        onChange={(e) => handleUpdateNote(rec.id, e.target.value)}
                        placeholder="點擊補記祝福詞或備註..."
                        className="w-full h-8 px-2.5 rounded bg-white text-black placeholder:text-slate-400 text-xs border border-slate-300"
                      />
                      {rec.completedAt && rec.status === 'done' && (
                        <div className="text-[10px] text-emerald-400 mt-1 tabular-nums">
                          唱畢時間：{rec.completedAt}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {rec.status !== 'singing' ? (
                          <button
                            type="button"
                            onClick={() => handleCallOnStage(rec)}
                            className="h-8 px-2.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Mic className="w-3 h-3" />
                            <span>請上台</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetStatus(rec.id, 'done')}
                            className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>已唱完</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onProjectSinger(rec)}
                          title="大銀幕投影此來賓登台畫面"
                          className="h-8 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>投影</span>
                        </button>

                        {onSendToKtv && (
                          <button
                            type="button"
                            disabled={sendingKtvId === rec.id}
                            onClick={() => void handlePushKtv(rec)}
                            title="同步點入卡拉OK點歌系統"
                            className={`h-8 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              rec.sentToKtv
                                ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-200'
                                : 'bg-slate-800 hover:bg-cyan-900/70 border-slate-700 text-cyan-200'
                            }`}
                          >
                            <Send className="w-3 h-3" />
                            <span>{rec.sentToKtv ? '已送KTV' : '送KTV'}</span>
                          </button>
                        )}

                        {rec.status === 'waiting' && (
                          <button
                            type="button"
                            onClick={() => handleSetStatus(rec.id, 'skipped')}
                            title="標記暫過號"
                            className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handlePromoteTop(rec.id)}
                          disabled={fullIdx <= 0}
                          title="頂置優先插播"
                          className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-amber-600/80 text-amber-300 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMove(rec.id, -1)}
                          disabled={fullIdx <= 0}
                          title="上移順位"
                          className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMove(rec.id, 1)}
                          disabled={fullIdx >= records.length - 1}
                          title="下移順位"
                          className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          title="刪除此筆點歌"
                          className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
