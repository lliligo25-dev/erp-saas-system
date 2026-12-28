/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, Copy, Loader2, Sparkles, Wand2, ChevronDown, ChevronUp } from 'lucide-react';

export type StageSpeechRole =
  | 'ceremony_mc'
  | 'conference_topic_mc'
  | 'gala_topic_mc'
  | 'meeting_chair'
  | 'program_host'
  | 'chair_vip_intro'
  | 'ai_custom';

export interface AiHostSpeechPanelProps {
  eventTitle: string;
  defaultRole?: StageSpeechRole;
  defaultTopic?: string;
  defaultVipInfo?: string;
  ceremonyType?: string;
  defaultTone?: string;
  onApplyToPrompter: (scriptText: string, cueTip?: string) => void;
}

const ROLE_OPTIONS: Array<{ id: StageSpeechRole; label: string; placeholder: string }> = [
  {
    id: 'ceremony_mc',
    label: '婚喪喜慶專業司儀講稿',
    placeholder: '例如：新人進場交手儀式、追思告別式家奠引禮、長輩八十大壽祝壽開場...',
  },
  {
    id: 'conference_topic_mc',
    label: '大會主持人專題講稿',
    placeholder: '例如：2026 AI 數位轉型高峰論壇專題開場與引言串場...',
  },
  {
    id: 'gala_topic_mc',
    label: '晚會主持人專題講稿',
    placeholder: '例如：璀璨星光年度尾牙開場帶動、特獎摸彩高潮與溫馨感性收尾...',
  },
  {
    id: 'meeting_chair',
    label: '會議主席致詞講稿',
    placeholder: '例如：會員大會／董事會／年度表揚大會主席開幕致詞與年度願景報告...',
  },
  {
    id: 'program_host',
    label: '節目主持人串場講稿',
    placeholder: '例如：鼓陣開場介紹、樂團演出銜接、現場互動有獎徵答與壓軸節目預告...',
  },
  {
    id: 'chair_vip_intro',
    label: '主席介紹貴賓講稿',
    placeholder: '例如：隆重介紹特邀主講貴賓之經歷、產業貢獻並誠摯邀請上台致詞...',
  },
  {
    id: 'ai_custom',
    label: 'AI 自由客製專屬講稿',
    placeholder: '輸入任何講稿主題、場合背景與希望傳達的核心訊息...',
  },
];

const TONE_OPTIONS = [
  '隆重典雅、自然大器',
  '熱情活潑、帶動全場氣氛',
  '溫馨感人、真摯親切',
  '莊嚴肅穆、溫和撫慰（追思告別專用）',
  '精簡有力、商務專業',
];

export const AiHostSpeechPanel: React.FC<AiHostSpeechPanelProps> = ({
  eventTitle,
  defaultRole = 'conference_topic_mc',
  defaultTopic = '',
  defaultVipInfo = '',
  ceremonyType = '',
  defaultTone,
  onApplyToPrompter,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [role, setRole] = useState<StageSpeechRole>(defaultRole);
  const [topic, setTopic] = useState(defaultTopic);
  const [vipInfo, setVipInfo] = useState(defaultVipInfo);
  const [tone, setTone] = useState(
    defaultTone || (ceremonyType.includes('追思') ? TONE_OPTIONS[3] : TONE_OPTIONS[0])
  );
  const [durationMin, setDurationMin] = useState<number>(2);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedScript, setGeneratedScript] = useState('');
  const [generatedTip, setGeneratedTip] = useState('');
  const [generatedLabel, setGeneratedLabel] = useState('');
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const activeRoleMeta = ROLE_OPTIONS.find((r) => r.id === role) || ROLE_OPTIONS[0];

  const handleGenerate = async () => {
    const cleanTopic = topic.trim() || defaultTopic.trim();
    const cleanVip = vipInfo.trim() || defaultVipInfo.trim();
    if (!cleanTopic && !cleanVip) {
      setErrorMsg('請輸入專題／環節主題，或填入貴賓姓名與頭銜。');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setApplied(false);

    try {
      const res = await fetch('/api/ai-research/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          eventTitle: eventTitle.trim() || '專業盛會典禮',
          topicOrSegment: cleanTopic,
          vipInfo: cleanVip || undefined,
          tone,
          durationMin,
          ceremonyType: ceremonyType || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.speech) {
        throw new Error(data?.error || 'AI 講稿生成失敗，請稍後重試。');
      }
      setGeneratedScript(data.speech.scriptText || '');
      setGeneratedTip(data.speech.cueTip || '');
      setGeneratedLabel(data.speech.roleLabel || activeRoleMeta.label);
    } catch (err: any) {
      const raw = typeof err?.message === 'string' ? err.message.trim() : '';
      const upper = raw.toUpperCase();
      if (
        upper.includes('RESOURCE_EXHAUSTED') ||
        upper.includes('429') ||
        upper.includes('EXCEEDED YOUR CURRENT QUOTA')
      ) {
        setErrorMsg(
          '目前 AI 服務的使用額度已達上限（代碼 429）。請稍候約 1 分鐘後再重新嘗試，或至 AI Studio 的「Settings > Secrets」切換為已啟用計費的 API 金鑰。'
        );
      } else if (raw.startsWith('{') && raw.endsWith('}')) {
        setErrorMsg('AI 講稿服務目前暫時忙碌或額度受限，請稍候再重試。');
      } else {
        setErrorMsg(raw || 'AI 講稿生成發生錯誤，請稍後再試。');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedScript) return;
    try {
      await navigator.clipboard.writeText(generatedScript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard fallback
    }
  };

  const handleApply = () => {
    if (!generatedScript) return;
    onApplyToPrompter(generatedScript, generatedTip);
    setApplied(true);
    window.setTimeout(() => setApplied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-sky-500/40 bg-[#0C1526] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-sky-950/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-sky-100 truncate">
            AI 專屬講稿產生器（主席講稿 · 貴賓介紹 · 節目／大會／晚會專題講稿）
          </span>
        </div>
        <span className="text-xs font-semibold text-sky-300 flex items-center gap-1 shrink-0">
          <span>{expanded ? '收合' : '展開生成'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-800 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">講稿角色與類型</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StageSpeechRole)}
                className="w-full h-9 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">講稿語氣風格</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">預估唸讀時長</span>
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value) || 2)}
                className="w-full h-9 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
              >
                <option value={1}>約 1 分鐘（簡短有力）</option>
                <option value={2}>約 2 分鐘（標準講稿）</option>
                <option value={3}>約 3 分鐘（完整致詞）</option>
                <option value={5}>約 5 分鐘（專題演說）</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">
                專題主題／流程環節重點
              </span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={defaultTopic || activeRoleMeta.placeholder}
                className="w-full h-9 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-medium"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400">
                貴賓姓名、頭銜與貢獻亮點（介紹貴賓或主席致詞選填）
              </span>
              <input
                type="text"
                value={vipInfo}
                onChange={(e) => setVipInfo(e.target.value)}
                placeholder={defaultVipInfo || '例如：林大明 理事長｜深耕產學合作 20 年...'}
                className="w-full h-9 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 border border-slate-300 text-xs font-medium"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              自動依活動名稱「{eventTitle || '本場典禮'}」產出含【停頓】【掌聲】之提詞講稿
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>AI 撰寫講稿中...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>AI 一鍵產生講稿</span>
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
              {errorMsg}
            </div>
          )}

          {generatedScript && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-300">
                  已產生：{generatedLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? '已複製' : '複製講稿'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApply}
                    className="h-8 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {applied ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{applied ? '已套用至提詞機' : '一鍵套用至提詞機'}</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                value={generatedScript}
                onChange={(e) => setGeneratedScript(e.target.value)}
                className="w-full rounded-lg bg-white text-black border border-slate-300 p-3 text-sm font-medium leading-relaxed"
              />
              {generatedTip && (
                <div className="text-[11px] text-amber-200/90">
                  舞台節奏建議：{generatedTip}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
