/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import type { BreakfastPosMasterSnapshot } from '../../src/services/breakfastPosEngine.ts';
import {
  BREAKFAST_POS_THEMES,
  DEFAULT_POS_CUSTOM_TEXTS,
} from '../../src/services/breakfastPosEngine.ts';

const RUNTIME_DIR_NAME = '.erp-server-data';
const RUNTIME_FILE_NAME = 'breakfast-pos-master-default.json';
const SOURCE_BAKED_REL_PATH = 'src/data/breakfastPosMasterDefault.ts';

const VALID_THEME_IDS = new Set<string>(BREAKFAST_POS_THEMES.map((t) => t.id));

function sanitizeStringArray(raw: unknown, maxItems = 200, maxLen = 80): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed || out.includes(trimmed)) continue;
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeBreakfastMasterSnapshot(
  raw: unknown
): { ok: true; snapshot: BreakfastPosMasterSnapshot } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '無效的早餐店初始資料格式' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.menu) || obj.menu.length === 0) {
    return { ok: false, error: '菜單品項不可為空，無法取代開機初始值' };
  }

  const now = new Date().toISOString();
  const shopName =
    typeof obj.shopName === 'string' && obj.shopName.trim()
      ? obj.shopName.trim().slice(0, 80)
      : '晨光手作早餐店';

  const rawTexts = (obj.customTexts && typeof obj.customTexts === 'object'
    ? obj.customTexts
    : {}) as Record<string, unknown>;
  const pickText = (key: keyof typeof DEFAULT_POS_CUSTOM_TEXTS) =>
    typeof rawTexts[key] === 'string' && (rawTexts[key] as string).trim()
      ? (rawTexts[key] as string).trim().slice(0, 120)
      : DEFAULT_POS_CUSTOM_TEXTS[key];

  const customTexts = {
    systemTitle: pickText('systemTitle'),
    orderBannerTitle: pickText('orderBannerTitle'),
    orderBannerHint: pickText('orderBannerHint'),
    receiptSubtitle: pickText('receiptSubtitle'),
    tabPos: pickText('tabPos'),
    tabKitchen: pickText('tabKitchen'),
    tabCheckout: pickText('tabCheckout'),
    tabInventory: pickText('tabInventory'),
    tabPlans: pickText('tabPlans'),
  };

  const bgTheme =
    typeof obj.bgTheme === 'string' && VALID_THEME_IDS.has(obj.bgTheme)
      ? (obj.bgTheme as BreakfastPosMasterSnapshot['bgTheme'])
      : 'midnight';

  const menu = obj.menu.slice(0, 400).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const m = item as Record<string, unknown>;
    const id = typeof m.id === 'string' && m.id.trim() ? m.id.trim().slice(0, 64) : '';
    const name = typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 80) : '';
    if (!id || !name) return [];
    const category =
      typeof m.category === 'string' && m.category.trim() ? m.category.trim().slice(0, 40) : '其他';
    const price = Math.max(0, Math.round(Number(m.price) || 0));
    const station: 'GRILL' | 'DRINK' = m.station === 'DRINK' ? 'DRINK' : 'GRILL';
    const available = m.available !== false;
    const imageUrl =
      typeof m.imageUrl === 'string' && m.imageUrl.trim() ? m.imageUrl.trim() : undefined;
    const allowedModifiers = Array.isArray(m.allowedModifiers)
      ? sanitizeStringArray(m.allowedModifiers, 120, 60)
      : undefined;
    const bom = Array.isArray(m.bom)
      ? m.bom.slice(0, 30).flatMap((b) => {
          if (!b || typeof b !== 'object') return [];
          const rec = b as Record<string, unknown>;
          const ingredientId =
            typeof rec.ingredientId === 'string' ? rec.ingredientId.trim().slice(0, 64) : '';
          const qty = Number(rec.qty);
          if (!ingredientId || !Number.isFinite(qty) || qty <= 0) return [];
          return [{ ingredientId, qty }];
        })
      : [];
    return [
      {
        id,
        category,
        name,
        price,
        station,
        available,
        ...(imageUrl ? { imageUrl } : {}),
        ...(allowedModifiers !== undefined ? { allowedModifiers } : {}),
        bom,
      },
    ];
  });

  if (menu.length === 0) {
    return { ok: false, error: '找不到有效的菜單品項資料' };
  }

  const ingredients = Array.isArray(obj.ingredients)
    ? obj.ingredients.slice(0, 400).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const ing = item as Record<string, unknown>;
        const id = typeof ing.id === 'string' && ing.id.trim() ? ing.id.trim().slice(0, 64) : '';
        const name =
          typeof ing.name === 'string' && ing.name.trim() ? ing.name.trim().slice(0, 80) : '';
        if (!id || !name) return [];
        return [
          {
            id,
            sku:
              typeof ing.sku === 'string' && ing.sku.trim()
                ? ing.sku.trim().slice(0, 40)
                : id,
            name,
            category:
              typeof ing.category === 'string' && ing.category.trim()
                ? ing.category.trim().slice(0, 40)
                : '主食麵粉',
            unit:
              typeof ing.unit === 'string' && ing.unit.trim()
                ? ing.unit.trim().slice(0, 16)
                : '份',
            stock: Math.max(0, Number(ing.stock) || 0),
            safetyStock: Math.max(0, Number(ing.safetyStock) || 0),
            unitCost: Math.max(0, Number(ing.unitCost) || 0),
            supplier:
              typeof ing.supplier === 'string' && ing.supplier.trim()
                ? ing.supplier.trim().slice(0, 60)
                : '大發早點食材行',
            updatedAt:
              typeof ing.updatedAt === 'string' && ing.updatedAt.trim()
                ? ing.updatedAt.trim()
                : now,
          },
        ];
      })
    : [];

  const modifiers = Array.isArray(obj.modifiers)
    ? obj.modifiers.slice(0, 200).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const mod = item as Record<string, unknown>;
        const label =
          typeof mod.label === 'string' && mod.label.trim() ? mod.label.trim().slice(0, 60) : '';
        if (!label) return [];
        return [
          {
            label,
            extra: Math.max(0, Math.round(Number(mod.extra) || 0)),
            enabled: mod.enabled !== false,
          },
        ];
      })
    : [];

  const snapshot: BreakfastPosMasterSnapshot = {
    version: now,
    updatedAt: now,
    shopName,
    customTexts,
    bgTheme,
    menu,
    ingredients,
    menuCategories: sanitizeStringArray(obj.menuCategories, 80, 40),
    modifiers,
    tables: sanitizeStringArray(obj.tables, 120, 40),
    ingCategories: sanitizeStringArray(obj.ingCategories, 60, 40),
    suppliers: sanitizeStringArray(obj.suppliers, 100, 60),
    units: sanitizeStringArray(obj.units, 60, 20),
    mobilePhotoCols: obj.mobilePhotoCols === 1 ? 1 : 2,
  };

  return { ok: true, snapshot };
}

export function renderBreakfastMasterDefaultTs(
  snapshot: BreakfastPosMasterSnapshot | null
): string {
  return `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BreakfastPosMasterSnapshot } from '../services/breakfastPosEngine.ts';

/**
 * 總部發布的「早餐店 POS 開機初始值」主樣本（由總部管理員一鍵取代初始值時自動寫入）。
 * 當會員購買開機或匯出獨立早餐店 POS 專案時，若為 null 則使用內建預設值；若已發布則直接以此畫面作為初始開機畫面。
 */
export const BREAKFAST_POS_MASTER_DEFAULT: BreakfastPosMasterSnapshot | null = ${
    snapshot ? JSON.stringify(snapshot, null, 2) : 'null'
  };
`;
}

export function loadBreakfastMasterTemplate(
  rootDir = process.cwd()
): BreakfastPosMasterSnapshot | null {
  const runtimePath = path.join(rootDir, RUNTIME_DIR_NAME, RUNTIME_FILE_NAME);
  try {
    if (fs.existsSync(runtimePath)) {
      const parsed = JSON.parse(fs.readFileSync(runtimePath, 'utf8'));
      const check = sanitizeBreakfastMasterSnapshot(parsed);
      if (check.ok) {
        return {
          ...check.snapshot,
          version:
            typeof parsed?.version === 'string' && parsed.version
              ? parsed.version
              : check.snapshot.version,
          updatedAt:
            typeof parsed?.updatedAt === 'string' && parsed.updatedAt
              ? parsed.updatedAt
              : check.snapshot.updatedAt,
        };
      }
    }
  } catch {
    // fallback to null
  }
  return null;
}

export function saveBreakfastMasterTemplate(
  raw: unknown,
  rootDir = process.cwd()
):
  | { ok: true; snapshot: BreakfastPosMasterSnapshot; bakedToSource: boolean }
  | { ok: false; error: string } {
  const check = sanitizeBreakfastMasterSnapshot(raw);
  if (!check.ok) return check;

  const runtimeDir = path.join(rootDir, RUNTIME_DIR_NAME);
  const runtimePath = path.join(runtimeDir, RUNTIME_FILE_NAME);
  fs.mkdirSync(runtimeDir, { recursive: true });
  fs.writeFileSync(runtimePath, JSON.stringify(check.snapshot, null, 2), 'utf8');

  let bakedToSource = false;
  try {
    const sourcePath = path.join(rootDir, SOURCE_BAKED_REL_PATH);
    fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
    fs.writeFileSync(sourcePath, renderBreakfastMasterDefaultTs(check.snapshot), 'utf8');
    bakedToSource = true;
  } catch {
    // read-only container filesystem in some hosted environments; runtime store still serves live default
  }

  return { ok: true, snapshot: check.snapshot, bakedToSource };
}
