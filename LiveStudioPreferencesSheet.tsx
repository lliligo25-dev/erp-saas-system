/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Gauge,
  LayoutGrid,
  MessageSquare,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type {
  BeautyLightSettings,
  ChatFontSizePreset,
  ChatOpacityPreset,
  MobileVideoLayoutMode,
  PipSizePreset,
  SplitRatioPreset,
} from './liveRoomAudioAndHelpers';
import { DEFAULT_BEAUTY_LIGHT } from './liveRoomAudioAndHelpers';

export interface QualityPresetItem {
  id: 'ultra_low' | 'hd_balanced' | 'uhd_1080p';
  label: string;
  shortLabel: string;
  specLabel: string;
  desc: string;
}

interface LiveStudioPreferencesSheetProps {
  hasTwoOrMoreVideos: boolean;
  canAdjustCameraLight: boolean;
  // Layout & View
  videoLayout: MobileVideoLayoutMode;
  onChangeVideoLayout: (next: MobileVideoLayoutMode) => void;
  splitRatio: SplitRatioPreset;
  onChangeSplitRatio: (next: SplitRatioPreset) => void;
  pipSize: PipSizePreset;
  onChangePipSize: (next: PipSizePreset) => void;
  onResetPipPosition: () => void;
  // Simplicity & Elder Mode
  elderSimpleMode: boolean;
  onToggleElderSimpleMode: (next: boolean) => void;
  autoHideControls: boolean;
  onToggleAutoHideControls: (next: boolean) => void;
  chimeEnabled: boolean;
  onToggleChimeEnabled: (next: boolean) => void;
  // Chat & Product Overlay
  chatFontSize: ChatFontSizePreset;
  onChangeChatFontSize: (next: ChatFontSizePreset) => void;
  chatOpacity: ChatOpacityPreset;
  onChangeChatOpacity: (next: ChatOpacityPreset) => void;
  productCollapsed: boolean;
  onToggleProductCollapsed: (next: boolean) => void;
  // Beauty & Fill Light
  beautyLight: BeautyLightSettings;
  onChangeBeautyLight: (next: BeautyLightSettings) => void;
  // Quality & Latency Telemetry
  qualityPresets: QualityPresetItem[];
  activeQualityId: 'ultra_low' | 'hd_balanced' | 'uhd_1080p';
  switchingQuality: boolean;
  onChangeQuality: (id: 'ultra_low' | 'hd_balanced' | 'uhd_1080p') => void;
  liveStats: { width: number; height: number; fps: number; rttMs: number | null } | null;
  initialTab?: 'layout' | 'light' | 'interact' | 'quality';
  onClose: () => void;
}

export const LiveStudioPreferencesSheet: React.FC<LiveStudioPreferencesSheetProps> = ({
  hasTwoOrMoreVideos,
  canAdjustCameraLight,
  videoLayout,
  onChangeVideoLayout,
  splitRatio,
  onChangeSplitRatio,
  pipSize,
  onChangePipSize,
  onResetPipPosition,
  elderSimpleMode,
  onToggleElderSimpleMode,
  autoHideControls,
  onToggleAutoHideControls,
  chimeEnabled,
  onToggleChimeEnabled,
  chatFontSize,
  onChangeChatFontSize,
  chatOpacity,
  onChangeChatOpacity,
  productCollapsed,
  onToggleProductCollapsed,
  beautyLight,
  onChangeBeautyLight,
  qualityPresets,
  activeQualityId,
  switchingQuality,
  onChangeQuality,
  liveStats,
  initialTab = 'layout',
  onClose,
}) => {
  const [tab, setTab] = useState<'layout' | 'light' | 'interact' | 'quality'>(initialTab);

  return (
    <>
      <div className="px-4 pb-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-sm font-extrabold text-white">
          <SlidersHorizontal className="w-4 h-4 text-[#E5A93B]" />
          <span>畫面・美肌補光・操作偏好設定</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉設定面板"
          className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Clean Segmented Tabs */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-[#262B36]">
          {(
            [
              { id: 'layout', label: '視角排版', icon: LayoutGrid },
              { id: 'light', label: '美肌補光', icon: Sun },
              { id: 'interact', label: '精簡互動', icon: MessageSquare },
              { id: 'quality', label: '1080p畫質', icon: Gauge },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-9 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E5A93B] text-[#0B0C0E]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="px-4 py-3 space-y-4 overflow-y-auto">
        {tab === 'layout' && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">雙人視訊畫面排版</span>
                {!hasTwoOrMoreVideos && (
                  <span className="text-[11px] text-[#9CA3AF]">第 2 人連入後即自動生效</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'pip', label: '子母小窗', desc: '可拖曳位置' },
                    { id: 'split', label: '上下分割', desc: '面對面同框' },
                    { id: 'focus_remote', label: '放大看對方', desc: '全螢幕看對方' },
                  ] as const
                ).map((opt) => {
                  const active = videoLayout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeVideoLayout(opt.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#E5A93B]/15 border-[#E5A93B]'
                          : 'bg-[#0B0C0E] border-[#262B36]'
                      }`}
                    >
                      <div
                        className={`text-xs font-extrabold ${
                          active ? 'text-[#E5A93B]' : 'text-white'
                        }`}
                      >
                        {opt.label}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {videoLayout === 'split' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-white">上下分割比例</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: '50_50', label: '50 / 50 均分' },
                      { id: '70_30', label: '70 / 30 上大' },
                      { id: '30_70', label: '30 / 70 下大' },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onChangeSplitRatio(r.id)}
                      className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                        splitRatio === r.id
                          ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                          : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {videoLayout === 'pip' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">子母小窗尺寸</span>
                  <button
                    type="button"
                    onClick={onResetPipPosition}
                    className="text-[11px] font-bold text-[#E5A93B] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>重設小窗位置</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'sm', label: '小窗（省畫面）' },
                      { id: 'md', label: '標準（預設）' },
                      { id: 'lg', label: '大窗（看清楚）' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onChangePipSize(sz.id)}
                      className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                        pipSize === sz.id
                          ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                          : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#9CA3AF]">
                  提示：直接按住子母小窗即可自由拖曳到螢幕任何位置，輕點小窗可即時互換主副畫面。
                </p>
              </div>
            )}

            {/* Quick Mode Switches */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white">長輩大字極簡模式</div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    隱藏所有複雜功能，只留「靜音・切鏡頭・連麥・掛斷」4 顆超大高對比按鈕
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={elderSimpleMode}
                  onChange={(e) => onToggleElderSimpleMode(e.target.checked)}
                  className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white">工具列 6 秒自動收合</div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    無操作時自動淡出所有按鈕與疊層讓畫面全滿；輕點螢幕任意處立刻喚醒
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoHideControls}
                  onChange={(e) => onToggleAutoHideControls(e.target.checked)}
                  className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
                />
              </label>
            </div>
          </>
        )}

        {tab === 'light' && (
          <div className="space-y-3.5">
            {!canAdjustCameraLight && (
              <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200">
                目前為觀看席模式；開啟鏡頭直播或視訊上麥後，以下美肌與補光微調會立即套用到您的畫面。
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">即時美肌柔光與補光微調</span>
              <button
                type="button"
                onClick={() => onChangeBeautyLight({ ...DEFAULT_BEAUTY_LIGHT })}
                className="text-[11px] font-bold text-[#E5A93B] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>還原自然光</span>
              </button>
            </div>

            <div className="space-y-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3.5">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D1D5DB] font-semibold">自然美肌柔膚</span>
                  <span className="font-mono tabular-nums text-[#E5A93B]">
                    {beautyLight.beautySoftness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={beautyLight.beautySoftness}
                  onChange={(e) =>
                    onChangeBeautyLight({
                      ...beautyLight,
                      beautySoftness: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#E5A93B] cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D1D5DB] font-semibold">補光亮度微調</span>
                  <span className="font-mono tabular-nums text-[#E5A93B]">
                    {beautyLight.fillBrightness > 0
                      ? `+${beautyLight.fillBrightness}%`
                      : `${beautyLight.fillBrightness}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={45}
                  step={5}
                  value={beautyLight.fillBrightness}
                  onChange={(e) =>
                    onChangeBeautyLight({
                      ...beautyLight,
                      fillBrightness: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#E5A93B] cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D1D5DB] font-semibold">暖白好氣色</span>
                  <span className="font-mono tabular-nums text-[#E5A93B]">
                    {beautyLight.fillWarmth}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={beautyLight.fillWarmth}
                  onChange={(e) =>
                    onChangeBeautyLight({
                      ...beautyLight,
                      fillWarmth: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#E5A93B] cursor-pointer"
                />
              </label>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white">手機螢幕正面柔光補光框</div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                  室內或夜間光源不足時，用手機螢幕邊緣發出柔和暖白補光打亮人臉
                </div>
              </div>
              <input
                type="checkbox"
                checked={beautyLight.screenRingLight}
                onChange={(e) =>
                  onChangeBeautyLight({
                    ...beautyLight,
                    screenRingLight: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
              />
            </label>
          </div>
        )}

        {tab === 'interact' && (
          <div className="space-y-3.5">
            <div className="space-y-2">
              <div className="text-xs font-bold text-white">留言浮層字體大小</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sm', label: '精巧小字' },
                    { id: 'md', label: '標準（預設）' },
                    { id: 'lg', label: '清晰大字' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeChatFontSize(opt.id)}
                    className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                      chatFontSize === opt.id
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-white">留言背景透明度</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: '超通透（不擋人）' },
                    { id: 'medium', label: '柔和半透' },
                    { id: 'solid', label: '深底高對比' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeChatOpacity(opt.id)}
                    className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                      chatOpacity === opt.id
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white">收合帶貨商品卡（精簡膠囊）</div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                  開啟後商品卡縮小為單行迷你標籤，隨時點一下即可展開喊 +1
                </div>
              </div>
              <input
                type="checkbox"
                checked={productCollapsed}
                onChange={(e) => onToggleProductCollapsed(e.target.checked)}
                className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
              <div className="min-w-0 flex items-center gap-2.5">
                {chimeEnabled ? (
                  <Bell className="w-4 h-4 text-[#E5A93B] shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white">來賓進房與申請連麥提示音</div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    有觀眾進場或申請視訊連麥時播放輕柔提示鈴聲
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={chimeEnabled}
                onChange={(e) => onToggleChimeEnabled(e.target.checked)}
                className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
              />
            </label>
          </div>
        )}

        {tab === 'quality' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3 text-center">
              <div>
                <div className="text-[10px] text-[#9CA3AF]">目前解析度</div>
                <div className="text-xs font-extrabold font-mono tabular-nums text-white mt-0.5">
                  {liveStats && liveStats.width > 0
                    ? `${liveStats.width}×${liveStats.height}`
                    : qualityPresets.find((p) => p.id === activeQualityId)?.shortLabel}
                </div>
              </div>
              <div className="border-x border-[#262B36]">
                <div className="text-[10px] text-[#9CA3AF]">即時幀率</div>
                <div className="text-xs font-extrabold font-mono tabular-nums text-[#E5A93B] mt-0.5">
                  {liveStats && liveStats.fps > 0 ? `${liveStats.fps} fps` : '30 fps'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9CA3AF]">實測往返延遲</div>
                <div className="text-xs font-extrabold font-mono tabular-nums text-emerald-400 mt-0.5">
                  {liveStats && liveStats.rttMs !== null ? `${liveStats.rttMs} ms` : '待對方連入'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {qualityPresets.map((cfg) => {
                const active = activeQualityId === cfg.id;
                return (
                  <button
                    key={cfg.id}
                    type="button"
                    disabled={switchingQuality}
                    onClick={() => onChangeQuality(cfg.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B]'
                        : 'bg-[#0B0C0E] border-[#262B36] active:border-[#E5A93B]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-white">{cfg.label}</span>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-bold ${
                          active ? 'text-[#E5A93B]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {cfg.specLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">{cfg.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
