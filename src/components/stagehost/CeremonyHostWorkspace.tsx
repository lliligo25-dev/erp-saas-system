/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Maximize2,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  CEREMONY_PRESETS,
  type CeremonyCategoryId,
  type RundownCueItem,
  type VipSpeakerItem,
} from './stageHostData';
import { stageAudioEngine, type StageSfxId } from './stageAudioEngine';
import { AiHostSpeechPanel } from './AiHostSpeechPanel';

const STORAGE_KEY = 'ais_ceremony_host_state_v1';

interface SavedCeremonyCategoryState {
  eventTitle: string;
  venue: string;
  hostName: string;
  cues: RundownCueItem[];
  vips: VipSpeakerItem[];
}

type AllCeremonySavedMap = Partial<Record<CeremonyCategoryId, SavedCeremonyCategoryState>>;

function loadSavedMap(): AllCeremonySavedMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AllCeremonySavedMap) : {};
  } catch {
    return {};
  }
}

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CeremonyHostWorkspace: React.FC = () => {
  const [category, setCategory] = useState<CeremonyCategoryId>('wedding');
  const [savedMap, setSavedMap] = useState<AllCeremonySavedMap>(() => loadSavedMap());

  const preset = CEREMONY_PRESETS[category];
  const currentState: SavedCeremonyCategoryState = useMemo(() => {
    const existing = savedMap[category];
    if (existing) return existing;
    return {
      eventTitle: preset.defaultEventTitle,
      venue: preset.defaultVenue,
      hostName: preset.defaultHost,
      cues: preset.cues.map((c) => ({ ...c })),
      vips: preset.vips.map((v) => ({ ...v })),
    };
  }, [savedMap, category, preset]);

  const updateCurrentState = (
    updater: (prev: SavedCeremonyCategoryState) => SavedCeremonyCategoryState
  ) => {
    setSavedMap((prev) => {
      const base = prev[category] || {
        eventTitle: preset.defaultEventTitle,
        venue: preset.defaultVenue,
        hostName: preset.defaultHost,
        cues: preset.cues.map((c) => ({ ...c })),
        vips: preset.vips.map((v) => ({ ...v })),
      };
      const next = { ...prev, [category]: updater(base) };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const [activeCueId, setActiveCueId] = useState<string>(currentState.cues[0]?.id || '');
  const [activeVipId, setActiveVipId] = useState<string | null>(null);
  const [timerSec, setTimerSec] = useState<number>((currentState.cues[0]?.durationMin || 10) * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [prompterSize, setPrompterSize] = useState<'md' | 'lg' | 'xl'>('lg');
  const [volume, setVolume] = useState<number>(stageAudioEngine.getMasterVolume());
  const [stageDisplayOpen, setStageDisplayOpen] = useState(false);

  // Quick Add Cue form
  const [newCueTime, setNewCueTime] = useState('14:00');
  const [newCueTitle, setNewCueTitle] = useState('');
  const [newCueMin, setNewCueMin] = useState(10);

  // Quick Add VIP form
  const [newVipTitle, setNewVipTitle] = useState('');
  const [newVipName, setNewVipName] = useState('');
  const [newVipMin, setNewVipMin] = useState(3);

  // Sync activeCueId when category changes
  useEffect(() => {
    const first = currentState.cues[0];
    setActiveCueId(first?.id || '');
    setActiveVipId(null);
    setTimerRunning(false);
    setTimerSec((first?.durationMin || 10) * 60);
  }, [category]);

  // Countdown tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          stageAudioEngine.playSfx(category === 'memorial' ? 'memorial_bell' : 'countdown_done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, category]);

  const activeCue =
    currentState.cues.find((c) => c.id === activeCueId) || currentState.cues[0] || null;
  const activeVip = currentState.vips.find((v) => v.id === activeVipId) || null;

  const selectCue = (cue: RundownCueItem) => {
    setActiveCueId(cue.id);
    setActiveVipId(null);
    setTimerRunning(false);
    setTimerSec(Math.max(1, cue.durationMin) * 60);
  };

  const handleAddCue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newCueTitle.trim();
    if (!cleanTitle) return;
    const created: RundownCueItem = {
      id: `cue-${Date.now()}`,
      timeSlot: newCueTime.trim() || '待定',
      title: cleanTitle,
      durationMin: Math.max(1, Math.min(180, Number(newCueMin) || 10)),
      cueNote: '請音控與燈光配合司儀口令切換',
      mcScript: `現在進行「${cleanTitle}」，請現場各位貴賓共同見證！`,
      done: false,
    };
    updateCurrentState((prev) => ({ ...prev, cues: [...prev.cues, created] }));
    setNewCueTitle('');
    setActiveCueId(created.id);
    setTimerSec(created.durationMin * 60);
  };

  const handleMoveCue = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= currentState.cues.length) return;
    updateCurrentState((prev) => {
      const next = [...prev.cues];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, cues: next };
    });
  };

  const handleAddVip = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newVipName.trim();
    if (!cleanName) return;
    const created: VipSpeakerItem = {
      id: `vip-${Date.now()}`,
      title: newVipTitle.trim() || (category === 'memorial' ? '公奠代表' : '特邀貴賓'),
      name: cleanName,
      speechMin: Math.max(1, Math.min(60, Number(newVipMin) || 3)),
      announced: false,
    };
    updateCurrentState((prev) => ({ ...prev, vips: [...prev.vips, created] }));
    setNewVipTitle('');
    setNewVipName('');
  };

  const handleAnnounceVip = (vip: VipSpeakerItem) => {
    setActiveVipId(vip.id);
    setTimerRunning(false);
    setTimerSec(vip.speechMin * 60);
    updateCurrentState((prev) => ({
      ...prev,
      vips: prev.vips.map((v) => (v.id === vip.id ? { ...v, announced: true } : v)),
    }));
    stageAudioEngine.playSfx(category === 'memorial' ? 'memorial_bell' : 'applause');
  };

  const handleResetPreset = () => {
    updateCurrentState(() => ({
      eventTitle: preset.defaultEventTitle,
      venue: preset.defaultVenue,
      hostName: preset.defaultHost,
      cues: preset.cues.map((c) => ({ ...c })),
      vips: preset.vips.map((v) => ({ ...v })),
    }));
    setActiveCueId(preset.cues[0]?.id || '');
    setActiveVipId(null);
    setTimerRunning(false);
    setTimerSec((preset.cues[0]?.durationMin || 10) * 60);
  };

  const sfxButtons: Array<{ id: StageSfxId; label: string; desc: string }> =
    category === 'memorial'
      ? [
          { id: 'memorial_bell', label: '追思肅靜磬音', desc: '奠禮開始／家奠／啟靈莊嚴引磬' },
          { id: 'countdown_beep', label: '靜音提醒音', desc: '低調輕聲提醒場控換場' },
        ]
      : [
          { id: 'wedding_chime', label: '婚禮進場鐘聲', desc: '新人與主婚人進場幸福鐘聲' },
          { id: 'applause', label: '熱烈掌聲', desc: '介紹貴賓與致詞完畢全場掌聲' },
          { id: 'fanfare', label: '頒獎典禮號角', desc: '剪綵、印信交接與表揚頒獎' },
          { id: 'gong', label: '敲鑼開場', desc: '壽宴、開幕、喜慶開場氣勢' },
          { id: 'cheer', label: '舉杯歡呼', desc: '全場舉杯乾杯與慶賀歡呼' },
          { id: 'countdown_done', label: '時間提醒鈴', desc: '貴賓致詞或環節時間到提醒' },
        ];

  const completedCount = currentState.cues.filter((c) => c.done).length;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Category Selector & Event Identity Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0A0E17] border border-slate-800">
            {(Object.keys(CEREMONY_PRESETS) as CeremonyCategoryId[]).map((catKey) => {
              const item = CEREMONY_PRESETS[catKey];
              const active = category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategory(catKey)}
                  className={`h-10 px-3.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#E5A93B] text-[#0B0C0E]'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">
              風格基調：{preset.toneDescription} · 已完成 {completedCount}/{currentState.cues.length} 項流程
            </span>
            <button
              type="button"
              onClick={() => setStageDisplayOpen(true)}
              className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-4 h-4" />
              <span>開啟大銀幕投影畫面</span>
            </button>
            <button
              type="button"
              onClick={handleResetPreset}
              className="h-10 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重設範本</span>
            </button>
          </div>
        </div>

        {/* Editable Event Header Fields (High-contrast white input / black text) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-400">典禮／活動主題（同步大銀幕投影）</span>
            <input
              type="text"
              value={currentState.eventTitle}
              onChange={(e) =>
                updateCurrentState((prev) => ({ ...prev, eventTitle: e.target.value }))
              }
              className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-400">舉辦場地／廳別</span>
            <input
              type="text"
              value={currentState.venue}
              onChange={(e) => updateCurrentState((prev) => ({ ...prev, venue: e.target.value }))}
              className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-400">主司儀／主持人姓名</span>
            <input
              type="text"
              value={currentState.hostName}
              onChange={(e) =>
                updateCurrentState((prev) => ({ ...prev, hostName: e.target.value }))
              }
              className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
            />
          </label>
        </div>
      </div>

      {/* Main 2-Column Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Live Teleprompter + Countdown + Rundown Cue Sheet */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Cue Teleprompter & Countdown Timer */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-xs text-slate-400">
                  {activeVip ? '目前唱名貴賓致詞中' : `目前執行程序 · ${activeCue?.timeSlot || ''}`}
                </div>
                <h2 className={`text-lg sm:text-xl font-bold mt-0.5 ${preset.accentTextClass}`}>
                  {activeVip
                    ? `${activeVip.title} — ${activeVip.name}`
                    : activeCue?.title || '請於下方選擇一個流程節點'}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="px-3.5 py-2 rounded-xl bg-[#0A0E17] border border-slate-700 font-mono text-2xl sm:text-3xl font-extrabold text-white tabular-nums tracking-wider">
                  {formatClock(timerSec)}
                </div>
                <button
                  type="button"
                  onClick={() => setTimerRunning((v) => !v)}
                  className={`h-11 px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    timerRunning
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{timerRunning ? '暫停計時' : '開始倒數'}</span>
                </button>
              </div>
            </div>

            {/* Timer quick adjustments + Prompter font size */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimerSec((s) => s + 60)}
                  className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer tabular-nums"
                >
                  +1 分鐘
                </button>
                <button
                  type="button"
                  onClick={() => setTimerSec((s) => s + 300)}
                  className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer tabular-nums"
                >
                  +5 分鐘
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(
                      (activeVip ? activeVip.speechMin : activeCue?.durationMin || 10) * 60
                    );
                  }}
                  className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                >
                  重設時間
                </button>
              </div>

              <div className="flex items-center gap-1 bg-[#0A0E17] p-1 rounded-lg border border-slate-800">
                <span className="text-slate-400 px-1.5">提詞字體</span>
                {(['md', 'lg', 'xl'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPrompterSize(sz)}
                    className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                      prompterSize === sz
                        ? 'bg-[#E5A93B] text-[#0B0C0E]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sz === 'md' ? '標準' : sz === 'lg' ? '大字' : '特大'}
                  </button>
                ))}
              </div>
            </div>

            {/* Cue Note & Editable Live MC Teleprompter */}
            {activeCue && (
              <div className="space-y-3">
                <div className="rounded-lg bg-[#0A0E17] border border-slate-800 px-3.5 py-2.5 text-xs text-amber-200/90">
                  <strong className="text-amber-300">場控與音控提示：</strong>
                  {activeCue.cueNote}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-[#E5A93B]" />
                    <span>主持人提詞稿（現場可直接修改，自動儲存）</span>
                  </label>
                  <textarea
                    rows={4}
                    value={activeCue.mcScript}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      updateCurrentState((prev) => ({
                        ...prev,
                        cues: prev.cues.map((c) =>
                          c.id === activeCue.id ? { ...c, mcScript: nextText } : c
                        ),
                      }));
                    }}
                    className={`w-full rounded-xl bg-white text-black border border-slate-300 p-4 font-bold leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E5A93B] ${
                      prompterSize === 'xl'
                        ? 'text-xl sm:text-2xl'
                        : prompterSize === 'lg'
                        ? 'text-base sm:text-lg'
                        : 'text-sm sm:text-base'
                    }`}
                  />
                </div>
                <AiHostSpeechPanel
                  key={`${category}-${activeCue.id}-${activeVip?.id || 'none'}`}
                  eventTitle={currentState.eventTitle}
                  defaultRole={
                    activeVip
                      ? 'chair_vip_intro'
                      : category === 'conference'
                      ? 'conference_topic_mc'
                      : 'ceremony_mc'
                  }
                  defaultTopic={activeCue.title}
                  defaultVipInfo={
                    activeVip ? `${activeVip.title} ${activeVip.name}` : ''
                  }
                  ceremonyType={preset.shortLabel}
                  onApplyToPrompter={(scriptText, cueTip) => {
                    updateCurrentState((prev) => ({
                      ...prev,
                      cues: prev.cues.map((c) =>
                        c.id === activeCue.id
                          ? {
                              ...c,
                              mcScript: scriptText,
                              cueNote: cueTip || c.cueNote,
                            }
                          : c
                      ),
                    }));
                  }}
                />
              </div>
            )}
          </div>

          {/* Interactive Rundown Table */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white">典禮程序表（點選立即切換提詞與計時）</h3>
              <span className="text-xs text-slate-400 tabular-nums">共 {currentState.cues.length} 段程序</span>
            </div>

            <div className="space-y-2">
              {currentState.cues.map((cue, idx) => {
                const isSelected = cue.id === activeCue?.id && !activeVipId;
                return (
                  <div
                    key={cue.id}
                    className={`rounded-xl border p-3 transition-colors flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#1A2233] border-[#E5A93B]'
                        : cue.done
                        ? 'bg-[#0C1018] border-slate-800/70 opacity-70'
                        : 'bg-[#0E131E] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentState((prev) => ({
                            ...prev,
                            cues: prev.cues.map((c) =>
                              c.id === cue.id ? { ...c, done: !c.done } : c
                            ),
                          }))
                        }
                        aria-label="標記此程序完成"
                        className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                          cue.done
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                            : 'border-slate-600 text-transparent hover:border-slate-400'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => selectCue(cue)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs text-slate-400 font-mono tabular-nums">
                          {cue.timeSlot} · 預估 {cue.durationMin} 分鐘
                          {isSelected ? ' · 執行中' : ''}
                        </div>
                        <div
                          className={`text-sm font-bold mt-0.5 ${
                            cue.done ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {idx + 1}. {cue.title}
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveCue(idx, -1)}
                        disabled={idx === 0}
                        aria-label="上移程序"
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCue(idx, 1)}
                        disabled={idx === currentState.cues.length - 1}
                        aria-label="下移程序"
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentState((prev) => ({
                            ...prev,
                            cues: prev.cues.filter((c) => c.id !== cue.id),
                          }))
                        }
                        aria-label="刪除程序"
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add new rundown cue */}
            <form onSubmit={handleAddCue} className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newCueTime}
                onChange={(e) => setNewCueTime(e.target.value)}
                placeholder="時間"
                className="sm:col-span-2 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
              />
              <input
                type="text"
                value={newCueTitle}
                onChange={(e) => setNewCueTitle(e.target.value)}
                placeholder="新增流程項目名稱..."
                className="sm:col-span-6 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
              />
              <input
                type="number"
                min={1}
                max={180}
                value={newCueMin}
                onChange={(e) => setNewCueMin(Number(e.target.value) || 5)}
                className="sm:col-span-2 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
              />
              <button
                type="submit"
                className="sm:col-span-2 h-10 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新增程序</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right 5 Cols: Ceremonial Soundboard + VIP Roll-Call */}
        <div className="lg:col-span-5 space-y-5">
          {/* Soundboard */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#E5A93B]" />
                <span>典禮情境音效控台（免外接即時發聲）</span>
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Volume2 className="w-4 h-4 text-slate-400" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    stageAudioEngine.setMasterVolume(v);
                  }}
                  aria-label="音效音量"
                  className="w-20 accent-[#E5A93B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sfxButtons.map((pad) => (
                <button
                  key={pad.id}
                  type="button"
                  onClick={() => stageAudioEngine.playSfx(pad.id)}
                  className="text-left p-3 rounded-xl bg-[#0D121D] hover:bg-[#192235] border border-slate-700 hover:border-[#E5A93B] transition-colors cursor-pointer active:scale-[0.98]"
                >
                  <div className="text-sm font-bold text-white">{pad.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{pad.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* VIP / Tribute Speaker Roll-Call */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#E5A93B]" />
                <span>
                  {category === 'memorial' ? '家奠／公奠團體唱名名單' : '貴賓介紹與致詞唱名台'}
                </span>
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                已唱名 {currentState.vips.filter((v) => v.announced).length}/{currentState.vips.length}
              </span>
            </div>

            <div className="space-y-2">
              {currentState.vips.map((vip) => {
                const isLive = activeVipId === vip.id;
                return (
                  <div
                    key={vip.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                      isLive
                        ? 'bg-[#1A2233] border-[#E5A93B]'
                        : 'bg-[#0E131E] border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-400">
                        {vip.title} · 預估 {vip.speechMin} 分鐘
                        {vip.announced ? ' · 已唱名' : ''}
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5 truncate">{vip.name}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAnnounceVip(vip)}
                        className="h-9 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        {category === 'memorial' ? '唱名致敬' : '唱名上台'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentState((prev) => ({
                            ...prev,
                            vips: prev.vips.filter((v) => v.id !== vip.id),
                          }))
                        }
                        aria-label="刪除貴賓"
                        className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddVip} className="pt-2 border-t border-slate-800 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newVipTitle}
                  onChange={(e) => setNewVipTitle(e.target.value)}
                  placeholder={category === 'memorial' ? '團體／關係' : '頭銜（如理事長）'}
                  className="sm:col-span-5 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                />
                <input
                  type="text"
                  value={newVipName}
                  onChange={(e) => setNewVipName(e.target.value)}
                  placeholder="姓名或單位名稱"
                  className="sm:col-span-5 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                />
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={newVipMin}
                  onChange={(e) => setNewVipMin(Number(e.target.value) || 3)}
                  title="預估分鐘數"
                  className="sm:col-span-2 h-10 px-2 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{category === 'memorial' ? '新增公奠唱名團體' : '新增貴賓致詞名單'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Fullscreen Stage Display Projection Modal (for TV / Projector) */}
      {stageDisplayOpen && (
        <div
          className={`fixed inset-0 z-[100] bg-gradient-to-br ${preset.stageBackdropClass} text-white flex flex-col justify-between p-6 sm:p-12`}
          role="dialog"
          aria-modal="true"
          aria-label="典禮大銀幕投影畫面"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="text-sm sm:text-base text-slate-300 font-semibold">
              {currentState.venue} · 司儀：{currentState.hostName}
            </div>
            <button
              type="button"
              onClick={() => setStageDisplayOpen(false)}
              className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>結束大銀幕投影</span>
            </button>
          </div>

          <div className="max-w-5xl mx-auto text-center space-y-6 my-auto">
            <div className="text-base sm:text-xl text-slate-300 tracking-wide">
              {preset.label}
            </div>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight text-balance">
              {currentState.eventTitle}
            </h1>
            <div className="h-px w-32 bg-white/25 mx-auto" />
            {activeVip ? (
              <div className="space-y-2">
                <div className="text-lg sm:text-2xl text-slate-300">
                  {category === 'memorial' ? '恭請公奠致敬' : '熱烈歡迎貴賓致詞'}
                </div>
                <div className={`text-3xl sm:text-5xl font-extrabold ${preset.accentTextClass}`}>
                  {activeVip.title}　{activeVip.name}
                </div>
              </div>
            ) : activeCue ? (
              <div className="space-y-3">
                <div className="text-base sm:text-xl text-slate-300">現在進行程序</div>
                <div className={`text-2xl sm:text-4xl font-extrabold ${preset.accentTextClass}`}>
                  {activeCue.title}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>流程進度 {completedCount} / {currentState.cues.length}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-base sm:text-lg text-slate-200">
              <Clock className="w-4 h-4" />
              <span>{formatClock(timerSec)}</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
