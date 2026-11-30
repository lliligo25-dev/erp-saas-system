/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FontPreferences } from '../services/fontPreferences';

export type ViewportMode = 'desktop' | 'tablet' | 'laptop' | 'mobile' | 'fullscreen';

interface ViewportToolbarProps {
  mode: ViewportMode;
  isNativeFullscreen: boolean;
  onSelectMode: (mode: ViewportMode) => void;
  fontPrefs: FontPreferences;
  onChangeFontPrefs: (next: FontPreferences) => void;
  onOpenShareModal?: () => void;
  onOpenDeployModal?: () => void;
  onOpenBreakfastSystem?: () => void;
}

/**
 * 全裝置比照手機模式：隱藏上方固定「版面預覽」長條區塊，
 * 統一收納於左上角「三條線（≡）」功能設定抽屜（MobileSettingsDrawer）。
 */
export const ViewportToolbar: React.FC<ViewportToolbarProps> = () => {
  return null;
};
