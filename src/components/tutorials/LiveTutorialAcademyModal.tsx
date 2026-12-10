/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Captions,
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { buildAuthHeaders } from '../../services/confidentialApiClient';
import { InteractiveTutorialStage } from './InteractiveTutorialStage';
import {
  BUILTIN_TUTORIAL_LESSONS,
  TUTORIAL_CATEGORIES,
  type TutorialCategoryKey,
  type TutorialLessonId,
} from './tutorialCurriculum';

export interface CustomTutorialVideoItem {
  videoId: string;
  title: string;
  category: TutorialCategoryKey;
  sourceType: 'youtube' | 'mp4';
  sourceUrl: string;
  embedUrl: string;
  youtubeId?: string;
  durationLabel: string;
  summary: string;
  pinned: boolean;
  publishedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type TutorialAcademyTab = 'interactive' | 'custom_videos' | 'hq_manage';

export interface LiveTutorialAcademyModalProps {
  open: boolean;
  onClose: () => void;
  initialLessonId?: TutorialLessonId;
  initialTab?: TutorialAcademyTab;
}

const SAFE_YT_EMBED_PREFIX = 'https://www.youtube-nocookie.com/embed/';

function isSafeClientVideoUrl(item: CustomTutorialVideoItem): boolean {
  try {
    const parsed = new URL(item.embedUrl);
    if (parsed.protocol !== 'https:') return false;
    if (item.sourceType === 'youtube') {
      return item.embedUrl.startsWith(SAFE_YT_EMBED_PREFIX);
    }
    return true;
  } catch {
    return false;
  }
}

function getCategoryLabel(cat: TutorialCategoryKey): string {
  return TUTORIAL_CATEGORIES.find((c) => c.id === cat)?.label || '系統教學';
}

export const LiveTutorialAcademyModal: React.FC<LiveTutorialAcademyModalProps> = ({
  open,
  onClose,
  initialLessonId = 'tri_engine',
  initialTab = 'interactive',
}) => {
  const [activeTab, setActiveTab] = useState<TutorialAcademyTab>(initialTab);
  const [lessonId, setLessonId] = useState<TutorialLessonId>(initialLessonId);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [stepElapsedMs, setStepElapsedMs] = useState<number>(0);

  // HQ custom videos state
  const [customVideos, setCustomVideos] = useState<CustomTutorialVideoItem[]>([]);
  const [isHqAdmin, setIsHqAdmin] = useState<boolean>(false);
  const [loadingVideos, setLoadingVideos] = useState<boolean>(false);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<TutorialCategoryKey | 'all'>('all');

  // HQ Publisher form state
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<TutorialCategoryKey>('tri_engine');
  const [formUrl, setFormUrl] = useState('');
  const [formDuration, setFormDuration] = useState('03:30');
  const [formSummary, setFormSummary] = useState('');
  const [formPinned, setFormPinned] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyVideoId, setBusyVideoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const speechSupported =
    typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined';

  const activeLesson = useMemo(
    () =>
      BUILTIN_TUTORIAL_LESSONS.find((l) => l.id === lessonId) || BUILTIN_TUTORIAL_LESSONS[0],
    [lessonId]
  );

  const activeStep = activeLesson.steps[stepIdx] || activeLesson.steps[0];
  const stepDurationMs = Math.max(4000, Math.round((activeStep.durationSec * 1000) / speechRate));
  const stepProgressPct = Math.min(100, (stepElapsedMs / stepDurationMs) * 100);

  const filteredCustomVideos = useMemo(() => {
    if (categoryFilter === 'all') return customVideos;
    return customVideos.filter((v) => v.category === categoryFilter);
  }, [customVideos, categoryFilter]);

  const selectedCustomVideo = useMemo(() => {
    if (!filteredCustomVideos.length) return null;
    return (
      filteredCustomVideos.find((v) => v.videoId === selectedVideoId) ||
      filteredCustomVideos[0]
    );
  }, [filteredCustomVideos, selectedVideoId]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis cancellation errors
      }
    }
  }, []);

  const speakText = useCallback(
    (text: string, rate: number) => {
      if (!voiceEnabled || !speechSupported) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'zh-TW';
        utter.rate = rate;
        utter.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices?.() || [];
        const zhVoice =
          voices.find((v) => /zh[-_]?TW/i.test(v.lang)) ||
          voices.find((v) => /zh[-_]?HK|zh[-_]?CN|zh/i.test(v.lang));
        if (zhVoice) utter.voice = zhVoice;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speech errors in unsupported browsers
      }
    },
    [speechSupported, voiceEnabled]
  );

  const fetchCustomVideos = useCallback(async () => {
    setLoadingVideos(true);
    try {
      const resp = await fetch('/api/tutorials/videos', {
        credentials: 'include',
        headers: buildAuthHeaders(),
        cache: 'no-store',
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        const list = Array.isArray(data.videos) ? (data.videos as CustomTutorialVideoItem[]) : [];
        setCustomVideos(list);
        setIsHqAdmin(Boolean(data.isHqAdmin));
        setSelectedVideoId((prev) =>
          prev && list.some((v) => v.videoId === prev) ? prev : list[0]?.videoId || ''
        );
      }
    } catch {
      // Keep UI usable offline for built-in interactive tutorials
    } finally {
      setLoadingVideos(false);
    }
  }, []);

  // Sync initial props when modal opens
  useEffect(() => {
    if (!open) {
      setIsPlaying(false);
      stopSpeech();
      return;
    }
    setLessonId(initialLessonId);
    setActiveTab(initialTab);
    setStepIdx(0);
    setStepElapsedMs(0);
    setFeedback(null);
    void fetchCustomVideos();
  }, [open, initialLessonId, initialTab, fetchCustomVideos, stopSpeech]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, stopSpeech]);

  // Trigger Chinese narration whenever step changes during active playback
  const lastSpokenKeyRef = useRef<string>('');
  useEffect(() => {
    if (!open || activeTab !== 'interactive' || !isPlaying) {
      stopSpeech();
      lastSpokenKeyRef.current = '';
      return;
    }
    const key = `${activeLesson.id}:${activeStep.id}:${speechRate}:${voiceEnabled}`;
    if (lastSpokenKeyRef.current !== key) {
      lastSpokenKeyRef.current = key;
      if (voiceEnabled) {
        speakText(activeStep.narration, speechRate);
      } else {
        stopSpeech();
      }
    }
  }, [
    open,
    activeTab,
    isPlaying,
    activeLesson.id,
    activeStep.id,
    activeStep.narration,
    speechRate,
    voiceEnabled,
    speakText,
    stopSpeech,
  ]);

  // Advance step timer smoothly while playing
  useEffect(() => {
    if (!open || activeTab !== 'interactive' || !isPlaying) return;
    const tickMs = 120;
    const timer = window.setInterval(() => {
      setStepElapsedMs((prev) => {
        const next = prev + tickMs;
        if (next >= stepDurationMs) {
          if (stepIdx < activeLesson.steps.length - 1) {
            setStepIdx((cur) => cur + 1);
            return 0;
          }
          setIsPlaying(false);
          return stepDurationMs;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [open, activeTab, isPlaying, stepDurationMs, stepIdx, activeLesson.steps.length]);

  // Clean up narration on unmount
  useEffect(() => () => stopSpeech(), [stopSpeech]);

  if (!open) return null;

  const handleSelectLesson = (nextId: TutorialLessonId) => {
    stopSpeech();
    setLessonId(nextId);
    setStepIdx(0);
    setStepElapsedMs(0);
    setIsPlaying(true);
  };

  const handleJumpStep = (idx: number) => {
    stopSpeech();
    setStepIdx(idx);
    setStepElapsedMs(0);
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
      return;
    }
    if (stepIdx === activeLesson.steps.length - 1 && stepElapsedMs >= stepDurationMs) {
      setStepIdx(0);
      setStepElapsedMs(0);
    }
    setIsPlaying(true);
  };

  const handleReplayLesson = () => {
    stopSpeech();
    setStepIdx(0);
    setStepElapsedMs(0);
    setIsPlaying(true);
  };

  const handlePublishVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/tutorials/videos', {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        }),
        body: JSON.stringify({
          title: formTitle,
          category: formCategory,
          url: formUrl,
          durationLabel: formDuration,
          summary: formSummary,
          pinned: formPinned,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setFeedback({
          kind: 'err',
          text: data?.error || '上稿失敗，請確認已登入總部帳號且連結格式正確',
        });
        return;
      }
      const nextList = Array.isArray(data.videos) ? data.videos : [];
      setCustomVideos(nextList);
      if (data.video?.videoId) setSelectedVideoId(data.video.videoId);
      setFormTitle('');
      setFormUrl('');
      setFormSummary('');
      setFeedback({
        kind: 'ok',
        text: `已發布「${data.video?.title}」，所有直播主與高管會員立即同步可見！`,
      });
    } catch {
      setFeedback({ kind: 'err', text: '網路連線異常，請稍後重試' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (item: CustomTutorialVideoItem) => {
    setBusyVideoId(item.videoId);
    setFeedback(null);
    try {
      const resp = await fetch(`/api/tutorials/videos/${encodeURIComponent(item.videoId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        }),
        body: JSON.stringify({ pinned: !item.pinned }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok && Array.isArray(data.videos)) {
        setCustomVideos(data.videos);
      } else {
        setFeedback({ kind: 'err', text: data?.error || '無法更新置頂狀態' });
      }
    } catch {
      setFeedback({ kind: 'err', text: '更新失敗，請稍後再試' });
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleDeleteVideo = async (item: CustomTutorialVideoItem) => {
    setBusyVideoId(item.videoId);
    setFeedback(null);
    try {
      const resp = await fetch(`/api/tutorials/videos/${encodeURIComponent(item.videoId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildAuthHeaders({
          'X-Requested-With': 'XMLHttpRequest',
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok && Array.isArray(data.videos)) {
        setCustomVideos(data.videos);
        setFeedback({ kind: 'ok', text: `已下架影片「${item.title}」` });
      } else {
        setFeedback({ kind: 'err', text: data?.error || '下架影片失敗' });
      }
    } catch {
      setFeedback({ kind: 'err', text: '下架失敗，請稍後再試' });
    } finally {
      setBusyVideoId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="直播與高管會議教學影片中心"
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-6xl bg-[#0F1219] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header: Clean 3-zone structure */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 bg-[#131722] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">
              直播與高管會議教學中心
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>5 堂免外連互動動畫＋中文語音導覽</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                總部自訂影片 {customVideos.length} 部
              </span>
            </div>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('interactive');
              }}
              className={`h-9 px-3 sm:px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'interactive'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>互動動畫＋語音</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                stopSpeech();
                setActiveTab('custom_videos');
              }}
              className={`h-9 px-3 sm:px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'custom_videos'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>總部教學影片</span>
              <span className="font-mono tabular-nums">({customVideos.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                stopSpeech();
                setActiveTab('hq_manage');
              }}
              className={`h-9 px-3 sm:px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'hq_manage'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>總部上稿管理</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="關閉教學中心"
            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* ================= TAB 1: Built-in Interactive Animated Lessons + Voice Guide ================= */}
          {activeTab === 'interactive' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 Columns: 16:9 Interactive Stage + Playback Control Deck */}
              <div className="lg:col-span-8 space-y-4">
                <InteractiveTutorialStage
                  step={activeStep}
                  stepIndex={stepIdx}
                  totalSteps={activeLesson.steps.length}
                  isPlaying={isPlaying}
                  stepProgressPct={stepProgressPct}
                  showCaptions={showCaptions}
                />

                {/* Playback & Voice Narration Controls */}
                <div className="rounded-xl bg-[#141925] border border-slate-800 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>暫停演練</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>播放互動教學＋語音</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleJumpStep(Math.max(0, stepIdx - 1))}
                        disabled={stepIdx === 0}
                        className="h-10 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>上一步</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleJumpStep(Math.min(activeLesson.steps.length - 1, stepIdx + 1))
                        }
                        disabled={stepIdx === activeLesson.steps.length - 1}
                        className="h-10 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>下一步</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleReplayLesson}
                        title="從頭重播本課"
                        className="h-10 w-10 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVoiceEnabled((v) => {
                            if (v) stopSpeech();
                            return !v;
                          });
                        }}
                        className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          voiceEnabled
                            ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        {voiceEnabled ? (
                          <Volume2 className="w-4 h-4" />
                        ) : (
                          <VolumeX className="w-4 h-4" />
                        )}
                        <span>{voiceEnabled ? '中文語音開' : '語音靜音'}</span>
                      </button>

                      <div className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 p-1">
                        {[0.85, 1.0, 1.25].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setSpeechRate(r)}
                            className={`h-8 px-2.5 rounded text-xs font-mono tabular-nums cursor-pointer whitespace-nowrap ${
                              speechRate === r
                                ? 'bg-slate-700 text-white font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {r}x
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowCaptions((c) => !c)}
                        className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          showCaptions
                            ? 'bg-slate-800 border-slate-600 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <Captions className="w-4 h-4" />
                        <span>字幕</span>
                      </button>
                    </div>
                  </div>

                  {/* Action Hint + Narration Script */}
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-300">
                        本步操作重點：{activeStep.actionHint}
                      </span>
                      <span className="text-slate-400 font-mono tabular-nums">
                        約 {activeStep.durationSec} 秒
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {activeStep.narration}
                    </p>
                  </div>

                  {/* Clickable Timeline Step Nodes */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {activeLesson.steps.map((st, idx) => {
                      const active = idx === stepIdx;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleJumpStep(idx)}
                          className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400/15 border-amber-400 text-white'
                              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                          }`}
                        >
                          <div className="text-[11px] font-mono tabular-nums text-amber-300">
                            {st.stepLabel}
                          </div>
                          <div className="text-xs font-semibold mt-0.5 line-clamp-2">
                            {st.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 4 Columns: 5-Lesson Interactive Curriculum Selector */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">內建互動實戰課程（5 堂）</h3>
                  <span className="text-xs text-slate-400">點選立即播放</span>
                </div>

                <div className="space-y-2.5">
                  {BUILTIN_TUTORIAL_LESSONS.map((lesson) => {
                    const selected = lesson.id === activeLesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => handleSelectLesson(lesson.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                          selected
                            ? 'bg-slate-800/90 border-amber-400 text-white'
                            : 'bg-[#141925] border-slate-800 text-slate-200 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className={selected ? 'text-amber-300 font-semibold' : ''}>
                            {lesson.numberLabel}
                          </span>
                          <span className="font-mono tabular-nums">
                            {lesson.totalDurationLabel}
                          </span>
                        </div>
                        <div className="text-sm font-bold leading-snug">{lesson.title}</div>
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                          {lesson.subtitle}
                        </p>
                        <div className="text-[11px] text-slate-500 pt-0.5">{lesson.audience}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: HQ Custom Published Videos (YouTube / MP4) ================= */}
          {activeTab === 'custom_videos' && (
            <div className="space-y-5">
              {/* Category Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      categoryFilter === 'all'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    全部影片（{customVideos.length}）
                  </button>
                  {TUTORIAL_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        categoryFilter === cat.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void fetchCustomVideos()}
                  disabled={loadingVideos}
                  className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingVideos ? 'animate-spin' : ''}`} />
                  <span>同步最新片單</span>
                </button>
              </div>

              {filteredCustomVideos.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#141925] p-8 sm:p-10 text-center space-y-3">
                  <Film className="w-9 h-9 text-slate-500 mx-auto" />
                  <h3 className="text-base font-bold text-white">
                    目前此分類尚未上架總部自錄教學影片
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
                    您可以先觀看「互動動畫＋語音」5 堂免外連完整實戰課程；總部人員也可點選上方「總部上稿管理」隨時貼上 YouTube 或 MP4 連結，立即同步給所有直播主觀看。
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('interactive')}
                      className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      觀看內建互動動畫教學
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('hq_manage')}
                      className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      前往總部上稿管理
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left 8 Cols: 16:9 Theater */}
                  <div className="lg:col-span-8 space-y-3">
                    {selectedCustomVideo && isSafeClientVideoUrl(selectedCustomVideo) ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-slate-800">
                        {selectedCustomVideo.sourceType === 'youtube' ? (
                          <iframe
                            key={selectedCustomVideo.videoId}
                            src={selectedCustomVideo.embedUrl}
                            title={selectedCustomVideo.title}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            referrerPolicy="strict-origin-when-cross-origin"
                          />
                        ) : (
                          <video
                            key={selectedCustomVideo.videoId}
                            src={selectedCustomVideo.embedUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-contain bg-black"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="aspect-video w-full rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-400">
                        影片連結格式驗證未通過
                      </div>
                    )}

                    {selectedCustomVideo && (
                      <div className="rounded-xl bg-[#141925] border border-slate-800 p-4 space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-amber-300 font-semibold">
                            {getCategoryLabel(selectedCustomVideo.category)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {selectedCustomVideo.sourceType === 'youtube' ? 'YouTube' : 'MP4 直連'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {selectedCustomVideo.durationLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>發布者：{selectedCustomVideo.publishedBy}</span>
                        </div>
                        <h3 className="text-base font-bold text-white">
                          {selectedCustomVideo.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                          {selectedCustomVideo.summary}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right 4 Cols: Playlist */}
                  <div className="lg:col-span-4 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-400">
                      總部官方教學片單（共 {filteredCustomVideos.length} 部）
                    </div>
                    {filteredCustomVideos.map((vid) => {
                      const active = selectedCustomVideo?.videoId === vid.videoId;
                      return (
                        <button
                          key={vid.videoId}
                          type="button"
                          onClick={() => setSelectedVideoId(vid.videoId)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                            active
                              ? 'bg-slate-800/90 border-amber-400 text-white'
                              : 'bg-[#141925] border-slate-800 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>
                              {vid.pinned ? '置頂 · ' : ''}
                              {getCategoryLabel(vid.category)}
                            </span>
                            <span className="font-mono tabular-nums">{vid.durationLabel}</span>
                          </div>
                          <div className="text-sm font-bold leading-snug">{vid.title}</div>
                          <p className="text-xs text-slate-400 line-clamp-2">{vid.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: HQ Custom Video Publisher & Manager ================= */}
          {activeTab === 'hq_manage' && (
            <div className="space-y-6">
              {!isHqAdmin ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 sm:p-6 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
                    <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
                    <span>需登入總部管理員帳號（HQ_STAFF）才可上架或移除教學影片</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    所有一般直播主與高管會員皆可免費觀看「互動動畫＋語音」與總部已發布的影片；若您是總部教育培訓人員，請先於 ERP 主系統登入總部帳號，再點選下方重新驗證即可立即上稿。
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchCustomVideos()}
                    className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>我已登入總部帳號，重新驗證權限</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left 5 Cols: Publish New Video Form */}
                  <form
                    onSubmit={handlePublishVideo}
                    className="lg:col-span-5 rounded-xl bg-[#141925] border border-slate-800 p-5 space-y-4"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-white">新增總部自訂教學影片</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        貼上 YouTube（公開／不公開皆可）或 HTTPS MP4 直連網址，發布後全站直播主與高管立即同步可見。
                      </p>
                    </div>

                    {feedback && (
                      <div
                        className={`rounded-lg px-3.5 py-2.5 text-xs font-semibold border ${
                          feedback.kind === 'ok'
                            ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                            : 'bg-rose-950/50 border-rose-500/50 text-rose-200'
                        }`}
                      >
                        {feedback.text}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        影片標題（必填）
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder="例：三分鐘學會光匣 1080p 實拍帶貨技巧"
                        className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          課程分類
                        </label>
                        <select
                          value={formCategory}
                          onChange={(e) => setFormCategory(e.target.value as TutorialCategoryKey)}
                          className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white"
                        >
                          {TUTORIAL_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          片長標示
                        </label>
                        <input
                          type="text"
                          maxLength={24}
                          value={formDuration}
                          onChange={(e) => setFormDuration(e.target.value)}
                          placeholder="03:30"
                          className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-mono text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        YouTube 或 HTTPS MP4 影片連結（必填）
                      </label>
                      <input
                        type="url"
                        required
                        value={formUrl}
                        onChange={(e) => setFormUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... 或 https://.../demo.mp4"
                        className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs font-mono text-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        重點說明摘要
                      </label>
                      <textarea
                        rows={3}
                        maxLength={240}
                        value={formSummary}
                        onChange={(e) => setFormSummary(e.target.value)}
                        placeholder="簡述這支教學影片涵蓋的操作步驟與注意事項..."
                        className="w-full p-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white resize-none"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPinned}
                        onChange={(e) => setFormPinned(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>設為推薦置頂影片（優先顯示於片單最上方）</span>
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-11 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{submitting ? '正在驗證並發布...' : '立即發布同步給全體直播主'}</span>
                    </button>
                  </form>

                  {/* Right 7 Cols: Published Videos Management List */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">
                        已發布影片清單（{customVideos.length} 部）
                      </h3>
                      <span className="text-xs text-slate-400">可即時置頂或下架</span>
                    </div>

                    {customVideos.length === 0 ? (
                      <div className="rounded-xl border border-slate-800 bg-[#141925] p-8 text-center text-xs text-slate-400">
                        尚未上架任何自訂影片，請從左側表單貼上 YouTube 或 MP4 連結立即發布。
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {customVideos.map((vid) => (
                          <div
                            key={vid.videoId}
                            className="rounded-xl bg-[#141925] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                {vid.pinned && (
                                  <span className="text-amber-300 font-semibold">已置頂</span>
                                )}
                                <span>{getCategoryLabel(vid.category)}</span>
                                <span aria-hidden="true">·</span>
                                <span>{vid.sourceType === 'youtube' ? 'YouTube' : 'MP4'}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{vid.durationLabel}</span>
                              </div>
                              <div className="text-sm font-bold text-white truncate">
                                {vid.title}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                {vid.sourceUrl}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedVideoId(vid.videoId);
                                  setActiveTab('custom_videos');
                                }}
                                className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-white cursor-pointer whitespace-nowrap"
                              >
                                預覽
                              </button>
                              <button
                                type="button"
                                disabled={busyVideoId === vid.videoId}
                                onClick={() => void handleTogglePin(vid)}
                                className={`h-9 px-3 rounded-lg border text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                  vid.pinned
                                    ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
                                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                                <span>{vid.pinned ? '取消置頂' : '置頂'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyVideoId === vid.videoId}
                                onClick={() => void handleDeleteVideo(vid)}
                                className="h-9 px-3 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/40 text-rose-200 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>下架</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
