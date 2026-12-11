import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Menu,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
  Type,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import {
  BREAKFAST_POS_THEMES,
  BreakfastPosThemeId,
  BreakfastPosThemeOption,
  readPosStorage,
  writePosStorage,
} from '../../services/breakfastPosEngine';

export interface StudioPosConfig {
  systemTitle: string;
  subtitle: string;
  defaultRoomTitle: string;
  tabLabels: Record<string, string>;
  externalMeetUrl?: string;
  externalMeetLabel?: string;
}

export interface PosStyleTabItem {
  id: string;
  defaultLabel: string;
  icon: React.ReactNode;
  badge?: number | string;
  active: boolean;
  onClick: () => void;
}

export interface PosStyleExtraAction {
  id: string;
  label: string;
  desc?: string;
  icon: React.ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'indigo';
  onClick: () => void;
}

export interface StudioPosState {
  themeId: BreakfastPosThemeId;
  activeTheme: BreakfastPosThemeOption;
  setThemeId: (id: BreakfastPosThemeId) => void;
  cycleTheme: (delta: number) => void;
  largeText: boolean;
  setLargeText: (next: boolean) => void;
  config: StudioPosConfig;
  updateConfig: (patch: Partial<StudioPosConfig>) => void;
  updateTabLabel: (tabId: string, label: string) => void;
  resetConfig: () => void;
  passcode: string;
  setPasscode: (next: string) => void;
  crudMode: boolean;
  openPasscodeOrEdit: () => void;
  exitCrudMode: () => void;
  leftDrawerOpen: boolean;
  setLeftDrawerOpen: (open: boolean) => void;
  rightDrawerOpen: boolean;
  setRightDrawerOpen: (open: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  passcodeModalOpen: boolean;
  setPasscodeModalOpen: (open: boolean) => void;
  verifyPasscode: (input: string) => boolean;
}

const VALID_THEME_IDS = new Set<string>(BREAKFAST_POS_THEMES.map((t) => t.id));

export function useStudioPosState(
  storagePrefix: string,
  defaultConfig: StudioPosConfig,
  defaultTheme: BreakfastPosThemeId = 'midnight'
): StudioPosState {
  const defaultConfigRef = useRef(defaultConfig);
  defaultConfigRef.current = defaultConfig;

  const [themeId, setThemeIdState] = useState<BreakfastPosThemeId>(() => {
    const saved = readPosStorage<string>(`${storagePrefix}_theme_v1`, defaultTheme);
    return VALID_THEME_IDS.has(saved) ? (saved as BreakfastPosThemeId) : defaultTheme;
  });

  const [largeText, setLargeTextState] = useState<boolean>(() =>
    readPosStorage<boolean>(`${storagePrefix}_large_text_v1`, true)
  );

  const [config, setConfigState] = useState<StudioPosConfig>(() => {
    const saved = readPosStorage<Partial<StudioPosConfig>>(`${storagePrefix}_config_v1`, {});
    return {
      ...defaultConfig,
      ...saved,
      tabLabels: {
        ...defaultConfig.tabLabels,
        ...(saved.tabLabels || {}),
      },
    };
  });

  const [passcode, setPasscodeState] = useState<string>(() => {
    const saved = readPosStorage<string>(`${storagePrefix}_passcode_v1`, '8888');
    return typeof saved === 'string' && saved.trim().length > 0 ? saved.trim() : '8888';
  });

  const [crudMode, setCrudMode] = useState(false);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);

  const activeTheme = useMemo(
    () => BREAKFAST_POS_THEMES.find((t) => t.id === themeId) || BREAKFAST_POS_THEMES[0],
    [themeId]
  );

  const setThemeId = useCallback(
    (next: BreakfastPosThemeId) => {
      setThemeIdState(next);
      writePosStorage(`${storagePrefix}_theme_v1`, next);
    },
    [storagePrefix]
  );

  const cycleTheme = useCallback(
    (delta: number) => {
      setThemeIdState((prev) => {
        const idx = BREAKFAST_POS_THEMES.findIndex((t) => t.id === prev);
        const safeIdx = idx >= 0 ? idx : 0;
        const nextIdx =
          (safeIdx + delta + BREAKFAST_POS_THEMES.length) % BREAKFAST_POS_THEMES.length;
        const nextId = BREAKFAST_POS_THEMES[nextIdx].id;
        writePosStorage(`${storagePrefix}_theme_v1`, nextId);
        return nextId;
      });
    },
    [storagePrefix]
  );

  const setLargeText = useCallback(
    (next: boolean) => {
      setLargeTextState(next);
      writePosStorage(`${storagePrefix}_large_text_v1`, next);
    },
    [storagePrefix]
  );

  const updateConfig = useCallback(
    (patch: Partial<StudioPosConfig>) => {
      setConfigState((prev) => {
        const next: StudioPosConfig = {
          ...prev,
          ...patch,
          tabLabels: patch.tabLabels ? { ...prev.tabLabels, ...patch.tabLabels } : prev.tabLabels,
        };
        writePosStorage(`${storagePrefix}_config_v1`, next);
        return next;
      });
    },
    [storagePrefix]
  );

  const updateTabLabel = useCallback(
    (tabId: string, label: string) => {
      setConfigState((prev) => {
        const next: StudioPosConfig = {
          ...prev,
          tabLabels: {
            ...prev.tabLabels,
            [tabId]: label,
          },
        };
        writePosStorage(`${storagePrefix}_config_v1`, next);
        return next;
      });
    },
    [storagePrefix]
  );

  const resetConfig = useCallback(() => {
    const fresh: StudioPosConfig = {
      ...defaultConfigRef.current,
      tabLabels: { ...defaultConfigRef.current.tabLabels },
    };
    setConfigState(fresh);
    writePosStorage(`${storagePrefix}_config_v1`, fresh);
    setThemeIdState(defaultTheme);
    writePosStorage(`${storagePrefix}_theme_v1`, defaultTheme);
    setLargeTextState(true);
    writePosStorage(`${storagePrefix}_large_text_v1`, true);
  }, [storagePrefix, defaultTheme]);

  const setPasscode = useCallback(
    (next: string) => {
      const cleaned = next.trim();
      if (!cleaned) return;
      setPasscodeState(cleaned);
      writePosStorage(`${storagePrefix}_passcode_v1`, cleaned);
    },
    [storagePrefix]
  );

  const openPasscodeOrEdit = useCallback(() => {
    setLeftDrawerOpen(false);
    setRightDrawerOpen(false);
    if (crudMode) {
      setCrudMode(false);
    } else {
      setPasscodeModalOpen(true);
    }
  }, [crudMode]);

  const exitCrudMode = useCallback(() => {
    setCrudMode(false);
  }, []);

  const verifyPasscode = useCallback(
    (input: string) => {
      if (input.trim() === passcode) {
        setCrudMode(true);
        setPasscodeModalOpen(false);
        return true;
      }
      return false;
    },
    [passcode]
  );

  return {
    themeId,
    activeTheme,
    setThemeId,
    cycleTheme,
    largeText,
    setLargeText,
    config,
    updateConfig,
    updateTabLabel,
    resetConfig,
    passcode,
    setPasscode,
    crudMode,
    openPasscodeOrEdit,
    exitCrudMode,
    leftDrawerOpen,
    setLeftDrawerOpen,
    rightDrawerOpen,
    setRightDrawerOpen,
    paletteOpen,
    setPaletteOpen,
    passcodeModalOpen,
    setPasscodeModalOpen,
    verifyPasscode,
  };
}

interface PosStyleTopBarProps {
  pos: StudioPosState;
  tabs: PosStyleTabItem[];
  statusBadge?: string;
}

export const PosStyleTopBar: React.FC<PosStyleTopBarProps> = ({ pos, tabs, statusBadge }) => {
  const {
    activeTheme,
    largeText,
    setLargeText,
    crudMode,
    config,
    setLeftDrawerOpen,
    setRightDrawerOpen,
  } = pos;

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip h-13 sm:h-14 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 select-none">
      {/* Left Cluster: Always-Visible 24-Color Theme Drawer + One-Tap Large Text Toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setLeftDrawerOpen(true)}
          aria-label="開啟 24 色多色主題與清晰大字設定選單"
          title="24 色多色主題・清晰大字設定"
          className="h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0 active:scale-95 transition-transform"
        >
          <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full border border-slate-400/70 shrink-0"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.canvasHex} 50%, ${activeTheme.cardHex} 50%)`,
            }}
          />
          <span className="text-xs font-extrabold whitespace-nowrap">
            <span className="sm:hidden">24色</span>
            <span className="hidden sm:inline lg:hidden">24色主題</span>
            <span className="hidden lg:inline">24色 · {activeTheme.label}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setLargeText(!largeText)}
          aria-label={largeText ? '關閉清晰大字模式' : '開啟清晰大字模式'}
          title={largeText ? '目前：清晰大字（點擊切回標準字）' : '點擊開啟清晰大字模式'}
          className={`h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 transition-all text-xs font-extrabold whitespace-nowrap ${
            largeText
              ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-sm'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-100'
          }`}
        >
          <Type className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">{largeText ? '清晰大字：開' : '清晰大字'}</span>
          <span className="md:hidden">{largeText ? '大字' : '標準'}</span>
        </button>
      </div>

      {/* Center: Compact Single-Row Large Clear Tabs (exact Breakfast POS cadence) */}
      <nav
        aria-label="主功能快速切換"
        className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-1 sm:gap-1.5 overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar py-1"
      >
        {tabs.map((tab) => {
          const displayLabel = config.tabLabels[tab.id]?.trim() || tab.defaultLabel;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              className={`relative min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-4 rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-95 ${
                largeText
                  ? 'text-[14px] sm:text-[15px] font-extrabold tracking-tight'
                  : 'text-xs sm:text-sm font-bold'
              } ${
                tab.active
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <span className="shrink-0">{tab.icon}</span>
              <span>{displayLabel}</span>
              {tab.badge !== undefined && tab.badge !== 0 && tab.badge !== '' && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-extrabold leading-none tabular-nums ${
                    tab.active
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right ☰: Full System Menu + Page Edit Mode */}
      <div className="flex items-center gap-1.5 shrink-0">
        {statusBadge && (
          <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono font-bold text-emerald-400 whitespace-nowrap">
            {statusBadge}
          </span>
        )}
        <button
          type="button"
          onClick={() => setRightDrawerOpen(true)}
          aria-label="開啟系統功能表與頁面修改模式"
          title="功能表・工具・頁面修改（密碼 8888）"
          className={`relative h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 transition-transform ${
            crudMode
              ? 'bg-amber-500 border-amber-400 text-slate-950 font-extrabold'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-100 font-bold'
          }`}
        >
          {crudMode ? (
            <Unlock className="w-4 h-4 shrink-0" />
          ) : (
            <Menu className="w-5 h-5 shrink-0" />
          )}
          <span className="hidden md:inline text-xs sm:text-sm whitespace-nowrap">
            {crudMode ? '修改中' : '選單'}
          </span>
        </button>
      </div>
    </header>
  );
};

interface PosStyleEditBannerProps {
  pos: StudioPosState;
  tabs: PosStyleTabItem[];
  enableExternalMeetField?: boolean;
  onApplyDefaultRoomTitle?: (nextTitle: string) => void;
}

export const PosStyleEditBanner: React.FC<PosStyleEditBannerProps> = ({
  pos,
  tabs,
  enableExternalMeetField = false,
  onApplyDefaultRoomTitle,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [newPasscodeDraft, setNewPasscodeDraft] = useState('');
  const [passcodeSavedMsg, setPasscodeSavedMsg] = useState<string | null>(null);

  if (!pos.crudMode) return null;

  return (
    <div className="border-b-2 border-amber-500/70 bg-amber-950/35 px-3 sm:px-4 py-2.5 shrink-0">
      <div className="max-w-7xl mx-auto space-y-3">
        {/* Top Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs sm:text-sm font-extrabold shrink-0">
              <Edit3 className="w-4 h-4" />
              <span>頁面修改模式</span>
            </span>
            <span className="text-xs sm:text-sm font-bold text-amber-200 truncate">
              直接修改標題、按鈕名稱、預設房名與 24 色主題（即時存檔）
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              {expanded ? '收合編輯區' : '展開編輯區'}
            </button>
            <button
              type="button"
              onClick={() => {
                pos.resetConfig();
                if (onApplyDefaultRoomTitle) {
                  onApplyDefaultRoomTitle(pos.config.defaultRoomTitle);
                }
              }}
              className="min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>還原預設</span>
            </button>
            <button
              type="button"
              onClick={pos.exitCrudMode}
              className="min-h-[38px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>存檔並返回正式頁面</span>
            </button>
          </div>
        </div>

        {/* Inline POS-Style Easy CRUD Form */}
        {expanded && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-3.5 sm:p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-slate-300">頁面主標題</span>
                <input
                  type="text"
                  value={pos.config.systemTitle}
                  onChange={(e) => pos.updateConfig({ systemTitle: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-bold text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-slate-300">副標題／迎賓提示</span>
                <input
                  type="text"
                  value={pos.config.subtitle}
                  onChange={(e) => pos.updateConfig({ subtitle: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-semibold text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-slate-300">預設會議／直播標題</span>
                <input
                  type="text"
                  value={pos.config.defaultRoomTitle}
                  onChange={(e) => {
                    pos.updateConfig({ defaultRoomTitle: e.target.value });
                    if (onApplyDefaultRoomTitle) {
                      onApplyDefaultRoomTitle(e.target.value);
                    }
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-bold text-slate-100"
                />
              </label>
            </div>

            {/* Editable Top Navigation Tab Labels */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-slate-300">
                頂部大字按鈕名稱自訂（共 {tabs.length} 個）
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {tabs.map((tab) => (
                  <input
                    key={tab.id}
                    type="text"
                    value={pos.config.tabLabels[tab.id] ?? tab.defaultLabel}
                    onChange={(e) => pos.updateTabLabel(tab.id, e.target.value)}
                    placeholder={tab.defaultLabel}
                    aria-label={`自訂按鈕名稱：${tab.defaultLabel}`}
                    className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm font-bold text-slate-100"
                  />
                ))}
              </div>
            </div>

            {/* Optional Google Meet / Zoom Quick Link Binding (Boardroom) */}
            {enableExternalMeetField && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" />
                    <span>固定 Google Meet / Zoom 會議室網址（選填）</span>
                  </span>
                  <input
                    type="url"
                    value={pos.config.externalMeetUrl || ''}
                    onChange={(e) => pos.updateConfig({ externalMeetUrl: e.target.value })}
                    placeholder="例：https://meet.google.com/abc-defg-hij 或 Zoom 會議連結"
                    className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-emerald-500/40 focus:border-emerald-400 focus:outline-none text-sm font-mono text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-extrabold text-slate-300">按鈕顯示文字</span>
                  <input
                    type="text"
                    value={pos.config.externalMeetLabel || '進入 Google Meet / Zoom'}
                    onChange={(e) => pos.updateConfig({ externalMeetLabel: e.target.value })}
                    placeholder="進入 Google Meet / Zoom"
                    className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm font-bold text-slate-100"
                  />
                </label>
              </div>
            )}

            {/* Passcode Update & Quick Large Text Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-300 inline-flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  修改解鎖密碼：
                </span>
                <input
                  type="password"
                  value={newPasscodeDraft}
                  onChange={(e) => setNewPasscodeDraft(e.target.value)}
                  placeholder="輸入新密碼（目前預設 8888）"
                  className="h-10 w-52 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-slate-100"
                />
                <button
                  type="button"
                  disabled={!newPasscodeDraft.trim()}
                  onClick={() => {
                    pos.setPasscode(newPasscodeDraft);
                    setNewPasscodeDraft('');
                    setPasscodeSavedMsg('已更新密碼');
                    window.setTimeout(() => setPasscodeSavedMsg(null), 2500);
                  }}
                  className="h-10 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  更新密碼
                </button>
                {passcodeSavedMsg && (
                  <span className="text-xs font-bold text-emerald-400">{passcodeSavedMsg}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => pos.setLargeText(!pos.largeText)}
                className={`h-10 px-3.5 rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  pos.largeText
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-200'
                }`}
              >
                <Type className="w-4 h-4" />
                <span>清晰大字模式：{pos.largeText ? '開啟' : '標準'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface PosStyleDrawersAndModalsProps {
  pos: StudioPosState;
  tabs: PosStyleTabItem[];
  extraActions?: PosStyleExtraAction[];
  onExitSystem?: () => void;
  exitSystemLabel?: string;
}

export const PosStyleDrawersAndModals: React.FC<PosStyleDrawersAndModalsProps> = ({
  pos,
  tabs,
  extraActions = [],
  onExitSystem,
  exitSystemLabel = '返回主系統',
}) => {
  const [passInput, setPassInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passError, setPassError] = useState(false);

  const darkThemes = useMemo(() => BREAKFAST_POS_THEMES.filter((t) => !t.isLight), []);
  const lightThemes = useMemo(() => BREAKFAST_POS_THEMES.filter((t) => t.isLight), []);

  useEffect(() => {
    if (!pos.passcodeModalOpen) {
      setPassInput('');
      setPassError(false);
      setShowPass(false);
    }
  }, [pos.passcodeModalOpen]);

  const handlePassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = pos.verifyPasscode(passInput);
    if (!ok) {
      setPassError(true);
    }
  };

  const getToneClass = (tone?: PosStyleExtraAction['tone']) => {
    switch (tone) {
      case 'emerald':
        return 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/45 text-emerald-300';
      case 'amber':
        return 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/45 text-amber-300';
      case 'rose':
        return 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/45 text-rose-300';
      case 'indigo':
        return 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/45 text-indigo-300';
      default:
        return 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-100';
    }
  };

  return (
    <>
      {/* 1. LEFT DRAWER: 24-Color Theme & Large Text Switcher */}
      {pos.leftDrawerOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex"
          onClick={() => pos.setLeftDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[88vw] max-w-sm h-[100dvh] max-h-full bg-slate-950 border-r border-slate-800 flex flex-col shadow-2xl"
          >
            <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-base font-extrabold text-slate-100 truncate">
                    24 色多色主題・清晰大字
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    目前：{pos.activeTheme.label}（{pos.activeTheme.isLight ? '明亮淺色' : '護眼深色'}）
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => pos.setLeftDrawerOpen(false)}
                aria-label="關閉外觀選單"
                className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 bf-scroll-y">
              {/* Large Text Quick Toggle */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                      <Type className="w-4 h-4 text-emerald-400" />
                      <span>清晰大字順手模式</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      放大按鈕與字體，手機與桌機點擊更直覺不費眼
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => pos.setLargeText(!pos.largeText)}
                    className={`min-h-[42px] px-4 rounded-xl text-sm font-extrabold cursor-pointer shrink-0 transition-colors ${
                      pos.largeText
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {pos.largeText ? '已開啟' : '標準字'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    pos.setPaletteOpen((v) => !v);
                    pos.setLeftDrawerOpen(false);
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-amber-400" />
                  <span>{pos.paletteOpen ? '隱藏右下角懸浮調色盤' : '開啟右下角懸浮調色盤（滾輪速換）'}</span>
                </button>
              </div>

              {/* 12 Dark Themes */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-400 flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  <span>12 款質感深色主題</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {darkThemes.map((t) => {
                    const active = pos.themeId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => pos.setThemeId(t.id)}
                        className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-slate-100 ring-1 ring-emerald-400'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-lg border border-slate-500/60 shrink-0 shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${t.canvasHex} 50%, ${t.cardHex} 50%)`,
                          }}
                        />
                        <span className="text-xs sm:text-sm font-bold truncate flex-1">{t.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 12 Light Themes */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-400 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>12 款清爽明亮淺色主題</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {lightThemes.map((t) => {
                    const active = pos.themeId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => pos.setThemeId(t.id)}
                        className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-slate-100 ring-1 ring-emerald-400'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-lg border border-slate-500/60 shrink-0 shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${t.canvasHex} 50%, ${t.cardHex} 50%)`,
                          }}
                        />
                        <span className="text-xs sm:text-sm font-bold truncate flex-1">{t.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-800">
              <button
                type="button"
                onClick={pos.openPasscodeOrEdit}
                className="w-full min-h-[48px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
              >
                {pos.crudMode ? <Save className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                <span>{pos.crudMode ? '存檔並結束修改模式' : '進入頁面修改模式（密碼 8888）'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* 2. RIGHT DRAWER: System Navigation, Tools, Page Edit Mode, Exit */}
      {pos.rightDrawerOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex justify-end"
          onClick={() => pos.setRightDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[88vw] max-w-sm h-[100dvh] max-h-full bg-slate-950 border-l border-slate-800 flex flex-col shadow-2xl"
          >
            <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-100 truncate">
                  {pos.config.systemTitle}
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">{pos.config.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => pos.setRightDrawerOpen(false)}
                aria-label="關閉功能選單"
                className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 bf-scroll-y">
              {/* Quick Page Navigation */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-400">快速切換畫面</div>
                <div className="grid grid-cols-1 gap-2">
                  {tabs.map((tab) => {
                    const label = pos.config.tabLabels[tab.id]?.trim() || tab.defaultLabel;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          tab.onClick();
                          pos.setRightDrawerOpen(false);
                        }}
                        className={`min-h-[48px] px-4 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          tab.active
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-extrabold'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-100 font-bold'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 text-sm">
                          {tab.icon}
                          <span>{label}</span>
                        </span>
                        {tab.badge !== undefined && tab.badge !== 0 && tab.badge !== '' && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${
                              tab.active
                                ? 'bg-slate-950/20 text-slate-950'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Page Edit Mode & Theme Shortcut */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-400">版面外觀與頁面修改</div>
                <button
                  type="button"
                  onClick={pos.openPasscodeOrEdit}
                  className={`w-full min-h-[50px] px-4 rounded-xl border flex items-center justify-between gap-2 cursor-pointer font-extrabold text-sm ${
                    pos.crudMode
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {pos.crudMode ? <Save className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                    <span>{pos.crudMode ? '存檔並返回正式頁面' : '頁面修改模式（密碼解鎖）'}</span>
                  </span>
                  <span className="text-xs opacity-80">{pos.crudMode ? '進行中' : '8888'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    pos.setRightDrawerOpen(false);
                    pos.setLeftDrawerOpen(true);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 text-sm font-bold flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Palette className="w-5 h-5 text-emerald-400" />
                    <span>切換 24 色主題與清晰大字</span>
                  </span>
                  <span className="text-xs text-slate-400">{pos.activeTheme.label}</span>
                </button>
              </div>

              {/* Extra Domain Tools */}
              {extraActions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-400">專屬工具與快捷設定</div>
                  <div className="space-y-2">
                    {extraActions.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          pos.setRightDrawerOpen(false);
                          act.onClick();
                        }}
                        className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${getToneClass(
                          act.tone
                        )}`}
                      >
                        <span className="shrink-0">{act.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-extrabold truncate">{act.label}</div>
                          {act.desc && (
                            <div className="text-xs opacity-75 truncate">{act.desc}</div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {onExitSystem && (
              <div className="p-3.5 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    pos.setRightDrawerOpen(false);
                    onExitSystem();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{exitSystemLabel}</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* 3. PASSCODE UNLOCK MODAL (Default: 8888) */}
      {pos.passcodeModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => pos.setPasscodeModalOpen(false)}
        >
          <form
            onSubmit={handlePassSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-100">
                    解鎖頁面修改模式
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    輸入管理密碼以自訂標題、按鈕與主題（預設 8888）
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => pos.setPasscodeModalOpen(false)}
                aria-label="關閉密碼視窗"
                className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                value={passInput}
                onChange={(e) => {
                  setPassInput(e.target.value);
                  setPassError(false);
                }}
                placeholder="請輸入密碼（預設 8888）"
                className="w-full h-12 pl-4 pr-12 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-base font-mono font-bold text-slate-100 tracking-widest"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? '隱藏密碼' : '顯示密碼'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {passError && (
              <div className="text-xs font-bold text-rose-400">
                密碼不正確，請再試一次（預設密碼為 8888）。
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => pos.setPasscodeModalOpen(false)}
                className="min-h-[46px] rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-bold cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold cursor-pointer shadow"
              >
                解鎖編輯
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. FLOATING BOTTOM-RIGHT 24-COLOR QUICK SWITCHER DOCK (visible in Edit Mode or toggled) */}
      {(pos.crudMode || pos.paletteOpen) && (
        <div
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > 4) {
              pos.cycleTheme(e.deltaY > 0 ? 1 : -1);
            }
          }}
          className="fixed bottom-4 right-4 z-[80] w-64 sm:w-72 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-700 shadow-2xl p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-extrabold text-slate-100 truncate">
                24 色速換 · {pos.activeTheme.label}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => pos.cycleTheme(-1)}
                aria-label="上一個主題顏色"
                className="w-7 h-7 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => pos.cycleTheme(1)}
                aria-label="下一個主題顏色"
                className="w-7 h-7 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => pos.setPaletteOpen(false)}
                aria-label="收合懸浮調色盤"
                className="w-7 h-7 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1.5">
            {BREAKFAST_POS_THEMES.map((t) => {
              const active = pos.themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={`${t.label}（${t.isLight ? '淺色' : '深色'}）`}
                  aria-label={`切換主題：${t.label}`}
                  onClick={() => pos.setThemeId(t.id)}
                  className={`w-6 h-6 rounded-lg border cursor-pointer transition-transform hover:scale-110 ${
                    active ? 'ring-2 ring-emerald-400 border-white scale-110' : 'border-slate-500/60'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${t.canvasHex} 50%, ${t.cardHex} 50%)`,
                  }}
                />
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400 text-center">
            滑鼠滾輪或左右鍵可瞬間預覽 24 款配色
          </div>
        </div>
      )}
    </>
  );
};
