/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_GALA_PRIZES,
  DEFAULT_GALA_RUNDOWN,
  DEFAULT_GALA_TEAMS,
  type GalaPrizeItem,
  type GalaTeamScore,
  type RundownCueItem,
} from './stageHostData';
import { stageAudioEngine, type StageSfxId } from './stageAudioEngine';
import { AiHostSpeechPanel } from './AiHostSpeechPanel';
import {
  DEFAULT_GALA_GUEST_SONG_LOGS,
  GalaGuestSongLogPanel,
  type GalaGuestSongRecord,
} from './GalaGuestSongLogPanel';

const GALA_STORAGE_KEY = 'ais_gala_host_state_v1';

interface SavedGalaState {
  eventTitle: string;
  prizes: GalaPrizeItem[];
  entrantsText: string;
  teams: GalaTeamScore[];
  rundown: RundownCueItem[];
  guestSongLogs: GalaGuestSongRecord[];
}

function defaultEntrantsList(): string {
  return Array.from({ length: 30 }, (_, i) => `摸彩券 ${String(i + 1).padStart(3, '0')} 號`).join(
    '\n'
  );
}

function loadGalaState(): SavedGalaState {
  try {
    const raw = localStorage.getItem(GALA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedGalaState>;
      return {
        eventTitle: parsed.eventTitle || '2026 璀璨星光年度尾牙暨聯歡晚會',
        prizes: Array.isArray(parsed.prizes) && parsed.prizes.length ? parsed.prizes : DEFAULT_GALA_PRIZES,
        entrantsText: typeof parsed.entrantsText === 'string' ? parsed.entrantsText : defaultEntrantsList(),
        teams: Array.isArray(parsed.teams) && parsed.teams.length ? parsed.teams : DEFAULT_GALA_TEAMS,
        rundown: Array.isArray(parsed.rundown) && parsed.rundown.length ? parsed.rundown : DEFAULT_GALA_RUNDOWN,
        guestSongLogs: Array.isArray(parsed.guestSongLogs)
          ? parsed.guestSongLogs
          : DEFAULT_GALA_GUEST_SONG_LOGS,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    eventTitle: '2026 璀璨星光年度尾牙暨聯歡晚會',
    prizes: DEFAULT_GALA_PRIZES,
    entrantsText: defaultEntrantsList(),
    teams: DEFAULT_GALA_TEAMS,
    rundown: DEFAULT_GALA_RUNDOWN,
    guestSongLogs: DEFAULT_GALA_GUEST_SONG_LOGS,
  };
}

export interface GalaHostWorkspaceProps {
  onSendGuestSongToKtv?: (record: GalaGuestSongRecord) => Promise<boolean> | boolean;
}

export const GalaHostWorkspace: React.FC<GalaHostWorkspaceProps> = ({
  onSendGuestSongToKtv,
}) => {
  const [state, setState] = useState<SavedGalaState>(() => loadGalaState());
  const [selectedPrizeId, setSelectedPrizeId] = useState<string>(state.prizes[0]?.id || '');
  const [drawing, setDrawing] = useState(false);
  const [rollingCandidate, setRollingCandidate] = useState<string>('');
  const [latestWinner, setLatestWinner] = useState<{
    prizeTier: string;
    prizeTitle: string;
    winner: string;
  } | null>(null);
  const [copiedWinners, setCopiedWinners] = useState(false);

  // Add prize form
  const [newTier, setNewTier] = useState('');
  const [newPrizeTitle, setNewPrizeTitle] = useState('');
  const [newPrizeQty, setNewPrizeQty] = useState(1);

  // Stage countdown & projection
  const [stageTimerSec, setStageTimerSec] = useState(180);
  const [stageTimerOn, setStageTimerOn] = useState(false);
  const [projectionMode, setProjectionMode] = useState<
    'none' | 'winner' | 'scoreboard' | 'singer'
  >('none');
  const [projectedSinger, setProjectedSinger] = useState<GalaGuestSongRecord | null>(null);
  const [volume, setVolume] = useState<number>(stageAudioEngine.getMasterVolume());
  const [activeCueId, setActiveCueId] = useState<string>(state.rundown[0]?.id || '');
  const [countdownText, setCountdownText] = useState<string | null>(null);

  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(GALA_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!stageTimerOn) return;
    const id = window.setInterval(() => {
      setStageTimerSec((prev) => {
        if (prev <= 1) {
          setStageTimerOn(false);
          stageAudioEngine.playSfx('countdown_done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stageTimerOn]);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    };
  }, []);

  const allEntrants = state.entrantsText
    .split(/[\n,，、]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const alreadyWonSet = new Set(state.prizes.flatMap((p) => p.winners));
  const remainingEntrants = allEntrants.filter((name) => !alreadyWonSet.has(name));
  const selectedPrize =
    state.prizes.find((p) => p.id === selectedPrizeId) || state.prizes[0] || null;

  const handleDrawWinner = () => {
    if (drawing || !selectedPrize) return;
    if (selectedPrize.winners.length >= selectedPrize.qty) return;
    if (remainingEntrants.length === 0) return;

    setDrawing(true);
    stageAudioEngine.playSfx('drum_roll');

    let ticks = 0;
    if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    rollTimerRef.current = window.setInterval(() => {
      ticks += 1;
      const pick = remainingEntrants[Math.floor(Math.random() * remainingEntrants.length)];
      setRollingCandidate(pick);
      if (ticks >= 24) {
        if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
        rollTimerRef.current = null;
        const finalWinner =
          remainingEntrants[Math.floor(Math.random() * remainingEntrants.length)];
        setRollingCandidate(finalWinner);
        setLatestWinner({
          prizeTier: selectedPrize.tierName,
          prizeTitle: selectedPrize.prizeTitle,
          winner: finalWinner,
        });
        setState((prev) => ({
          ...prev,
          prizes: prev.prizes.map((p) =>
            p.id === selectedPrize.id ? { ...p, winners: [...p.winners, finalWinner] } : p
          ),
        }));
        setDrawing(false);
        stageAudioEngine.playSfx('jackpot');
      }
    }, 75);
  };

  const handleRun321Countdown = () => {
    const seq = ['3', '2', '1', 'GO!'];
    seq.forEach((label, idx) => {
      window.setTimeout(() => {
        setCountdownText(label);
        stageAudioEngine.playSfx(idx < 3 ? 'countdown_beep' : 'gong');
      }, idx * 750);
    });
    window.setTimeout(() => setCountdownText(null), 3600);
  };

  const handleAddPrize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeTitle.trim()) return;
    const item: GalaPrizeItem = {
      id: `pr-${Date.now()}`,
      tierName: newTier.trim() || '現場加碼獎',
      prizeTitle: newPrizeTitle.trim(),
      qty: Math.max(1, Math.min(50, Number(newPrizeQty) || 1)),
      sponsor: '現場貴賓贊助',
      winners: [],
    };
    setState((prev) => ({ ...prev, prizes: [item, ...prev.prizes] }));
    setSelectedPrizeId(item.id);
    setNewTier('');
    setNewPrizeTitle('');
    setNewPrizeQty(1);
  };

  const handleCopyAllWinners = async () => {
    const lines = state.prizes.map(
      (p) =>
        `【${p.tierName}】${p.prizeTitle}：${p.winners.length ? p.winners.join('、') : '尚未抽出'}`
    );
    try {
      await navigator.clipboard.writeText(`${state.eventTitle} 得獎名單\n${lines.join('\n')}`);
      setCopiedWinners(true);
      window.setTimeout(() => setCopiedWinners(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleScoreTeam = (teamId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t
      ),
    }));
    if (delta > 0) stageAudioEngine.playSfx('countdown_beep');
  };

  const sortedTeams = [...state.teams].sort((a, b) => b.score - a.score);
  const topScore = sortedTeams[0]?.score || 0;
  const activeCue = state.rundown.find((c) => c.id === activeCueId) || state.rundown[0];

  const hypeSfx: Array<{ id: StageSfxId; label: string }> = [
    { id: 'applause', label: '熱烈掌聲' },
    { id: 'cheer', label: '全場歡呼' },
    { id: 'drum_roll', label: '鼓聲懸念' },
    { id: 'jackpot', label: '中獎慶祝' },
    { id: 'gong', label: '敲鑼開場' },
    { id: 'fanfare', label: '頒獎號角' },
  ];

  const mins = Math.floor(stageTimerSec / 60);
  const secs = stageTimerSec % 60;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Gala Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs text-slate-400 mb-1">晚會活動名稱（同步大銀幕投影）</label>
          <input
            type="text"
            value={state.eventTitle}
            onChange={(e) => setState((prev) => ({ ...prev, eventTitle: e.target.value }))}
            className="w-full max-w-xl h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-2 rounded-lg bg-[#0A0E17] border border-slate-700 font-mono text-xl font-extrabold text-white tabular-nums">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <button
            type="button"
            onClick={() => setStageTimerOn((v) => !v)}
            className="h-10 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {stageTimerOn ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{stageTimerOn ? '暫停' : '倒數'}</span>
          </button>
          <button
            type="button"
            onClick={handleRun321Countdown}
            className="h-10 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            全場 3-2-1 倒數
          </button>
          <button
            type="button"
            onClick={() => setProjectionMode('winner')}
            className="h-10 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4" />
            <span>大銀幕抽獎投影</span>
          </button>
          <button
            type="button"
            onClick={() => setProjectionMode('scoreboard')}
            className="h-10 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-[#E5A93B]" />
            <span>大銀幕計分板</span>
          </button>
        </div>
      </div>

      {/* Big 3-2-1 Flash Overlay */}
      {countdownText && (
        <div className="fixed inset-0 z-[105] bg-black/80 flex items-center justify-center pointer-events-none">
          <div className="text-8xl sm:text-9xl font-mono font-black text-[#E5A93B] tracking-tight">
            {countdownText}
          </div>
        </div>
      )}

      {/* Main 2-Column Gala Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Interactive Lucky Draw Machine */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#E5A93B]" />
                <span>晚會幸運摸彩抽獎機</span>
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                待抽名單 {remainingEntrants.length} / 總人數 {allEntrants.length}（已中獎自動排除不重複）
              </span>
            </div>

            {/* Prize Tier Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {state.prizes.map((p) => {
                const active = p.id === selectedPrize?.id;
                const full = p.winners.length >= p.qty;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPrizeId(p.id)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1A2233] border-[#E5A93B]'
                        : 'bg-[#0C1018] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-bold text-[#E5A93B]">{p.tierName}</span>
                      <span className={`font-mono tabular-nums ${full ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {p.winners.length}/{p.qty} 名
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white mt-1 line-clamp-2">{p.prizeTitle}</div>
                  </button>
                );
              })}
            </div>

            {/* Live Drum-Roll Stage Box */}
            <div className="rounded-xl border border-slate-700 bg-[#080B12] p-6 text-center space-y-4">
              <div className="text-xs sm:text-sm text-amber-300 font-semibold">
                {selectedPrize
                  ? `即將抽出：【${selectedPrize.tierName}】${selectedPrize.prizeTitle}`
                  : '請先新增或選擇一個獎項'}
              </div>
              <div className="min-h-[68px] flex items-center justify-center">
                <div className="text-3xl sm:text-5xl font-extrabold text-white tracking-wide">
                  {drawing
                    ? rollingCandidate || '抽獎中...'
                    : latestWinner
                    ? latestWinner.winner
                    : '準備就緒・請按下方抽出'}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={
                    drawing ||
                    !selectedPrize ||
                    selectedPrize.winners.length >= selectedPrize.qty ||
                    remainingEntrants.length === 0
                  }
                  onClick={handleDrawWinner}
                  className="h-12 px-7 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-base font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  <Sparkles className="w-5 h-5" />
                  <span>
                    {drawing
                      ? '鼓聲揭曉中...'
                      : selectedPrize && selectedPrize.winners.length >= selectedPrize.qty
                      ? '此獎項名額已抽完'
                      : '立即抽出幸運得主！'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyAllWinners()}
                  className="h-12 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedWinners ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedWinners ? '已複製名單' : '複製得獎名單'}</span>
                </button>
              </div>
            </div>

            {/* Winner Log + Add Prize + Entrant Pool */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">抽獎名單（每行一位或逗號分隔）</span>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        entrantsText: Array.from(
                          { length: 100 },
                          (_, i) => `摸彩券 ${String(i + 1).padStart(3, '0')} 號`
                        ).join('\n'),
                      }))
                    }
                    className="text-[#E5A93B] hover:underline font-semibold cursor-pointer"
                  >
                    一鍵產生 001～100 號
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={state.entrantsText}
                  onChange={(e) => setState((prev) => ({ ...prev, entrantsText: e.target.value }))}
                  className="w-full rounded-lg bg-white text-black border border-slate-300 p-2.5 text-xs font-medium leading-relaxed"
                />
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-300">已中獎紀錄與加碼獎項</div>
                <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                  {state.prizes.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg bg-[#0C1018] border border-slate-800 px-2.5 py-1.5 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[#E5A93B] font-bold">{p.tierName}：</span>
                        <span className="text-slate-200">
                          {p.winners.length ? p.winners.join('、') : '尚待抽出'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            prizes: prev.prizes.map((x) =>
                              x.id === p.id ? { ...x, winners: [] } : x
                            ),
                          }))
                        }
                        title="重抽此獎項"
                        className="text-slate-400 hover:text-amber-300 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddPrize} className="grid grid-cols-12 gap-1.5">
                  <input
                    type="text"
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value)}
                    placeholder="獎別"
                    className="col-span-3 h-9 px-2 rounded-lg bg-white text-black border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={newPrizeTitle}
                    onChange={(e) => setNewPrizeTitle(e.target.value)}
                    placeholder="現場加碼獎品內容"
                    className="col-span-5 h-9 px-2 rounded-lg bg-white text-black border border-slate-300 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newPrizeQty}
                    onChange={(e) => setNewPrizeQty(Number(e.target.value) || 1)}
                    className="col-span-2 h-9 px-2 rounded-lg bg-white text-black border border-slate-300 text-xs font-mono font-bold"
                  />
                  <button
                    type="submit"
                    className="col-span-2 h-9 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Gala Program & MC Script */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-white">晚會節目流程與熱場提詞</h3>
              <span className="text-xs text-slate-400">點選切換提詞內容</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {state.rundown.map((cue) => (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => setActiveCueId(cue.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    cue.id === activeCue?.id
                      ? 'bg-[#1A2233] border-[#E5A93B]'
                      : 'bg-[#0C1018] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    {cue.timeSlot} · {cue.durationMin} 分鐘
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white mt-0.5">{cue.title}</div>
                </button>
              ))}
            </div>
            {activeCue && (
              <div className="space-y-3">
                <textarea
                  rows={4}
                  value={activeCue.mcScript}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    setState((prev) => ({
                      ...prev,
                      rundown: prev.rundown.map((c) =>
                        c.id === activeCue.id ? { ...c, mcScript: nextText } : c
                      ),
                    }));
                  }}
                  className="w-full rounded-xl bg-white text-black border border-slate-300 p-3.5 text-sm sm:text-base font-bold leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                />
                <AiHostSpeechPanel
                  key={`gala-${activeCue.id}`}
                  eventTitle={state.eventTitle}
                  defaultRole="gala_topic_mc"
                  defaultTopic={activeCue.title}
                  defaultTone="熱情活潑、帶動全場氣氛"
                  onApplyToPrompter={(scriptText) => {
                    setState((prev) => ({
                      ...prev,
                      rundown: prev.rundown.map((c) =>
                        c.id === activeCue.id ? { ...c, mcScript: scriptText } : c
                      ),
                    }));
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Hype SFX Deck + Interactive Team Scoreboard */}
        <div className="lg:col-span-5 space-y-5">
          {/* Hype SFX Console */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white">晚會氣氛音效盤</h3>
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
                  aria-label="晚會音效音量"
                  className="w-24 accent-[#E5A93B]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {hypeSfx.map((pad) => (
                <button
                  key={pad.id}
                  type="button"
                  onClick={() => stageAudioEngine.playSfx(pad.id)}
                  className="h-12 px-3 rounded-xl bg-[#0D121D] hover:bg-[#1B2438] border border-slate-700 hover:border-[#E5A93B] text-sm font-bold text-white cursor-pointer active:scale-95 transition-transform"
                >
                  {pad.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Team Game Scoreboard */}
          <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E5A93B]" />
                <span>舞台互動遊戲計分板</span>
              </h3>
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    teams: prev.teams.map((t) => ({ ...t, score: 0 })),
                  }))
                }
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>歸零重算</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {state.teams.map((team) => {
                const isLead = topScore > 0 && team.score === topScore;
                return (
                  <div
                    key={team.id}
                    className={`rounded-xl border bg-[#0C1018] p-3 flex flex-wrap items-center justify-between gap-2 ${team.colorClass}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="text"
                        value={team.name}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            teams: prev.teams.map((t) =>
                              t.id === team.id ? { ...t, name: e.target.value } : t
                            ),
                          }))
                        }
                        className="w-28 h-8 px-2 rounded bg-white text-black text-xs font-bold"
                      />
                      {isLead && <span className="text-xs font-bold text-[#E5A93B]">目前領先</span>}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-2xl font-extrabold text-white tabular-nums min-w-[44px] text-right mr-1">
                        {team.score}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleScoreTeam(team.id, 1)}
                        className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScoreTeam(team.id, 5)}
                        className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScoreTeam(team.id, 10)}
                        className="h-8 px-2.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScoreTeam(team.id, -1)}
                        className="h-8 px-2 rounded-lg bg-slate-900 hover:bg-rose-800 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        -1
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  teams: [
                    ...prev.teams,
                    {
                      id: `tm-${Date.now()}`,
                      name: `第 ${prev.teams.length + 1} 隊`,
                      colorClass: 'border-slate-600 text-slate-200',
                      score: 0,
                    },
                  ],
                }))
              }
              className="w-full h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增競賽隊伍</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Gala Host Guest Song Request Record Table */}
      <GalaGuestSongLogPanel
        eventTitle={state.eventTitle}
        records={state.guestSongLogs}
        onChangeRecords={(updater) =>
          setState((prev) => ({
            ...prev,
            guestSongLogs: updater(prev.guestSongLogs),
          }))
        }
        onProjectSinger={(rec) => {
          setProjectedSinger(rec);
          setProjectionMode('singer');
          stageAudioEngine.playSfx('applause');
        }}
        onSendToKtv={onSendGuestSongToKtv}
      />

      {/* Big Screen Projection Modal */}
      {projectionMode !== 'none' && (
        <div
          className="fixed inset-0 z-[100] bg-gradient-to-br from-[#120B24] via-[#0B1020] to-[#080B12] text-white flex flex-col justify-between p-6 sm:p-12"
          role="dialog"
          aria-modal="true"
          aria-label="晚會大銀幕投影畫面"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="text-base sm:text-xl font-bold text-[#E5A93B]">{state.eventTitle}</div>
            <div className="flex items-center gap-2">
              {projectionMode === 'winner' && (
                <button
                  type="button"
                  disabled={
                    drawing ||
                    !selectedPrize ||
                    selectedPrize.winners.length >= selectedPrize.qty ||
                    remainingEntrants.length === 0
                  }
                  onClick={handleDrawWinner}
                  className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold cursor-pointer disabled:opacity-45"
                >
                  {drawing ? '抽獎中...' : '現場再抽一位'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setProjectionMode('none')}
                className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>結束投影</span>
              </button>
            </div>
          </div>

          {projectionMode === 'winner' ? (
            <div className="max-w-4xl mx-auto text-center space-y-6 my-auto">
              <div className="text-xl sm:text-2xl text-amber-300 font-bold">
                {latestWinner
                  ? `恭喜獲得【${latestWinner.prizeTier}】${latestWinner.prizeTitle}`
                  : selectedPrize
                  ? `即將抽出【${selectedPrize.tierName}】${selectedPrize.prizeTitle}`
                  : '幸運摸彩時刻'}
              </div>
              <div className="text-5xl sm:text-7xl lg:text-8xl font-black text-white tracking-tight">
                {drawing
                  ? rollingCandidate || '鼓聲揭曉中...'
                  : latestWinner?.winner || '等待主持人按下抽獎'}
              </div>
            </div>
          ) : projectionMode === 'singer' && projectedSinger ? (
            <div className="max-w-4xl mx-auto text-center space-y-6 my-auto">
              <div className="text-lg sm:text-2xl text-amber-300 font-bold tracking-wide">
                熱烈掌聲歡迎登台獻唱 · {projectedSinger.tableOrUnit}
              </div>
              <div className="text-5xl sm:text-7xl lg:text-8xl font-black text-white tracking-tight">
                {projectedSinger.guestName}
              </div>
              <div className="text-2xl sm:text-4xl font-extrabold text-[#E5A93B]">
                《{projectedSinger.songTitle}》
                <span className="text-lg sm:text-2xl font-semibold text-slate-300 ml-3">
                  {projectedSinger.artist} · {projectedSinger.keyNote}
                </span>
              </div>
              {projectedSinger.dedicationNote && (
                <div className="text-base sm:text-xl text-slate-200 max-w-2xl mx-auto pt-2 border-t border-white/15">
                  {projectedSinger.dedicationNote}
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-5xl w-full mx-auto my-auto space-y-6">
              <h2 className="text-3xl sm:text-5xl font-extrabold text-center text-[#E5A93B]">
                現場互動遊戲即時戰績
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {sortedTeams.map((team, idx) => (
                  <div
                    key={team.id}
                    className="rounded-2xl border border-slate-700 bg-slate-900/80 p-6 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm text-slate-400 font-mono">第 {idx + 1} 名</div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                        {team.name}
                      </div>
                    </div>
                    <div className="font-mono text-5xl sm:text-6xl font-black text-[#E5A93B] tabular-nums">
                      {team.score}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400">
            <span>晚會主持專業控台 · 現場大銀幕投影模式</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stageAudioEngine.playSfx('cheer')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                全場歡呼
              </button>
              <button
                type="button"
                onClick={() => stageAudioEngine.playSfx('applause')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                播放全場掌聲
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
