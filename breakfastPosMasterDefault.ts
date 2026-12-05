/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BreakfastPosMasterSnapshot } from '../services/breakfastPosEngine.ts';

/**
 * 總部發布的「早餐店 POS 開機初始值」主樣本（由總部管理員一鍵取代初始值時自動寫入）。
 * 當會員購買開機或匯出獨立早餐店 POS 專案時，若為 null 則使用內建預設值；若已發布則直接以此畫面作為初始開機畫面。
 */
export const BREAKFAST_POS_MASTER_DEFAULT: BreakfastPosMasterSnapshot | null = null;
