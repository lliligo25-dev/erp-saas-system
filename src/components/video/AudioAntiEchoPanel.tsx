import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  Check,
  Mic,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  VoiceDspConfig,
  VoiceDspMode,
  VoiceDspTelemetry,
  VoiceGateSensitivity,
} from '../../services/voiceAudioDsp';

export interface AudioAntiEchoPanelProps {
  open: boolean;
  onClose: () => void;
  config: VoiceDspConfig;
  accentTheme?: 'gold' | 'indigo';
  speakerMuted?: boolean;
  onToggleSpeakerMuted?: () => void;
  getTelemetry?: () => VoiceDspTelemetry | null;
  onChangeConfig: (next: VoiceDspConfig, notice?: string) => Promise<void> | void;
  onSwitchMicrophone?: (deviceId: string, label: string) => Promise<void>;
}

const MODE_OPTIONS: Array<{
  id: VoiceDspMode;
  label: string;
  tag: string;
  desc: string;
  recommendedSpeakerVol?: number;
}> = [
  {
    id: 'anti_echo',
    label: '強力抗回叩',
    tag: '防回音首選',
    desc: '關閉自動爆增益＋強力雜音閘門（不說話立即關麥隔絕喇叭回音），並把喇叭調到防嘯叫音量',
    recommendedSpeakerVol: 0.5,
  },
  {
    id: 'standard',
    label: '標準語音降噪',
    tag: '日常推薦',
    desc: '硬體回音消除＋濾除風扇冷氣低頻嗡聲與高頻電流嘶聲，同時增強人聲清晰度',
    recommendedSpeakerVol: 0.72,
  },
  {
    id: 'natural',
    label: '原音收音',
    tag: '耳機／專業麥',
    desc: '保留自然音色與動態，僅保留防爆音保護，適合已配戴耳機與外接電容麥克風',
    recommendedSpeakerVol: 0.9,
  },
];

const SENSITIVITY_OPTIONS: Array<{ id: VoiceGateSensitivity; label: string; sub: string }> = [
  { id: 'sensitive', label: '靈敏', sub: '小聲也清楚收' },
  { id: 'balanced', label: '標準', sub: '日常平衡防噪' },
  { id: 'strict', label: '嚴格防回音', sub: '強力隔離環境音' },
];

const VOLUME_STEPS = [
  { label: '靜音', value: 0 },
  { label: '35% 防回叩', value: 0.35 },
  { label: '55% 推薦', value: 0.55 },
  { label: '80%', value: 0.8 },
  { label: '100%', value: 1 },
] as const;

export const AudioAntiEchoPanel: React.FC<AudioAntiEchoPanelProps> = ({
  open,
  onClose,
  config,
  accentTheme = 'gold',
  speakerMuted = false,
  onToggleSpeakerMuted,
  getTelemetry,
  onChangeConfig,
  onSwitchMicrophone,
}) => {
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [telemetry, setTelemetry] = useState<VoiceDspTelemetry>({
    rmsDb: -70,
    levelPct: 0,
    gateOpen: false,
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isGold = accentTheme === 'gold';
  const activeBtnCls = isGold
    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] font-extrabold'
    : 'bg-indigo-500 border-indigo-400 text-white font-bold';
  const idleBtnCls =
    'bg-[#0B0C0E] border-[#2A3140] text-slate-200 hover:border-slate-500 hover:text-white';
  const accentTextCls = isGold ? 'text-[#E5A93B]' : 'text-indigo-400';

  useEffect(() => {
    if (!open) return;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          setMics(list.filter((d) => d.kind === 'audioinput'));
        })
        .catch(() => {});
    }
    const timer = window.setInterval(() => {
      if (getTelemetry) {
        const t = getTelemetry();
        if (t) setTelemetry(t);
      }
    }, 90);
    return () => window.clearInterval(timer);
  }, [open, getTelemetry]);

  const showHint = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  if (!open) return null;

  const effectiveVol = speakerMuted ? 0 : config.speakerVolume;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="收音降噪與抗回叩調校"
      onClick={onClose}
      className="fixed inset-0 z-[125] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[88vh] rounded-2xl bg-[#131722] border border-slate-700/90 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#0D1018] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <AudioLines className={`w-4 h-4 shrink-0 ${accentTextCls}`} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                收音降噪與抗回叩調校（即時消除雜音・防嘯叫）
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                內建高低頻雜音濾波 ＋ 智慧人聲閘門 ＋ 防爆音限幅器
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-950/75 border border-emerald-500/60 text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Live Voice Meter + Noise Gate Status */}
          <section className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                <Mic className={`w-3.5 h-3.5 ${accentTextCls}`} />
                即時麥克風收音與雜音閘門狀態
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  telemetry.gateOpen
                    ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-800 border border-slate-700 text-slate-300'
                }`}
              >
                {telemetry.gateOpen ? '● 清晰收音中' : '■ 雜音／回音已攔截'}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  telemetry.gateOpen
                    ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400'
                    : 'bg-slate-600'
                }`}
                style={{ width: `${Math.max(4, telemetry.levelPct)}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400">
              不說話時若顯示「雜音／回音已攔截」，代表背景風扇聲與喇叭漏音已被閘門自動靜音。
            </div>
          </section>

          {/* 1. One-Click Voice DSP Mode */}
          <section className="space-y-2">
            <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className={`w-3.5 h-3.5 ${accentTextCls}`} />
              一鍵切換降噪／抗回叩模式
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const active = config.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const next: VoiceDspConfig = {
                          ...config,
                          mode: opt.id,
                          sensitivity: opt.id === 'anti_echo' ? 'strict' : 'balanced',
                          speakerVolume: opt.recommendedSpeakerVol ?? config.speakerVolume,
                        };
                        await onChangeConfig(next, `收音模式已切換為「${opt.label}」`);
                        showHint(`已套用「${opt.label}」`);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                      active ? activeBtnCls : idleBtnCls
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold">{opt.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          active ? 'bg-black/20 text-current' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {opt.tag}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[10px] leading-relaxed ${
                        active ? 'opacity-85' : 'text-slate-400'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Gate Sensitivity + Anti-Echo Speaker Volume */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-300">雜音閘門嚴格度</div>
              <div className="grid grid-cols-3 gap-1.5">
                {SENSITIVITY_OPTIONS.map((s) => {
                  const active = config.sensitivity === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={config.mode === 'natural'}
                      onClick={() => {
                        void onChangeConfig(
                          { ...config, sensitivity: s.id },
                          `雜音閘門：${s.label}`
                        );
                        showHint(`已調整閘門：${s.label}`);
                      }}
                      className={`p-2 rounded-lg border text-center cursor-pointer disabled:opacity-40 ${
                        active && config.mode !== 'natural' ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      <div className="text-xs font-bold">{s.label}</div>
                      <div className={`text-[10px] ${active ? 'opacity-80' : 'text-slate-400'}`}>
                        {s.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span className="flex items-center gap-1.5">
                  {effectiveVol === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Volume2 className={`w-3.5 h-3.5 ${accentTextCls}`} />
                  )}
                  防回音喇叭音量
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {Math.round(effectiveVol * 100)}%
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VOLUME_STEPS.map((step) => {
                  const active =
                    step.value === 0
                      ? effectiveVol === 0
                      : !speakerMuted && Math.abs(config.speakerVolume - step.value) < 0.08;
                  return (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => {
                        if (step.value === 0) {
                          if (!speakerMuted && onToggleSpeakerMuted) {
                            onToggleSpeakerMuted();
                          } else {
                            void onChangeConfig({ ...config, speakerVolume: 0 }, '已靜音喇叭防回叩');
                          }
                          showHint('喇叭已靜音（同房測試零回音）');
                        } else {
                          if (speakerMuted && onToggleSpeakerMuted) {
                            onToggleSpeakerMuted();
                          }
                          void onChangeConfig(
                            { ...config, speakerVolume: step.value },
                            `喇叭音量已設為 ${Math.round(step.value * 100)}%`
                          );
                          showHint(`喇叭音量：${Math.round(step.value * 100)}%`);
                        }
                      }}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Physical Microphone Selector */}
          {onSwitchMicrophone && mics.length > 0 && (
            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-300">
                切換收音麥克風（外接耳麥／領夾麥效果最佳）
              </div>
              <div className="flex flex-wrap gap-2">
                {mics.map((mic, idx) => {
                  const active = Boolean(config.deviceId && config.deviceId === mic.deviceId);
                  const label = mic.label || `麥克風 #${idx + 1}`;
                  return (
                    <button
                      key={mic.deviceId || idx}
                      type="button"
                      disabled={busy || active}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onSwitchMicrophone(mic.deviceId, label);
                          showHint(`已切換麥克風：${label}`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`h-9 px-3 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-75 ${
                        active ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate max-w-[260px]">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Practical Same-Room Testing Tip */}
          <div className="px-3 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/35 text-[11px] text-amber-200/95 leading-relaxed">
            <strong>小提醒：</strong>若手機與桌機放在<strong>同一個房間</strong>同時開播測試，請將其中一台的喇叭按「靜音」或戴耳機，即可 100% 消除近距離回叩嘯叫。
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-800 bg-[#0D1018] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-xl text-xs font-extrabold cursor-pointer ${activeBtnCls}`}
          >
            完成套用
          </button>
        </div>
      </div>
    </div>
  );
};
