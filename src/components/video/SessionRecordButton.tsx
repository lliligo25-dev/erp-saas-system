/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Circle, Loader2, Pause, Play, Square } from 'lucide-react';
import { formatRecDuration } from '../../services/sessionRecordingStore';

interface SessionRecordButtonProps {
  isRecording: boolean;
  isPaused: boolean;
  elapsedSec: number;
  saving?: boolean;
  variant?: 'toolbar' | 'compact' | 'senior';
  onStart: () => void;
  onPauseOrResume?: () => void;
  onStop: () => void;
}

export const SessionRecordButton: React.FC<SessionRecordButtonProps> = ({
  isRecording,
  isPaused,
  elapsedSec,
  saving = false,
  variant = 'toolbar',
  onStart,
  onPauseOrResume,
  onStop,
}) => {
  if (saving) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-950/70 text-amber-200 font-semibold whitespace-nowrap shrink-0 ${
          variant === 'senior'
            ? 'min-h-[52px] px-4 text-base'
            : variant === 'compact'
            ? 'h-8 px-2.5 text-[11px]'
            : 'h-9 px-3 text-xs'
        }`}
      >
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        <span>正在存檔...</span>
      </div>
    );
  }

  if (!isRecording) {
    return (
      <button
        type="button"
        onClick={onStart}
        title="一鍵免費錄下現場畫面與聲音，停止後自動存入回放專區"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          variant === 'senior'
            ? 'min-h-[52px] px-4 bg-rose-600/20 hover:bg-rose-600 border-rose-400/70 text-rose-100 hover:text-white text-base font-extrabold rounded-xl'
            : variant === 'compact'
            ? 'h-9 px-2.5 rounded-full bg-black/60 hover:bg-rose-600/90 border-rose-400/60 text-rose-100 text-[11px] font-bold backdrop-blur-md'
            : 'h-9 px-3 bg-rose-600/20 hover:bg-rose-600 border-rose-500/70 text-rose-200 hover:text-white text-xs'
        }`}
      >
        <Circle className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />
        <span>{variant === 'compact' ? '錄影' : '一鍵錄影'}</span>
      </button>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-lg border border-rose-500/80 bg-rose-950/85 text-white shrink-0 ${
        variant === 'senior'
          ? 'min-h-[52px] px-2.5 py-1 rounded-xl gap-2'
          : variant === 'compact'
          ? 'h-9 px-2 rounded-full backdrop-blur-md'
          : 'h-9 px-2'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          isPaused ? 'bg-amber-400' : 'bg-rose-500 animate-pulse'
        }`}
        aria-hidden="true"
      />
      <span
        className={`font-mono tabular-nums font-bold ${
          variant === 'senior'
            ? 'text-base text-rose-100'
            : variant === 'compact'
            ? 'text-[11px] text-rose-100'
            : 'text-xs text-rose-100'
        }`}
      >
        {isPaused ? '暫停' : 'REC'} {formatRecDuration(elapsedSec)}
      </span>

      {onPauseOrResume && variant !== 'compact' && (
        <button
          type="button"
          onClick={onPauseOrResume}
          title={isPaused ? '繼續錄影' : '暫停錄影'}
          aria-label={isPaused ? '繼續錄影' : '暫停錄影'}
          className={`inline-flex items-center justify-center rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors ${
            variant === 'senior' ? 'w-9 h-9' : 'w-6 h-6'
          }`}
        >
          {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      )}

      <button
        type="button"
        onClick={onStop}
        title="停止錄影並自動存進回放專區"
        className={`inline-flex items-center gap-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          variant === 'senior'
            ? 'min-h-[40px] px-3 text-sm rounded-lg'
            : variant === 'compact'
            ? 'h-6 px-2 text-[10px] rounded-full'
            : 'h-7 px-2.5 text-[11px]'
        }`}
      >
        <Square className="w-3 h-3 fill-white shrink-0" />
        <span>停止存檔</span>
      </button>
    </div>
  );
};
