/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import {
  Camera,
  Check,
  Clock,
  Film,
  FlipHorizontal2,
  FolderOpen,
  Grid3X3,
  Images,
  Laptop,
  Link2,
  Lock,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Timer,
  Unlock,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  DEFAULT_GRADING,
  formatBytes,
  formatMediaTime,
  getAspectSpec,
  LIGHTBOX_ASPECT_SPECS,
  LIGHTBOX_COLOR_PRESETS,
  LIGHTBOX_DEVICE_SPECS,
  LightBoxAspectId,
  LightBoxCinemaAssists,
  LightBoxColorPresetId,
  LightBoxDevicePreview,
  LightBoxGrading,
  LightBoxGridOverlay,
  LightBoxInterfaceMode,
  LightBoxMediaItem,
} from '../../services/lightBoxMediaStore';
import {
  BREAKFAST_POS_THEMES,
  BreakfastPosThemeId,
  BreakfastPosThemeOption,
} from '../../services/breakfastPosEngine';
import { HistogramMetrics } from '../../services/lightBoxCanvasEngine';

export type LightBoxMainTab = 'studio' | 'live' | 'library' | 'settings';

export interface LightBoxBottomBarConfig {
  hideExtraControlsInDrawers: boolean;
  showThumbLibrary: boolean;
  showBurst: boolean;
  showTimelapse: boolean;
  showZoom: boolean;
  showMic: boolean;
  showReturnBtn: boolean;
}

export const DEFAULT_LIGHTBOX_BOTTOM_BAR_CONFIG: LightBoxBottomBarConfig = {
  hideExtraControlsInDrawers: true,
  showThumbLibrary: false,
  showBurst: false,
  showTimelapse: false,
  showZoom: false,
  showMic: false,
  showReturnBtn: false,
};

interface LeftDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: LightBoxMainTab;
  onSelectTab: (tab: LightBoxMainTab) => void;
  mediaItems: LightBoxMediaItem[];
  onOpenLightbox: (item: LightBoxMediaItem) => void;
  interfaceMode: LightBoxInterfaceMode;
  onChangeInterfaceMode: (mode: LightBoxInterfaceMode) => void;
  devicePreview: LightBoxDevicePreview;
  onChangeDevicePreview: (device: LightBoxDevicePreview) => void;
  cameraSource: 'hardware' | 'virtual';
  onToggleCameraSource: () => void;
  facingMode: 'environment' | 'user';
  onSwitchFacingMode: () => void;
  mirror: boolean;
  onToggleMirror: () => void;
  centerLock: boolean;
  onToggleCenterLock: () => void;
  aspectId: LightBoxAspectId;
  onChangeAspectId: (id: LightBoxAspectId) => void;
  gridOverlay: LightBoxGridOverlay;
  onChangeGridOverlay: (grid: LightBoxGridOverlay) => void;
  timerSec: 0 | 3 | 5 | 10;
  onChangeTimerSec: (sec: 0 | 3 | 5 | 10) => void;
  activeTheme: BreakfastPosThemeOption;
  onChangeTheme: (id: BreakfastPosThemeId) => void;
  crudMode: boolean;
  onRequestCrudUnlock: () => void;
  onSaveAndLockCrud: () => void;
  bottomConfig: LightBoxBottomBarConfig;
  onChangeBottomConfig: (next: LightBoxBottomBarConfig) => void;
  latestItem: LightBoxMediaItem | null;
  returnTargetLabel?: string;
  attachingReturn?: boolean;
  onReturnLatestToErp?: () => void;
  isRecording: boolean;
  isRecordPaused: boolean;
  onTogglePauseRecording: () => void;
  onVideoSnapshot: () => void;
  isBurstRunning: boolean;
  onBurstCapture: () => void;
  timelapseActive: boolean;
  onToggleTimelapse: () => void;
}

export const LightBoxLeftDrawer: React.FC<LeftDrawerProps> = ({
  open,
  onClose,
  activeTab,
  onSelectTab,
  mediaItems,
  onOpenLightbox,
  interfaceMode,
  onChangeInterfaceMode,
  devicePreview,
  onChangeDevicePreview,
  cameraSource,
  onToggleCameraSource,
  facingMode,
  onSwitchFacingMode,
  mirror,
  onToggleMirror,
  centerLock,
  onToggleCenterLock,
  aspectId,
  onChangeAspectId,
  gridOverlay,
  onChangeGridOverlay,
  timerSec,
  onChangeTimerSec,
  activeTheme,
  onChangeTheme,
  crudMode,
  onRequestCrudUnlock,
  onSaveAndLockCrud,
  bottomConfig,
  onChangeBottomConfig,
  latestItem,
  returnTargetLabel,
  attachingReturn,
  onReturnLatestToErp,
  isRecording,
  isRecordPaused,
  onTogglePauseRecording,
  onVideoSnapshot,
  isBurstRunning,
  onBurstCapture,
  timelapseActive,
  onToggleTimelapse,
}) => {
  const isSenior = interfaceMode === 'senior';
  const currentSpec = getAspectSpec(aspectId);
  const darkThemes = BREAKFAST_POS_THEMES.filter((t) => !t.isLight);
  const lightThemes = BREAKFAST_POS_THEMES.filter((t) => t.isLight);
  const isLight = activeTheme.isLight;
  const drawerBorder = isLight ? 'border-slate-200' : 'border-[#262B36]';
  const drawerText = isLight ? 'text-slate-900' : 'text-[#F3F4F6]';
  const drawerMuted = isLight ? 'text-slate-500' : 'text-[#9CA3AF]';
  const drawerItemBg = isLight
    ? 'bg-slate-100 border-slate-200 text-slate-800 hover:border-slate-400'
    : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#4B5563]';

  return (
    <div
      className={`absolute inset-0 z-50 transition-opacity duration-200 ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!open}
    >
      <div onClick={onClose} className="absolute inset-0 bg-black/70" />
      <aside
        role="dialog"
        aria-modal={open}
        aria-label="左側光匣功能選單"
        style={{ backgroundColor: activeTheme.cardHex }}
        className={`absolute inset-y-0 left-0 w-[336px] max-w-[92%] border-r ${drawerBorder} ${drawerText} flex flex-col transform transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div
          style={{ backgroundColor: activeTheme.canvasHex }}
          className={`h-14 px-4 border-b ${drawerBorder} flex items-center justify-between shrink-0`}
        >
          <div className="min-w-0">
            <div className={`${isSenior ? 'text-base' : 'text-sm'} font-bold tracking-tight truncate`}>
              光匣｜拍攝控制與主題選單
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉左側選單"
            className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${drawerItemBg}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* 0A. 解鎖頁面修改（CRUD）與底部按鈕顯示配置 */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-xs font-semibold flex items-center gap-1.5 ${drawerMuted}`}>
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>頁面修改（CRUD）與底部按鈕管理</span>
              </h3>
              <span className={`text-[10px] font-mono ${drawerMuted}`}>
                {crudMode ? '已解鎖' : '預設密碼 8888'}
              </span>
            </div>

            {crudMode ? (
              <div
                className={`rounded-lg border p-3 space-y-2.5 ${
                  isLight ? 'bg-amber-50 border-amber-300' : 'bg-[#0B0C0E] border-[#E5A93B]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#E5A93B] flex items-center gap-1.5">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>CRUD 修改模式啟用中</span>
                  </span>
                  <button
                    type="button"
                    onClick={onSaveAndLockCrud}
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    <span>存檔鎖定</span>
                  </button>
                </div>

                {/* Preset Toggle: Minimal vs Full */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeBottomConfig({
                        hideExtraControlsInDrawers: true,
                        showThumbLibrary: false,
                        showBurst: false,
                        showTimelapse: false,
                        showZoom: false,
                        showMic: false,
                        showReturnBtn: false,
                      })
                    }
                    className={`px-2 py-1.5 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                      bottomConfig.hideExtraControlsInDrawers
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : drawerItemBg
                    }`}
                  >
                    只留拍照・攝影
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeBottomConfig({
                        hideExtraControlsInDrawers: false,
                        showThumbLibrary: true,
                        showBurst: true,
                        showTimelapse: true,
                        showZoom: true,
                        showMic: true,
                        showReturnBtn: true,
                      })
                    }
                    className={`px-2 py-1.5 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                      !bottomConfig.hideExtraControlsInDrawers
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : drawerItemBg
                    }`}
                  >
                    展開全部底部鈕
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {(
                    [
                      { key: 'showThumbLibrary' as const, label: '縮圖與媒體庫' },
                      { key: 'showBurst' as const, label: '三連拍鈕' },
                      { key: 'showTimelapse' as const, label: '縮時連拍鈕' },
                      { key: 'showZoom' as const, label: '變焦滑桿' },
                      { key: 'showMic' as const, label: '麥克風開關' },
                      { key: 'showReturnBtn' as const, label: '底部回傳鈕' },
                    ] as const
                  ).map((item) => {
                    const checked = !bottomConfig.hideExtraControlsInDrawers && bottomConfig[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const nextVal = !checked;
                          const nextCfg: LightBoxBottomBarConfig = {
                            ...bottomConfig,
                            [item.key]: nextVal,
                            hideExtraControlsInDrawers: false,
                          };
                          const anyShown =
                            nextCfg.showThumbLibrary ||
                            nextCfg.showBurst ||
                            nextCfg.showTimelapse ||
                            nextCfg.showZoom ||
                            nextCfg.showMic ||
                            nextCfg.showReturnBtn;
                          nextCfg.hideExtraControlsInDrawers = !anyShown;
                          onChangeBottomConfig(nextCfg);
                        }}
                        className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold flex items-center justify-between gap-1 cursor-pointer ${
                          checked
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-500'
                            : drawerItemBg
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span>{checked ? '顯示' : '藏≡'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestCrudUnlock();
                }}
                className={`w-full min-h-[42px] px-3 rounded-lg border flex items-center justify-between text-xs font-bold transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                    : 'bg-[#0B0C0E] border-[#E5A93B]/60 text-[#E5A93B] hover:bg-[#1E232D]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>解鎖頁面修改（CRUD）自訂底部按鈕</span>
                </span>
                <span className="text-[10px] opacity-80">
                  {bottomConfig.hideExtraControlsInDrawers ? '精簡雙鍵' : '展開模式'}
                </span>
              </button>
            )}
          </section>

          {/* 0B. 底色主題（深色系 12 色 + 淺色系 12 色） */}
          <section className={`space-y-2.5 pt-4 border-t ${drawerBorder}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-xs font-semibold flex items-center gap-1.5 ${drawerMuted}`}>
                <Palette className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>底色主題（24 色）</span>
              </h3>
              <span className="text-[11px] font-bold text-[#E5A93B] truncate">
                目前：{activeTheme.label}
              </span>
            </div>

            {/* 深色系（12 色） */}
            <div className="space-y-1.5">
              <div className={`text-[11px] font-semibold ${drawerMuted}`}>
                深色系（12 色）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {darkThemes.map((t) => {
                  const selected = t.id === activeTheme.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left flex items-center gap-1.5 cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#E5A93B] ring-1 ring-[#E5A93B] font-bold'
                          : `${drawerItemBg}`
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: t.canvasHex }}
                      />
                      <span className="text-[10px] truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 淺色系（12 色） */}
            <div className="space-y-1.5">
              <div className={`text-[11px] font-semibold ${drawerMuted}`}>
                淺色系（12 色）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {lightThemes.map((t) => {
                  const selected = t.id === activeTheme.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left flex items-center gap-1.5 cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#E5A93B] ring-1 ring-[#E5A93B] font-bold'
                          : `${drawerItemBg}`
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-400/50 shrink-0"
                        style={{ backgroundColor: t.canvasHex }}
                      />
                      <span className="text-[10px] truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 0C. 已收納的底部快捷工具（最新作品、回傳原系統、連拍、縮時、錄影暫停截圖） */}
          <section className={`space-y-2.5 pt-4 border-t ${drawerBorder}`}>
            <h3 className={`text-xs font-semibold ${drawerMuted}`}>
              收納拍攝工具（原底部按鈕集中區）
            </h3>

            {/* Latest Thumbnail + Library + Return */}
            <div className={`p-2.5 rounded-lg border flex items-center gap-2.5 ${drawerItemBg}`}>
              <button
                type="button"
                onClick={() => {
                  if (latestItem) {
                    onOpenLightbox(latestItem);
                  } else {
                    onSelectTab('library');
                  }
                  onClose();
                }}
                className="w-11 h-11 rounded-md overflow-hidden bg-black border border-slate-700/50 shrink-0 flex items-center justify-center cursor-pointer"
              >
                {latestItem ? (
                  <img
                    src={latestItem.thumbnailDataUrl}
                    alt={latestItem.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Images className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">
                  {latestItem ? latestItem.name : '尚無拍攝作品'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('library');
                    onClose();
                  }}
                  className={`text-[11px] font-mono hover:text-[#E5A93B] cursor-pointer ${drawerMuted}`}
                >
                  開啟媒體庫 · {mediaItems.length} 件
                </button>
              </div>
            </div>

            {latestItem && onReturnLatestToErp && (
              <button
                type="button"
                disabled={attachingReturn}
                onClick={() => {
                  onClose();
                  onReturnLatestToErp();
                }}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {returnTargetLabel ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                <span className="truncate">
                  {attachingReturn
                    ? '正在回傳...'
                    : returnTargetLabel
                      ? `回傳最新成品至「${returnTargetLabel}」`
                      : '將最新成品掛載至 ERP'}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {isRecording ? (
                <>
                  <button
                    type="button"
                    onClick={onTogglePauseRecording}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${drawerItemBg}`}
                  >
                    {isRecordPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#E5A93B]" />
                        <span>繼續錄影</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#E5A93B]" />
                        <span>暫停錄影</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onVideoSnapshot}
                    className="min-h-[38px] px-2.5 rounded-lg border border-[#E5A93B] text-[#E5A93B] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>錄影截圖</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isBurstRunning}
                    onClick={() => {
                      onClose();
                      onBurstCapture();
                    }}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${drawerItemBg}`}
                  >
                    <Camera className="w-3.5 h-3.5 text-[#E5A93B]" />
                    <span>{isBurstRunning ? '連拍中...' : '三連拍'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onToggleTimelapse();
                    }}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      timelapseActive
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : drawerItemBg
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-[#E5A93B]" />
                    <span>{timelapseActive ? '停止縮時' : '縮時連拍'}</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* 1. 主導覽 */}
          <section className={`space-y-2 pt-4 border-t ${drawerBorder}`}>
            <h3 className={`text-xs font-semibold ${drawerMuted}`}>主導覽</h3>
            <div className="grid grid-cols-1 gap-1.5">
              {(
                [
                  { id: 'studio' as const, label: '拍攝工作台', icon: Camera, count: null },
                  { id: 'live' as const, label: '直播・雙向視訊通話', icon: Radio, count: null },
                  { id: 'library' as const, label: '媒體庫', icon: FolderOpen, count: mediaItems.length },
                  { id: 'settings' as const, label: '拍攝設定', icon: Settings, count: null },
                ] as const
              ).map((nav) => {
                const Icon = nav.icon;
                const active = activeTab === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(nav.id);
                      onClose();
                    }}
                    className={`w-full ${isSenior ? 'min-h-[50px] text-base' : 'min-h-[40px] text-xs'} px-3 rounded-lg border flex items-center justify-between font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : drawerItemBg
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{nav.label}</span>
                    </span>
                    {nav.count !== null && (
                      <span className="font-mono tabular-nums text-xs">({nav.count})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. 三階適應操作介面模式 */}
          <section className="space-y-2 pt-4 border-t border-[#262B36]">
            <h3 className="text-xs font-semibold text-[#9CA3AF]">三階適應操作介面模式</h3>
            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'senior' as const,
                    title: '樂齡大字',
                    desc: '超大按鈕、高對比、中文語音提示',
                  },
                  {
                    id: 'standard' as const,
                    title: '標準模式',
                    desc: '精簡高效的日常工作台',
                  },
                  {
                    id: 'cinema' as const,
                    title: '專業電影',
                    desc: '解鎖電影監看輔助、高碼率錄影與縮時連拍',
                  },
                ] as const
              ).map((m) => {
                const active = interfaceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeInterfaceMode(m.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`${isSenior ? 'text-base' : 'text-xs'} font-bold`}>
                        {m.title}
                      </span>
                      {active && (
                        <span className="text-[11px] font-semibold text-[#E5A93B]">使用中</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-snug">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. 四種裝置版面即時切換 */}
          <section className="space-y-2 pt-4 border-t border-[#262B36]">
            <h3 className="text-xs font-semibold text-[#9CA3AF]">四種裝置版面即時切換</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {LIGHTBOX_DEVICE_SPECS.map((dev) => {
                const active = devicePreview === dev.id;
                const Icon =
                  dev.id === 'desktop'
                    ? Monitor
                    : dev.id === 'tablet'
                      ? Tablet
                      : dev.id === 'laptop'
                        ? Laptop
                        : Smartphone;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onChangeDevicePreview(dev.id)}
                    className={`px-2.5 ${isSenior ? 'min-h-[48px]' : 'min-h-[40px]'} rounded-lg border flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] font-bold'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#4B5563] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{dev.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[10px] opacity-80">
                      {dev.widthPx}px
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. 鏡頭與方向 */}
          <section className="space-y-2 pt-4 border-t border-[#262B36]">
            <h3 className="text-xs font-semibold text-[#9CA3AF]">鏡頭與方向</h3>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={onToggleCameraSource}
                className={`w-full ${isSenior ? 'min-h-[48px] text-sm' : 'min-h-[40px] text-xs'} px-3 rounded-lg border font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  cameraSource === 'hardware'
                    ? 'bg-[#1D2430] border-[#E5A93B] text-white'
                    : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#4B5563]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-[#E5A93B]" />
                  <span>{cameraSource === 'hardware' ? '目前：實體鏡頭' : '目前：虛擬攝影棚'}</span>
                </span>
                <span className="text-[11px] text-[#E5A93B]">
                  {cameraSource === 'hardware' ? '切至虛擬棚' : '啟用實體鏡頭'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onSwitchFacingMode}
                  className={`${isSenior ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] hover:border-[#4B5563] text-[#E5E7EB] font-medium flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#E5A93B]" />
                  <span>{facingMode === 'environment' ? '後置鏡頭' : '前置鏡頭'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMirror}
                  className={`${isSenior ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 rounded-lg border font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mirror
                      ? 'bg-[#E5A93B]/20 border-[#E5A93B] text-[#E5A93B]'
                      : 'bg-[#0B0C0E] border-[#262B36] hover:border-[#4B5563] text-[#E5E7EB]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>水平鏡像 {mirror ? '開' : '關'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 5. 自動取正中比例 */}
          <section className="space-y-2.5 pt-4 border-t border-[#262B36]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#9CA3AF]">自動取正中比例</h3>
              <button
                type="button"
                onClick={onToggleCenterLock}
                aria-pressed={centerLock}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  centerLock
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                    : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                }`}
              >
                {centerLock ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>正中鎖定 {centerLock ? '開啟' : '關閉'}</span>
              </button>
            </div>

            {/* 4 Primary Ratio Cards + Vertical 9:16 */}
            <div className="grid grid-cols-2 gap-1.5">
              {LIGHTBOX_ASPECT_SPECS.map((spec) => {
                const active = aspectId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => onChangeAspectId(spec.id)}
                    className={`${
                      !spec.primaryCard ? 'col-span-2' : ''
                    } text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`${isSenior ? 'text-sm' : 'text-xs'} font-bold`}>
                        {spec.label}
                      </span>
                      {active && <span className="text-[10px] text-[#E5A93B] font-semibold">套用中</span>}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-[#9CA3AF] mt-0.5">
                      {spec.outputWidth} × {spec.outputHeight} px
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-2.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-[11px] text-[#9CA3AF] flex items-center justify-between">
              <span>目前輸出尺寸</span>
              <span className="font-mono tabular-nums text-[#E5A93B] font-semibold">
                {currentSpec.outputWidth} × {currentSpec.outputHeight} px
              </span>
            </div>

            {/* Composition Guides */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                <Grid3X3 className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>構圖輔助線</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'none' as const, label: '關閉' },
                    { id: 'thirds' as const, label: '九宮格' },
                    { id: 'golden' as const, label: '黃金比' },
                    { id: 'crosshair' as const, label: '十字' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeGridOverlay(g.id)}
                    className={`min-h-[34px] rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                      gridOverlay === g.id
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Countdown Self-Timer */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                <Timer className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>倒數自拍</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {([0, 3, 5, 10] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeTimerSec(sec)}
                    className={`min-h-[34px] rounded-md border text-[11px] font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                      timerSec === sec
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    {sec === 0 ? '關閉' : `${sec} 秒`}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 6. 照片明細（獨立可滾動區塊） */}
          <section className="space-y-2 pt-4 border-t border-[#262B36]">
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-semibold text-[#9CA3AF]">照片明細（可滾動）</h3>
              <span className="font-mono tabular-nums text-[11px] text-[#E5A93B]">
                共 {mediaItems.length} 筆
              </span>
            </div>

            <div className="max-h-[260px] overflow-y-auto pr-1 space-y-2 border border-[#262B36] rounded-lg bg-[#0B0C0E] p-2">
              {mediaItems.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#6B7280]">
                  尚無拍攝紀錄，點擊快門立即建立第一筆作品。
                </div>
              ) : (
                mediaItems.map((item) => {
                  const ext = item.mimeType.includes('webm')
                    ? 'WEBM'
                    : item.mimeType.includes('mp4')
                      ? 'MP4'
                      : item.mimeType.includes('webp')
                        ? 'WEBP'
                        : 'JPG';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onOpenLightbox(item);
                        onClose();
                      }}
                      className="w-full text-left p-2 rounded-lg bg-[#15181F] hover:bg-[#1C212B] border border-[#262B36] flex items-start gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-md overflow-hidden bg-[#0B0C0E] border border-[#262B36] shrink-0 relative">
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center"
                        />
                        {item.kind === 'video' && (
                          <span className="absolute bottom-0.5 right-0.5 bg-[#E11D48] text-white text-[9px] font-mono px-1 rounded">
                            REC
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-semibold text-white truncate">{item.name}</div>
                        <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums flex flex-wrap items-center gap-x-1.5">
                          <span>{formatMediaTime(item.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E5A93B] font-sans font-semibold">{item.aspectLabel}</span>
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums flex flex-wrap items-center gap-x-1.5">
                          <span>
                            {item.width}×{item.height}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{item.colorPresetLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ext}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatBytes(item.sizeBytes)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};

// ================= RIGHT THREE-LINE DRAWER =================

interface RightDrawerProps {
  open: boolean;
  onClose: () => void;
  interfaceMode: LightBoxInterfaceMode;
  onEnableCinemaMode: () => void;
  cinemaAssists: LightBoxCinemaAssists;
  onChangeCinemaAssists: (next: LightBoxCinemaAssists) => void;
  histogram: HistogramMetrics | null;
  colorPresetId: LightBoxColorPresetId;
  onChangeColorPresetId: (id: LightBoxColorPresetId) => void;
  grading: LightBoxGrading;
  onChangeGrading: (next: LightBoxGrading) => void;
  activeTheme: BreakfastPosThemeOption;
  zoom: number;
  onChangeZoom: (z: number) => void;
  micEnabled: boolean;
  onToggleMic: () => void;
  isBurstRunning: boolean;
  onBurstCapture: () => void;
  timelapseActive: boolean;
  onToggleTimelapse: () => void;
}

export const LightBoxRightDrawer: React.FC<RightDrawerProps> = ({
  open,
  onClose,
  interfaceMode,
  onEnableCinemaMode,
  cinemaAssists,
  onChangeCinemaAssists,
  histogram,
  colorPresetId,
  onChangeColorPresetId,
  grading,
  onChangeGrading,
  activeTheme,
  zoom,
  onChangeZoom,
  micEnabled,
  onToggleMic,
  isBurstRunning,
  onBurstCapture,
  timelapseActive,
  onToggleTimelapse,
}) => {
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isCinema = interfaceMode === 'cinema';
  const isLight = activeTheme.isLight;
  const rBorder = isLight ? 'border-slate-200' : 'border-[#262B36]';
  const rText = isLight ? 'text-slate-900' : 'text-[#F3F4F6]';
  const rMuted = isLight ? 'text-slate-500' : 'text-[#9CA3AF]';
  const rItemBg = isLight
    ? 'bg-slate-100 border-slate-200 text-slate-800 hover:border-slate-400'
    : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#4B5563]';

  useEffect(() => {
    const canvas = histCanvasRef.current;
    if (!canvas || !histogram) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle darkroom gridlines
    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1E232E';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gx = (w / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    let maxVal = 1;
    for (let i = 0; i < 64; i++) {
      if (histogram.luma[i] > maxVal) maxVal = histogram.luma[i];
      if (histogram.r[i] > maxVal) maxVal = histogram.r[i];
      if (histogram.g[i] > maxVal) maxVal = histogram.g[i];
      if (histogram.b[i] > maxVal) maxVal = histogram.b[i];
    }

    const drawChannel = (bins: Uint16Array, stroke: string, fill: string) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 64; i++) {
        const x = (i / 63) * w;
        const y = h - Math.min(1, bins[i] / maxVal) * (h - 6);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };

    drawChannel(histogram.r, 'rgba(239, 68, 68, 0.85)', 'rgba(239, 68, 68, 0.16)');
    drawChannel(histogram.g, 'rgba(34, 197, 94, 0.85)', 'rgba(34, 197, 94, 0.14)');
    drawChannel(histogram.b, 'rgba(59, 130, 246, 0.85)', 'rgba(59, 130, 246, 0.16)');
    drawChannel(histogram.luma, 'rgba(243, 244, 246, 0.92)', 'rgba(243, 244, 246, 0.12)');
  }, [histogram, open]);

  const sliders: Array<{
    key: keyof LightBoxGrading;
    label: string;
    min: number;
    max: number;
    unit?: string;
  }> = [
    { key: 'exposure', label: '曝光', min: -50, max: 50 },
    { key: 'contrast', label: '對比', min: -50, max: 50 },
    { key: 'saturation', label: '飽和', min: -100, max: 100 },
    { key: 'temperature', label: '色溫', min: -50, max: 50 },
    { key: 'vignette', label: '暗角', min: 0, max: 100, unit: '%' },
  ];

  return (
    <div
      className={`absolute inset-0 z-50 transition-opacity duration-200 ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!open}
    >
      <div onClick={onClose} className="absolute inset-0 bg-black/70" />
      <aside
        role="dialog"
        aria-modal={open}
        aria-label="右側光學監看與調色選單"
        style={{ backgroundColor: activeTheme.cardHex }}
        className={`absolute inset-y-0 right-0 w-[336px] max-w-[92%] border-l ${rBorder} ${rText} flex flex-col transform transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div
          style={{ backgroundColor: activeTheme.canvasHex }}
          className={`h-14 px-4 border-b ${rBorder} flex items-center justify-between shrink-0`}
        >
          <div className="text-sm font-bold tracking-tight truncate">
            光學監看・變焦收音與調色
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉右側選單"
            className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${rItemBg}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* 0. 收納的變焦・麥克風・連拍快捷控制（原底部右側功能） */}
          <section className="space-y-2.5">
            <div className={`text-xs font-semibold flex items-center gap-1.5 ${rMuted}`}>
              <ZoomIn className="w-3.5 h-3.5 text-[#E5A93B]" />
              <span>數位變焦・麥克風與連拍控制</span>
            </div>

            <div className={`p-3 rounded-lg border space-y-2.5 ${rItemBg}`}>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold whitespace-nowrap ${rMuted}`}>變焦</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  aria-label="數位變焦倍率"
                  onChange={(e) => onChangeZoom(Number(e.target.value))}
                  className="flex-1 min-w-0 accent-[#E5A93B] cursor-pointer"
                />
                <span className="font-mono tabular-nums text-xs text-[#E5A93B] font-bold w-10 text-right">
                  {zoom.toFixed(1)}×
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMic}
                  className={`h-9 px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    micEnabled
                      ? rItemBg
                      : 'bg-[#E11D48]/15 border-[#E11D48] text-[#E11D48]'
                  }`}
                >
                  {micEnabled ? (
                    <Mic className="w-3.5 h-3.5 text-[#E5A93B]" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5" />
                  )}
                  <span>{micEnabled ? '麥克風開' : '靜音'}</span>
                </button>
                <button
                  type="button"
                  disabled={isBurstRunning}
                  onClick={() => {
                    onClose();
                    onBurstCapture();
                  }}
                  className={`h-9 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${rItemBg}`}
                >
                  {isBurstRunning ? '連拍中...' : '三連拍'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onToggleTimelapse();
                  }}
                  className={`h-9 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    timelapseActive
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : rItemBg
                  }`}
                >
                  {timelapseActive ? '停縮時' : '縮時連拍'}
                </button>
              </div>
            </div>
          </section>

          {/* 1. 電影輔助監看（專業模式啟用） */}
          <section className={`space-y-2.5 pt-4 border-t ${rBorder}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9CA3AF]">
                <Film className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>電影輔助監看</span>
              </div>
              {!isCinema && (
                <button
                  type="button"
                  onClick={onEnableCinemaMode}
                  className="px-2.5 py-1 rounded-md bg-[#E5A93B] text-[#0B0C0E] text-[11px] font-bold cursor-pointer"
                >
                  切換專業電影
                </button>
              )}
            </div>

            {!isCinema && (
              <div className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-[11px] text-[#9CA3AF]">
                此區輔助工具於「專業電影」模式啟用，點上方按鈕即可立即解鎖。
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { key: 'zebra92' as const, label: '斑馬紋 92%' },
                  { key: 'focusPeaking' as const, label: '峰值對焦' },
                  { key: 'cinemascope239' as const, label: '2.39:1 安全框' },
                  { key: 'spiritLevel' as const, label: '電子水平儀' },
                ] as const
              ).map((item) => {
                const enabled = isCinema && cinemaAssists[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!isCinema}
                    onClick={() =>
                      onChangeCinemaAssists({
                        ...cinemaAssists,
                        [item.key]: !cinemaAssists[item.key],
                      })
                    }
                    className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      !isCinema
                        ? 'bg-[#0B0C0E]/60 border-[#262B36] text-[#6B7280] cursor-not-allowed'
                        : enabled
                          ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] cursor-pointer'
                          : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#4B5563] cursor-pointer'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. 即時曝光波形（亮度 / RGB 直方圖 + 裁切百分比） */}
          <section className="space-y-2.5 pt-4 border-t border-[#262B36]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#9CA3AF]">即時曝光波形（Luma / RGB）</span>
              <span className="text-[10px] font-mono text-[#6B7280]">64-BIN LIVE</span>
            </div>

            <div className="rounded-lg border border-[#262B36] bg-[#0B0C0E] overflow-hidden p-2 space-y-2">
              <canvas
                ref={histCanvasRef}
                width={276}
                height={96}
                className="w-full h-[96px] block rounded"
              />
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums pt-1 border-t border-[#1E232E]">
                <span className="text-[#9CA3AF]">
                  暗部裁切{' '}
                  <strong className={histogram && histogram.shadowClipPct > 8 ? 'text-[#E5A93B]' : 'text-white'}>
                    {(histogram?.shadowClipPct ?? 0).toFixed(1)}%
                  </strong>
                </span>
                <span className="text-[#9CA3AF]">
                  過曝裁切{' '}
                  <strong className={histogram && histogram.highlightClipPct > 5 ? 'text-[#E11D48]' : 'text-white'}>
                    {(histogram?.highlightClipPct ?? 0).toFixed(1)}%
                  </strong>
                </span>
              </div>
            </div>
          </section>

          {/* 3. 色彩風格與光影微調 */}
          <section className="space-y-3 pt-4 border-t border-[#262B36]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9CA3AF]">
                <Sliders className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>色彩風格與光影微調</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChangeColorPresetId('standard');
                  onChangeGrading({ ...DEFAULT_GRADING });
                }}
                className="px-2 py-1 rounded-md bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-[11px] text-[#D1D5DB] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>一鍵重設</span>
              </button>
            </div>

            {/* 6 Presets */}
            <div className="grid grid-cols-2 gap-1.5">
              {LIGHTBOX_COLOR_PRESETS.map((preset) => {
                const active = colorPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeColorPresetId(preset.id)}
                    className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                    }`}
                  >
                    <div className="text-xs font-bold">{preset.label}</div>
                    <div className="text-[10px] text-[#9CA3AF] truncate">{preset.subtitle}</div>
                  </button>
                );
              })}
            </div>

            {/* 5 Grading Sliders */}
            <div className="space-y-3 pt-1">
              {sliders.map((s) => {
                const val = grading[s.key];
                return (
                  <label key={s.key} className="block space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#D1D5DB] font-medium">{s.label}</span>
                      <span className="font-mono tabular-nums text-[#E5A93B]">
                        {val > 0 && s.min < 0 ? `+${val}` : val}
                        {s.unit || ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={1}
                      value={val}
                      onChange={(e) =>
                        onChangeGrading({
                          ...grading,
                          [s.key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#E5A93B] cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
