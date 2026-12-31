/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ScrollbarAgePresetKey = 'youth' | 'middle' | 'comfort' | 'senior';

export type ScrollbarColorPresetKey =
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'slate'
  | 'high_contrast'
  | 'custom';

export interface ScrollbarSizePreset {
  key: ScrollbarAgePresetKey;
  label: string;
  shortLabel: string;
  sizePx: number;
  desc: string;
}

export interface ScrollbarColorPreset {
  key: Exclude<ScrollbarColorPresetKey, 'custom'>;
  label: string;
  thumbColor: string;
  thumbHoverColor: string;
  trackColor: string;
}

export interface ScrollbarPreferences {
  sizePx: number;
  colorKey: ScrollbarColorPresetKey;
  thumbColor: string;
  thumbHoverColor: string;
  trackColor: string;
}

export const SCROLLBAR_SIZE_PRESETS: ScrollbarSizePreset[] = [
  {
    key: 'youth',
    label: '青年精簡',
    shortLabel: '青年 8px',
    sizePx: 8,
    desc: '細緻俐落不佔版面',
  },
  {
    key: 'middle',
    label: '中年標準',
    shortLabel: '中年 12px',
    sizePx: 12,
    desc: '好點好拉最均衡',
  },
  {
    key: 'comfort',
    label: '加寬舒適',
    shortLabel: '舒適 16px',
    sizePx: 16,
    desc: '醒目寬版防誤觸',
  },
  {
    key: 'senior',
    label: '樂齡超大',
    shortLabel: '長輩 22px',
    sizePx: 22,
    desc: '特寬護眼最好拖曳',
  },
];

export const SCROLLBAR_COLOR_PRESETS: ScrollbarColorPreset[] = [
  {
    key: 'emerald',
    label: '翡翠綠',
    thumbColor: '#059669',
    thumbHoverColor: '#047857',
    trackColor: 'rgba(5, 150, 105, 0.16)',
  },
  {
    key: 'sky',
    label: '海洋藍',
    thumbColor: '#0284c7',
    thumbHoverColor: '#0369a1',
    trackColor: 'rgba(2, 132, 199, 0.16)',
  },
  {
    key: 'amber',
    label: '暖陽琥珀',
    thumbColor: '#d97706',
    thumbHoverColor: '#b45309',
    trackColor: 'rgba(217, 119, 6, 0.18)',
  },
  {
    key: 'rose',
    label: '珊瑚紅',
    thumbColor: '#e11d48',
    thumbHoverColor: '#be123c',
    trackColor: 'rgba(225, 29, 72, 0.16)',
  },
  {
    key: 'indigo',
    label: '皇家紫藍',
    thumbColor: '#4f46e5',
    thumbHoverColor: '#4338ca',
    trackColor: 'rgba(79, 70, 229, 0.16)',
  },
  {
    key: 'slate',
    label: '經典深灰',
    thumbColor: '#64748b',
    thumbHoverColor: '#475569',
    trackColor: 'rgba(100, 116, 139, 0.18)',
  },
  {
    key: 'high_contrast',
    label: '黑黃高對比',
    thumbColor: '#facc15',
    thumbHoverColor: '#eab308',
    trackColor: '#1e293b',
  },
];

export const DEFAULT_SCROLLBAR_PREFERENCES: ScrollbarPreferences = {
  sizePx: 12,
  colorKey: 'emerald',
  thumbColor: '#059669',
  thumbHoverColor: '#047857',
  trackColor: 'rgba(5, 150, 105, 0.16)',
};

const SCROLLBAR_PREF_STORAGE_KEY = 'ais_scrollbar_preferences_v1';
export const SCROLLBAR_UPDATED_EVENT = 'ais-scrollbar-updated';

function hexToSoftTrack(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.2)`;
  }
  return 'rgba(100, 116, 139, 0.2)';
}

function darkenHex(hex: string, ratio = 0.16): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - ratio)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - ratio)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - ratio)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function buildCustomScrollbarColorPrefs(
  current: ScrollbarPreferences,
  hexColor: string
): ScrollbarPreferences {
  return {
    ...current,
    colorKey: 'custom',
    thumbColor: hexColor,
    thumbHoverColor: darkenHex(hexColor, 0.18),
    trackColor: hexToSoftTrack(hexColor),
  };
}

export function loadScrollbarPreferences(): ScrollbarPreferences {
  try {
    const raw = localStorage.getItem(SCROLLBAR_PREF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ScrollbarPreferences>;
      const sizePx =
        typeof parsed.sizePx === 'number' && parsed.sizePx >= 6 && parsed.sizePx <= 26
          ? Math.round(parsed.sizePx)
          : DEFAULT_SCROLLBAR_PREFERENCES.sizePx;
      const colorKey = parsed.colorKey || 'emerald';
      if (colorKey !== 'custom') {
        const preset = SCROLLBAR_COLOR_PRESETS.find((c) => c.key === colorKey);
        if (preset) {
          return {
            sizePx,
            colorKey: preset.key,
            thumbColor: preset.thumbColor,
            thumbHoverColor: preset.thumbHoverColor,
            trackColor: preset.trackColor,
          };
        }
      }
      if (typeof parsed.thumbColor === 'string' && parsed.thumbColor.startsWith('#')) {
        return {
          sizePx,
          colorKey: 'custom',
          thumbColor: parsed.thumbColor,
          thumbHoverColor: parsed.thumbHoverColor || darkenHex(parsed.thumbColor, 0.18),
          trackColor: parsed.trackColor || hexToSoftTrack(parsed.thumbColor),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SCROLLBAR_PREFERENCES };
}

export function saveScrollbarPreferences(prefs: ScrollbarPreferences) {
  try {
    localStorage.setItem(SCROLLBAR_PREF_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  applyScrollbarPreferencesToDocument(prefs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SCROLLBAR_UPDATED_EVENT, { detail: prefs }));
  }
}

export function applyScrollbarPreferencesToDocument(prefs: ScrollbarPreferences) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const clampedSize = Math.min(26, Math.max(6, Math.round(prefs.sizePx)));
  const radius = Math.max(4, Math.round(clampedSize / 2));
  root.style.setProperty('--ais-scrollbar-size', `${clampedSize}px`);
  root.style.setProperty('--ais-scrollbar-thumb', prefs.thumbColor);
  root.style.setProperty('--ais-scrollbar-thumb-hover', prefs.thumbHoverColor);
  root.style.setProperty('--ais-scrollbar-track', prefs.trackColor);
  root.style.setProperty('--ais-scrollbar-radius', `${radius}px`);
  root.style.setProperty('--ais-scrollbar-moz-width', clampedSize <= 10 ? 'thin' : 'auto');
}

const MOBILE_HIDE_DESC_STORAGE_KEY = 'ais_mobile_hide_descriptions_v1';
export const MOBILE_HIDE_DESC_UPDATED_EVENT = 'ais-mobile-hide-desc-updated';

/**
 * 手機版樂齡清晰模式：預設開啟（true），在手機螢幕與手機模擬版自動隱藏所有冗長說明文字、提示段落與政策說明卡，
 * 只保留清晰大字標題、照片圖卡、輸入欄位與主要操作按鈕。
 */
export function loadMobileHideDescriptions(): boolean {
  try {
    const raw = localStorage.getItem(MOBILE_HIDE_DESC_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function applyMobileHideDescriptionsToDocument(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.mobileHideDesc = enabled ? 'on' : 'off';
}

export function saveMobileHideDescriptions(enabled: boolean): void {
  try {
    localStorage.setItem(MOBILE_HIDE_DESC_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  applyMobileHideDescriptionsToDocument(enabled);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<boolean>(MOBILE_HIDE_DESC_UPDATED_EVENT, { detail: enabled })
    );
  }
}

