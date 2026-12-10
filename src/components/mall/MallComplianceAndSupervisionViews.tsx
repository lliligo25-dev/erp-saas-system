/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Eye,
  FileSignature,
  Gavel,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { buildAuthHeaders } from '../../services/confidentialApiClient';
import type {
  LightBoxRenewalRequestItem,
  LightBoxSubscriptionSnapshot,
} from '../lightbox/LightBoxSubscriptionCard';

export type MallComplianceStatus =
  | 'pending_contract'
  | 'pending_training'
  | 'pending_hq'
  | 'approved'
  | 'suspended';

export interface PublicMallBoothCompliance {
  status: MallComplianceStatus;
  contractSigned: boolean;
  contractNumber: string;
  contractSignerName: string;
  contractSignedAt?: string;
  trainingCompleted: boolean;
  trainingScore: number;
  trainingPassedAt?: string;
  hqApprovedAt?: string;
  hqApprovedBy?: string;
  suspensionReason?: string;
  warningCount: number;
  lastWarningAt?: string;
}

export interface MallSupervisionLogItem {
  logId: string;
  boothId: string;
  boothName: string;
  action:
    | 'contract_signed'
    | 'training_passed'
    | 'hq_approved'
    | 'hq_suspended'
    | 'hq_restored'
    | 'hq_warning'
    | 'hq_force_end';
  actorName: string;
  detail: string;
  createdAt: string;
}

export interface GovernanceBoothItem {
  boothId: string;
  roomId: string;
  floorId: string;
  name: string;
  hostName: string;
  ownerCode: string;
  isLive: boolean;
  liveParticipantCount: number;
  liveTitle?: string;
  compliance: PublicMallBoothCompliance;
}

interface MallTrainingQuestion {
  id: string;
  question: string;
  options: string[];
}

export function getComplianceBadgeMeta(status: MallComplianceStatus): {
  label: string;
  cls: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: '總部核准・受督導營業',
        cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45',
      };
    case 'pending_hq':
      return {
        label: '待總部終審核准',
        cls: 'bg-sky-500/20 text-sky-300 border-sky-500/45',
      };
    case 'pending_training':
      return {
        label: '待完成教育培訓測驗',
        cls: 'bg-amber-500/20 text-amber-300 border-amber-500/45',
      };
    case 'suspended':
      return {
        label: '總部暫停開播（停權）',
        cls: 'bg-rose-600/25 text-rose-300 border-rose-500/55',
      };
    default:
      return {
        label: '待簽署進駐合約',
        cls: 'bg-amber-600/20 text-amber-200 border-amber-500/45',
      };
  }
}

const TRAINING_MODULES = [
  '品牌話術規範（不得誇大醫療療效或保證獲利）',
  '商品真實揭露（現場實拍批號、規格與成分）',
  '長輩友善服務（放慢語速、清楚告知退換貨權益）',
  '公司總部督導守則（走系統下單、配合黃牌與稽核）',
];

interface BoothComplianceModalProps {
  booth: {
    boothId: string;
    name: string;
    hostName: string;
    compliance: PublicMallBoothCompliance;
  };
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
  onOpenTutorialAcademy?: () => void;
}

export const BoothComplianceModal: React.FC<BoothComplianceModalProps> = ({
  booth,
  onClose,
  onUpdated,
  onOpenTutorialAcademy,
}) => {
  const [compliance, setCompliance] = useState<PublicMallBoothCompliance>(booth.compliance);
  const [signerName, setSignerName] = useState(booth.compliance.contractSignerName || booth.hostName);
  const [businessRef, setBusinessRef] = useState('');
  const [agreedClauses, setAgreedClauses] = useState(false);
  const [signing, setSigning] = useState(false);

  const [questions, setQuestions] = useState<MallTrainingQuestion[]>([]);
  const [checkedModules, setCheckedModules] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examResult, setExamResult] = useState<{
    passed: boolean;
    score: number;
    correctCount: number;
    totalQuestions: number;
  } | null>(null);

  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setCompliance(booth.compliance);
  }, [booth.compliance]);

  useEffect(() => {
    let alive = true;
    fetch('/api/mall/training/questions')
      .then((r) => r.json())
      .then((data: { ok?: boolean; questions?: MallTrainingQuestion[] }) => {
        if (alive && data.ok && Array.isArray(data.questions)) {
          setQuestions(data.questions);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleSignContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigning(true);
    setMessage(null);
    try {
      const resp = await fetch(`/api/mall/booths/${encodeURIComponent(booth.boothId)}/contract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signerName, businessRef, agreedClauses }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        compliance?: PublicMallBoothCompliance;
      };
      if (!resp.ok || !data.ok || !data.compliance) {
        setMessage({ kind: 'err', text: data.error || '簽署合約失敗' });
        return;
      }
      setCompliance(data.compliance);
      setMessage({
        kind: 'ok',
        text: `合約簽署完成（編號 ${data.compliance.contractNumber}）！請繼續完成第 2 關教育培訓測驗。`,
      });
      await onUpdated();
    } catch {
      setMessage({ kind: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setSigning(false);
    }
  };

  const handleSubmitExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const allModulesChecked = TRAINING_MODULES.every((m) => checkedModules[m]);
    if (!allModulesChecked) {
      setMessage({ kind: 'err', text: '請先勾選確認已完整研讀全部 4 項教育培訓守則' });
      return;
    }
    const answerArray = questions.map((_, idx) => (answers[idx] !== undefined ? answers[idx] : -1));
    if (answerArray.some((a) => a < 0)) {
      setMessage({ kind: 'err', text: `請完整作答全部 ${questions.length} 題測驗題` });
      return;
    }

    setSubmittingExam(true);
    setMessage(null);
    try {
      const resp = await fetch(
        `/api/mall/booths/${encodeURIComponent(booth.boothId)}/training-exam`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: answerArray,
            completedModules: TRAINING_MODULES,
            candidateName: signerName || booth.hostName,
          }),
        }
      );
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        passed?: boolean;
        score?: number;
        correctCount?: number;
        totalQuestions?: number;
        compliance?: PublicMallBoothCompliance;
      };
      if (!resp.ok || !data.ok || !data.compliance) {
        setMessage({ kind: 'err', text: data.error || '送出測驗失敗' });
        return;
      }
      setCompliance(data.compliance);
      setExamResult({
        passed: Boolean(data.passed),
        score: data.score || 0,
        correctCount: data.correctCount || 0,
        totalQuestions: data.totalQuestions || questions.length,
      });
      if (data.passed) {
        setMessage({
          kind: 'ok',
          text: `恭喜通過教育培訓認證（${data.score} 分）！已自動送入第 3 關總部審核核准佇列。`,
        });
      } else {
        setMessage({
          kind: 'err',
          text: `本次測驗得分 ${data.score} 分（須達 80 分以上合格），請重新檢視答案後再試一次。`,
        });
      }
      await onUpdated();
    } catch {
      setMessage({ kind: 'err', text: '網路連線異常，請稍後再試' });
    } finally {
      setSubmittingExam(false);
    }
  };

  const badge = getComplianceBadgeMeta(compliance.status);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl max-h-[90dvh] rounded-2xl bg-[#15181F] border border-[#E5A93B]/60 shadow-2xl flex flex-col overflow-hidden text-[#F3F4F6]">
        <header className="px-4 py-3.5 bg-[#0B0C0E] border-b border-[#262B36] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#E5A93B] shrink-0" />
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                專櫃開播三關合規認證｜{booth.name}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="text-[11px] font-mono text-[#9CA3AF]">專櫃 {booth.boothId}</span>
              <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                {badge.label}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#1E232D] hover:bg-[#2A3140] text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 3-Gate Visual Stepper */}
          <div className="grid grid-cols-3 gap-2">
            {[
              {
                num: '第 1 關',
                title: '電子合約簽署',
                done: compliance.contractSigned,
                icon: FileSignature,
              },
              {
                num: '第 2 關',
                title: '教育培訓測驗',
                done: compliance.trainingCompleted,
                icon: BookOpenCheck,
              },
              {
                num: '第 3 關',
                title: '總部核准督導',
                done: compliance.status === 'approved',
                icon: Award,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className={`p-2.5 rounded-xl border text-center space-y-1 ${
                    step.done
                      ? 'bg-emerald-950/35 border-emerald-500/55 text-emerald-200'
                      : 'bg-[#0B0C0E] border-[#262B36] text-[#9CA3AF]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-[10px] font-bold">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{step.num}</span>
                  </div>
                  <div className="text-xs font-extrabold text-white">{step.title}</div>
                  <div className="text-[10px] font-bold">
                    {step.done ? '✓ 已完成' : '尚未完成'}
                  </div>
                </div>
              );
            })}
          </div>

          {message && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                message.kind === 'ok'
                  ? 'bg-emerald-950/60 border border-emerald-500/60 text-emerald-200'
                  : 'bg-rose-950/60 border border-rose-500/60 text-rose-200'
              }`}
            >
              {message.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {compliance.status === 'suspended' && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/70 p-3.5 space-y-1">
              <div className="text-xs font-extrabold text-rose-200 flex items-center gap-1.5">
                <Ban className="w-4 h-4 text-rose-400" />
                <span>此專櫃目前已被總部督導處暫停開播權限</span>
              </div>
              <p className="text-xs text-rose-100/90">
                停權原因：{compliance.suspensionReason || '違反直播規範'}。請聯繫總部督導處複查解除。
              </p>
            </div>
          )}

          {/* Gate 1: Contract Signing */}
          <section className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                <FileSignature className="w-4 h-4 text-[#E5A93B]" />
                <span>第 1 關｜《雲端星光百貨進駐暨直播規範合約 V2026.1》</span>
              </h3>
              {compliance.contractSigned && (
                <span className="text-[10px] font-mono text-emerald-300 font-bold">
                  {compliance.contractNumber}
                </span>
              )}
            </div>

            {compliance.contractSigned ? (
              <div className="text-xs text-emerald-200 bg-emerald-950/30 border border-emerald-500/35 rounded-lg px-3 py-2">
                已完成電子簽約（簽署人：{compliance.contractSignerName} · 合約號{' '}
                <span className="font-mono">{compliance.contractNumber}</span>）。
              </div>
            ) : (
              <form onSubmit={handleSignContract} className="space-y-3">
                <div className="max-h-32 overflow-y-auto rounded-lg bg-[#15181F] border border-[#262B36] p-3 text-[11px] text-[#D1D5DB] leading-relaxed space-y-1.5">
                  <p className="font-bold text-[#E5A93B]">立約條款摘要（受公司總部監督）：</p>
                  <p>1. 專櫃主理人於雲端星光百貨直播介紹商品，須保證來源合法、標示真實，嚴禁誇大醫療療效或虛假承諾。</p>
                  <p>2. 直播間所產生之 +1 喊單與預約訂單均須依公司系統紀錄與分潤規則結算，不得私下引導跳單。</p>
                  <p>3. 專櫃須接受公司總部督導即時巡房監看；若經發送黃牌警告仍未改善或涉重大違規，總部有權立即強制下播並暫停專櫃開播資格。</p>
                  <p>4. 本合約僅適用「雲端星光百貨」聯營專櫃；會員於「光匣攝影棚」之自主月租直播另依會員條款獨立運作。</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#9CA3AF]">簽署人真實姓名 *</span>
                    <input
                      type="text"
                      required
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="請填寫專櫃負責人或櫃長姓名"
                      className="w-full h-10 px-3 rounded-lg bg-[#15181F] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#9CA3AF]">聯絡手機／統一編號</span>
                    <input
                      type="text"
                      value={businessRef}
                      onChange={(e) => setBusinessRef(e.target.value)}
                      placeholder="例如：0912345678 或統編"
                      className="w-full h-10 px-3 rounded-lg bg-[#15181F] border border-[#262B36] text-xs font-mono text-white focus:border-[#E5A93B] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex items-start gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedClauses}
                    onChange={(e) => setAgreedClauses(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#E5A93B] shrink-0"
                  />
                  <span>
                    我已詳閱並同意遵守《雲端星光百貨進駐暨直播規範合約 V2026.1》及公司總部督導與停權機制。
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={signing || !agreedClauses}
                  className="min-h-[40px] px-4 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-45 text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSignature className="w-4 h-4" />
                  <span>{signing ? '正在簽署存證...' : '確認電子簽署合約'}</span>
                </button>
              </form>
            )}
          </section>

          {/* Gate 2: Education & Training Exam */}
          <section className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                <BookOpenCheck className="w-4 h-4 text-sky-400" />
                <span>第 2 關｜百貨直播主教育培訓與合規測驗（須達 80 分）</span>
              </h3>
              {compliance.trainingCompleted && (
                <span className="text-[10px] font-mono text-emerald-300 font-bold">
                  已合格（{compliance.trainingScore} 分）
                </span>
              )}
            </div>

            {onOpenTutorialAcademy && (
              <div className="rounded-lg bg-[#15181F] border border-sky-500/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">
                  測驗前建議先觀看<strong className="text-white">內建互動動畫＋語音導覽</strong>與總部自錄教學影片
                </div>
                <button
                  type="button"
                  onClick={onOpenTutorialAcademy}
                  className="h-8 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>開啟直播教學影片</span>
                </button>
              </div>
            )}

            {!compliance.contractSigned ? (
              <p className="text-xs text-[#9CA3AF]">請先完成第 1 關電子合約簽署後，即可解鎖教育培訓測驗。</p>
            ) : compliance.trainingCompleted ? (
              <div className="text-xs text-emerald-200 bg-emerald-950/30 border border-emerald-500/35 rounded-lg px-3 py-2">
                已完成教育培訓並通過認證（成績 {compliance.trainingScore} 分）。
              </div>
            ) : (
              <form onSubmit={handleSubmitExam} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#E5A93B]">
                    一、培訓核心課程確認（請逐項勾選確認已研讀）：
                  </div>
                  {TRAINING_MODULES.map((mod) => (
                    <label
                      key={mod}
                      className="flex items-start gap-2 p-2 rounded-lg bg-[#15181F] border border-[#262B36] text-[11px] text-[#E5E7EB] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(checkedModules[mod])}
                        onChange={(e) =>
                          setCheckedModules((prev) => ({ ...prev, [mod]: e.target.checked }))
                        }
                        className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                      />
                      <span>{mod}</span>
                    </label>
                  ))}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div className="text-[11px] font-bold text-sky-300">
                    二、線上結訓認證測驗（共 {questions.length} 題，答對 4 題即合格）：
                  </div>
                  {questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="p-3 rounded-lg bg-[#15181F] border border-[#262B36] space-y-2"
                    >
                      <div className="text-xs font-bold text-white">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => (
                          <label
                            key={opt}
                            className={`flex items-start gap-2 p-2 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                              answers[idx] === optIdx
                                ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                                : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`exam-q-${idx}`}
                              checked={answers[idx] === optIdx}
                              onChange={() => setAnswers((prev) => ({ ...prev, [idx]: optIdx }))}
                              className="mt-0.5 accent-[#E5A93B] shrink-0"
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {examResult && !examResult.passed && (
                  <div className="text-xs text-rose-200 bg-rose-950/50 border border-rose-500/50 rounded-lg px-3 py-2">
                    本次成績：{examResult.score} 分（答對 {examResult.correctCount}/{examResult.totalQuestions} 題），未達 80 分合格標準，請修正選項後重新送出。
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingExam}
                  className="min-h-[40px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{submittingExam ? '正在評分認證...' : '送出教育培訓測驗'}</span>
                </button>
              </form>
            )}
          </section>

          {/* Gate 3: HQ Final Approval Status */}
          <section className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3.5 space-y-1.5">
            <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-400" />
              <span>第 3 關｜公司總部核准上架與開播授權</span>
            </h3>
            {compliance.status === 'approved' ? (
              <p className="text-xs text-emerald-300">
                已由「{compliance.hqApprovedBy || '星光百貨總部'}」核准營業，您可立即於專櫃啟動直播與 YouTube 串流！
              </p>
            ) : compliance.status === 'pending_hq' ? (
              <p className="text-xs text-sky-300">
                您已完成簽約與教育培訓！請通知總部人員至「合約培訓與督導台」點選「核准上架開播」，核准後立即解鎖開播按鈕。
              </p>
            ) : (
              <p className="text-xs text-[#9CA3AF]">
                完成上述第 1 關簽約與第 2 關培訓測驗後，總部將進行終審並正式核發專櫃開播授權。
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

interface MallHqSupervisionPanelProps {
  onSilentWatchBooth: (booth: GovernanceBoothItem) => void;
  onBoothsChanged: () => Promise<void> | void;
  onOpenTutorialManager?: () => void;
}

export const MallHqSupervisionPanel: React.FC<MallHqSupervisionPanelProps> = ({
  onSilentWatchBooth,
  onBoothsChanged,
  onOpenTutorialManager,
}) => {
  const [loading, setLoading] = useState(true);
  const [authBlocked, setAuthBlocked] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const [booths, setBooths] = useState<GovernanceBoothItem[]>([]);
  const [logs, setLogs] = useState<MallSupervisionLogItem[]>([]);
  const [govTotals, setGovTotals] = useState({
    totalBooths: 0,
    approvedCount: 0,
    pendingCount: 0,
    suspendedCount: 0,
    liveNowCount: 0,
    totalWarnings: 0,
  });

  const [subscriptions, setSubscriptions] = useState<LightBoxSubscriptionSnapshot[]>([]);
  const [renewalRequests, setRenewalRequests] = useState<LightBoxRenewalRequestItem[]>([]);
  const [subTotals, setSubTotals] = useState({
    totalAccounts: 0,
    activeTrialCount: 0,
    activeStandard200Count: 0,
    activePro500Count: 0,
    pendingRenewalCount: 0,
    estimatedMonthlyMrrNtd: 0,
    totalMonthSfuUsedGb: 0,
  });

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [warningBoothId, setWarningBoothId] = useState<string | null>(null);
  const [warningInput, setWarningInput] = useState(
    '請遵守雲端星光百貨直播規範：切勿誇大醫療療效或引導私下轉帳。'
  );

  const loadGovernance = useCallback(async () => {
    setLoading(true);
    setErrorText(null);
    try {
      const resp = await fetch('/api/mall/governance/summary', {
        headers: buildAuthHeaders(),
        cache: 'no-store',
      });
      if (resp.status === 401 || resp.status === 403) {
        setAuthBlocked(true);
        setLoading(false);
        return;
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        governance?: {
          booths: GovernanceBoothItem[];
          logs: MallSupervisionLogItem[];
          totals: typeof govTotals;
        };
        subscriptions?: {
          subscriptions: LightBoxSubscriptionSnapshot[];
          renewalRequests: LightBoxRenewalRequestItem[];
          totals: typeof subTotals;
        };
      };
      if (!resp.ok || !data.ok || !data.governance) {
        setErrorText(data.error || '無法載入總部督導與訂閱審核資料');
        return;
      }
      setAuthBlocked(false);
      setBooths(data.governance.booths);
      setLogs(data.governance.logs);
      setGovTotals(data.governance.totals);
      if (data.subscriptions) {
        setSubscriptions(data.subscriptions.subscriptions);
        setRenewalRequests(data.subscriptions.renewalRequests);
        setSubTotals(data.subscriptions.totals);
      }
    } catch {
      setErrorText('連線失敗，請稍後重試');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGovernance();
  }, [loadGovernance]);

  const runBoothReview = async (
    boothId: string,
    action: 'approve' | 'suspend' | 'certify_training' | 'restore',
    note?: string
  ) => {
    setBusyKey(`${boothId}-${action}`);
    setNoticeText(null);
    setErrorText(null);
    try {
      const resp = await fetch(`/api/mall/booths/${encodeURIComponent(boothId)}/governance/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...buildAuthHeaders(),
        },
        body: JSON.stringify({ action, note }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setErrorText(data.error || '總部審核失敗');
        return;
      }
      setNoticeText(`已完成專櫃 ${boothId} 的總部審核操作。`);
      await loadGovernance();
      await onBoothsChanged();
    } catch {
      setErrorText('總部操作連線異常');
    } finally {
      setBusyKey(null);
    }
  };

  const runSendWarning = async (boothId: string) => {
    setBusyKey(`${boothId}-warn`);
    setNoticeText(null);
    setErrorText(null);
    try {
      const resp = await fetch(`/api/mall/booths/${encodeURIComponent(boothId)}/supervise/warn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...buildAuthHeaders(),
        },
        body: JSON.stringify({ message: warningInput }),
      });
      const data = (await resp.json()) as { ok?: boolean; deliveredLive?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setErrorText(data.error || '發送黃牌警告失敗');
        return;
      }
      setWarningBoothId(null);
      setNoticeText(
        data.deliveredLive
          ? `已即時推播「總部黃牌合規警告」至專櫃 ${boothId} 主播畫面，並寫入稽核日誌！`
          : `已將黃牌合規警告寫入專櫃 ${boothId} 稽核日誌。`
      );
      await loadGovernance();
      await onBoothsChanged();
    } catch {
      setErrorText('發送警告失敗');
    } finally {
      setBusyKey(null);
    }
  };

  const runForceEnd = async (boothId: string, suspendBooth: boolean) => {
    setBusyKey(`${boothId}-force`);
    setNoticeText(null);
    setErrorText(null);
    try {
      const resp = await fetch(
        `/api/mall/booths/${encodeURIComponent(boothId)}/supervise/force-end`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...buildAuthHeaders(),
          },
          body: JSON.stringify({
            reason: '違反雲端星光百貨直播規範，總部督導處立即中斷本場直播',
            suspendBooth,
          }),
        }
      );
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setErrorText(data.error || '強制下播失敗');
        return;
      }
      setNoticeText(
        suspendBooth
          ? `已強制中斷專櫃 ${boothId} 直播並暫停其開播資格！`
          : `已強制結束專櫃 ${boothId} 目前直播場次！`
      );
      await loadGovernance();
      await onBoothsChanged();
    } catch {
      setErrorText('強制下播連線失敗');
    } finally {
      setBusyKey(null);
    }
  };

  const runReviewRenewal = async (requestId: string, action: 'approve' | 'reject') => {
    setBusyKey(requestId);
    setNoticeText(null);
    setErrorText(null);
    try {
      const resp = await fetch('/api/live/subscription/admin/review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...buildAuthHeaders(),
        },
        body: JSON.stringify({ requestId, action }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setErrorText(data.error || '審核訂閱申請失敗');
        return;
      }
      setNoticeText(
        action === 'approve'
          ? `已核准申請單 ${requestId}，會員方案與流量額度已立即生效！`
          : `已退回申請單 ${requestId}。`
      );
      await loadGovernance();
    } catch {
      setErrorText('訂閱審核連線失敗');
    } finally {
      setBusyKey(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#15181F] border border-[#262B36] p-8 text-center text-sm text-[#9CA3AF]">
        正在載入總部督導與訂閱管理台...
      </div>
    );
  }

  if (authBlocked) {
    return (
      <div className="rounded-2xl bg-[#15181F] border border-[#E5A93B]/50 p-6 sm:p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-[#E5A93B] mx-auto" />
        <h2 className="text-lg font-extrabold text-white">總部專區｜百貨督導台與光匣訂閱審核</h2>
        <p className="text-xs sm:text-sm text-[#9CA3AF] max-w-xl mx-auto leading-relaxed">
          此控制中心受總部權限保護，僅限以 <strong className="text-white">總部人員（HQ_STAFF）</strong> 身分登入後存取。
          登入總部帳號後即可在此核准百貨專櫃簽約與培訓、執行靜默巡房／黃牌警告／強制下播，以及審核光匣會員 NT$ 200／NT$ 500 月租續約！
        </p>
        <p className="text-xs text-emerald-300">
          提示：一般專櫃主理人仍可直接點選「專櫃導覽」中的專櫃卡片，進入「簽約與教育培訓認證」完成第 1、2 關流程。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
            <Gavel className="w-5 h-5 text-[#E5A93B]" />
            <span>總部直播督導台・百貨合規審核＆光匣月租管理</span>
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            左側把關「雲端星光百貨」簽約／培訓／即時督導下架；下方同步管理「光匣自主直播」200／500 元月租與 100GB 流量防爆帳。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenTutorialManager && (
            <button
              type="button"
              onClick={onOpenTutorialManager}
              className="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>總部教學影片上稿管理</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadGovernance()}
            className="h-9 px-3.5 rounded-xl bg-[#15181F] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>立即重新整理</span>
          </button>
        </div>
      </div>

      {noticeText && (
        <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/60 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          {noticeText}
        </div>
      )}
      {errorText && (
        <div className="rounded-xl bg-rose-950/60 border border-rose-500/60 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {errorText}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
        {[
          { label: '百貨核准營業', val: `${govTotals.approvedCount} 櫃`, tone: 'text-emerald-300' },
          { label: '待簽約／培訓／終審', val: `${govTotals.pendingCount} 櫃`, tone: 'text-amber-300' },
          { label: '百貨開播監控中', val: `${govTotals.liveNowCount} 場`, tone: 'text-rose-400' },
          { label: '光匣 200／500 付費戶', val: `${subTotals.activeStandard200Count + subTotals.activePro500Count} 戶`, tone: 'text-sky-300' },
          { label: '光匣預估月租 MRR', val: `NT$ ${subTotals.estimatedMonthlyMrrNtd.toLocaleString()}`, tone: 'text-[#E5A93B]' },
          { label: '本月全站雲端用量', val: `${subTotals.totalMonthSfuUsedGb.toFixed(1)} GB`, tone: 'text-emerald-300' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl bg-[#15181F] border border-[#262B36] p-3">
            <div className="text-[10px] text-[#9CA3AF] font-semibold">{k.label}</div>
            <div className={`text-base sm:text-lg font-extrabold font-mono mt-1 ${k.tone}`}>
              {k.val}
            </div>
          </div>
        ))}
      </div>

      {/* Section A: Mall Booth Compliance & Live Supervision */}
      <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#E5A93B]" />
            <span>A. 雲端星光百貨專櫃合規審核與即時督導（簽約＋培訓＋總部核准）</span>
          </h3>
          <span className="text-[11px] text-[#9CA3AF]">共 {booths.length} 間專櫃</span>
        </div>

        <div className="space-y-2.5">
          {booths.map((b) => {
            const badge = getComplianceBadgeMeta(b.compliance.status);
            return (
              <div
                key={b.boothId}
                className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded bg-[#1E232D] text-[10px] font-mono text-[#E5A93B] font-bold">
                      {b.floorId} · {b.boothId}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {b.name}
                    </span>
                    <span className="text-[11px] text-[#9CA3AF]">主理人：{b.hostName}</span>
                    {b.isLive && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        <span>LIVE · {b.liveParticipantCount} 人</span>
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className={b.compliance.contractSigned ? 'text-emerald-300' : 'text-amber-300'}>
                      合約：{b.compliance.contractSigned ? '✓ 已簽' : '✗ 未簽'}
                    </span>
                    <span className="text-[#4B5563]">|</span>
                    <span className={b.compliance.trainingCompleted ? 'text-emerald-300' : 'text-amber-300'}>
                      培訓：{b.compliance.trainingCompleted ? `✓ ${b.compliance.trainingScore}分` : '✗ 未過'}
                    </span>
                    {b.compliance.warningCount > 0 && (
                      <>
                        <span className="text-[#4B5563]">|</span>
                        <span className="text-rose-300 font-bold">
                          警告 {b.compliance.warningCount} 次
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {b.isLive && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSilentWatchBooth(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>靜默巡房觀看</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWarningBoothId((prev) => (prev === b.boothId ? null : b.boothId))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>發黃牌警告</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `${b.boothId}-force`}
                        onClick={() => void runForceEnd(b.boothId, false)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>強制下播</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `${b.boothId}-force`}
                        onClick={() => void runForceEnd(b.boothId, true)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-900 hover:bg-rose-800 border border-rose-500 text-rose-100 text-[11px] font-extrabold cursor-pointer"
                      >
                        強制下播並停權
                      </button>
                    </>
                  )}

                  {b.compliance.contractSigned && !b.compliance.trainingCompleted && (
                    <button
                      type="button"
                      disabled={busyKey === `${b.boothId}-certify_training`}
                      onClick={() => void runBoothReview(b.boothId, 'certify_training')}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/50 text-sky-200 text-[11px] font-bold cursor-pointer"
                    >
                      講師認證結訓
                    </button>
                  )}

                  {b.compliance.status === 'pending_hq' && (
                    <button
                      type="button"
                      disabled={busyKey === `${b.boothId}-approve`}
                      onClick={() => void runBoothReview(b.boothId, 'approve')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      核准上架開播
                    </button>
                  )}

                  {b.compliance.status === 'approved' && (
                    <button
                      type="button"
                      disabled={busyKey === `${b.boothId}-suspend`}
                      onClick={() =>
                        void runBoothReview(b.boothId, 'suspend', '總部合規抽查暫停開播')
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#15181F] hover:bg-rose-950/60 border border-rose-500/40 text-rose-300 text-[11px] font-bold cursor-pointer"
                    >
                      暫停開播（停權）
                    </button>
                  )}

                  {b.compliance.status === 'suspended' && (
                    <button
                      type="button"
                      disabled={busyKey === `${b.boothId}-restore`}
                      onClick={() => void runBoothReview(b.boothId, 'restore')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-200 text-[11px] font-bold cursor-pointer"
                    >
                      複查恢復營業
                    </button>
                  )}
                </div>

                {warningBoothId === b.boothId && (
                  <div className="pt-2 border-t border-[#262B36] flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={warningInput}
                      onChange={(e) => setWarningInput(e.target.value)}
                      className="flex-1 h-9 px-3 rounded-lg bg-[#15181F] border border-amber-500/60 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyKey === `${b.boothId}-warn`}
                      onClick={() => void runSendWarning(b.boothId)}
                      className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      立即推播黃牌至主播螢幕
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section B: LightBox Member Subscription Review (NT$ 200 / NT$ 500 + 100GB Cap) */}
      <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-[#E5A93B]" />
            <span>B. 光匣自主直播會員訂閱審核（30天體驗／NT$ 200 標準版／NT$ 500 三引擎專業版）</span>
          </h3>
          <span className="text-[11px] text-[#E5A93B] font-bold">
            待審續約 {subTotals.pendingRenewalCount} 筆
          </span>
        </div>

        {renewalRequests.length === 0 ? (
          <div className="rounded-xl bg-[#0B0C0E] border border-[#262B36] px-4 py-3 text-xs text-[#9CA3AF]">
            目前尚無待審核的光匣月租續約或升級申請單。
          </div>
        ) : (
          <div className="space-y-2">
            {renewalRequests.slice(0, 15).map((r) => (
              <div
                key={r.requestId}
                className="rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[#E5A93B] font-bold">{r.requestId}</span>
                    <span className="font-bold text-white">
                      {r.displayName}（{r.accountKey}）
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                      {r.targetPlan === 'pro_500'
                        ? '升級三引擎專業版 NT$ 500'
                        : r.targetPlan === 'addon_100gb'
                        ? '加購 +100GB 流量包 NT$ 250'
                        : '續約標準獨立版 NT$ 200'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    付款方式：{r.paymentMethod} · 後五碼／單號：{r.paymentLast5}
                    {r.note ? ` · 備註：${r.note}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {r.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyKey === r.requestId}
                        onClick={() => void runReviewRenewal(r.requestId, 'approve')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        確認入帳開通
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === r.requestId}
                        onClick={() => void runReviewRenewal(r.requestId, 'reject')}
                        className="px-2.5 py-1.5 rounded-lg bg-[#15181F] border border-rose-500/40 text-rose-300 text-[11px] font-bold cursor-pointer"
                      >
                        退回
                      </button>
                    </>
                  ) : (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        r.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {r.status === 'approved' ? '✓ 已核准開通' : '已退回'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {subscriptions.length > 0 && (
          <div className="overflow-x-auto pt-1">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-[#262B36] text-[#9CA3AF]">
                  <th className="py-1.5 pr-3">會員帳號</th>
                  <th className="py-1.5 pr-3">方案</th>
                  <th className="py-1.5 pr-3">剩餘天數</th>
                  <th className="py-1.5 pr-3">本月雲端流量</th>
                  <th className="py-1.5">狀態</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262B36]/60">
                {subscriptions.slice(0, 20).map((s) => (
                  <tr key={s.accountKey}>
                    <td className="py-2 pr-3 font-mono text-white">
                      {s.accountKey} <span className="font-sans text-[#9CA3AF]">({s.displayName})</span>
                    </td>
                    <td className="py-2 pr-3 text-[#E5A93B] font-bold">{s.planLabel}</td>
                    <td className="py-2 pr-3 font-mono text-white">{s.daysRemaining} 天</td>
                    <td className="py-2 pr-3 font-mono text-emerald-300">
                      {s.plan === 'pro_500' ? `${s.sfuUsedGb.toFixed(2)} / ${s.sfuQuotaGb} GB` : 'P2P 零流量費'}
                    </td>
                    <td className="py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          s.canBroadcast
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {s.canBroadcast ? '有效' : s.status === 'suspended' ? '停權' : '到期'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section C: Governance Audit Log */}
      <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 space-y-2.5">
        <h3 className="text-sm font-extrabold text-white">C. 雲端星光百貨合約、培訓與總部督導稽核日誌</h3>
        {logs.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">尚無稽核事件紀錄。</p>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {logs.slice(0, 25).map((log) => (
              <div
                key={log.logId}
                className="rounded-lg bg-[#0B0C0E] border border-[#262B36] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[#E5A93B] mr-1.5">[{log.boothId}]</span>
                  <span className="font-bold text-white mr-1.5">{log.boothName}</span>
                  <span className="text-[#D1D5DB]">{log.detail}</span>
                </div>
                <div className="text-[10px] font-mono text-[#9CA3AF] shrink-0">
                  {log.actorName} · {new Date(log.createdAt).toLocaleString('zh-TW')}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
