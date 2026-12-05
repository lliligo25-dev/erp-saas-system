/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Copy,
  Download,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BreakfastIngredient,
  POS_STORAGE_KEYS,
  StockMovementRecord,
  StockMovementType,
  exportPosCsvDownload,
  getInitialPosIngCategories,
  getInitialPosSuppliers,
  getInitialPosUnits,
  loadEditableStringList,
  writePosStorage,
} from '../services/breakfastPosEngine';
import { EditableSelect } from './EditableSelect';

interface BreakfastPosInventoryTabProps {
  shopName: string;
  crudMode?: boolean;
  ingredients: BreakfastIngredient[];
  movements: StockMovementRecord[];
  onPurchaseStockIn: (params: {
    ingredientId: string;
    qty: number;
    unitCost: number;
    supplier: string;
    note: string;
  }) => void;
  onAdjustOrWasteStock: (params: {
    ingredientId: string;
    mode: 'WASTE_OUT' | 'AUDIT_ADJUST';
    qtyOrNewStock: number;
    note: string;
  }) => void;
  onAddIngredient: (
    ing: Omit<BreakfastIngredient, 'id' | 'updatedAt'>
  ) => BreakfastIngredient | void;
  onUpdateIngredient?: (
    id: string,
    patch: Partial<Omit<BreakfastIngredient, 'id' | 'updatedAt'>>
  ) => void;
  onDeleteIngredient?: (id: string) => void;
  onRenameIngredient?: (ingredientId: string, newName: string) => void;
  onRenameIngredientField?: (
    field: 'category' | 'supplier' | 'unit',
    oldVal: string,
    newVal: string
  ) => void;
}

const MOVEMENT_LABELS: Record<StockMovementType, { label: string; color: string }> = {
  PURCHASE_IN: { label: '進貨入庫', color: 'text-emerald-400' },
  POS_SALE_OUT: { label: 'POS 銷售扣料', color: 'text-sky-400' },
  VOID_RESTOCK: { label: '退單回補', color: 'text-indigo-300' },
  WASTE_OUT: { label: '報廢耗損', color: 'text-rose-400' },
  AUDIT_ADJUST: { label: '盤點校正', color: 'text-amber-300' },
};

export const BreakfastPosInventoryTab: React.FC<BreakfastPosInventoryTabProps> = ({
  shopName,
  crudMode = false,
  ingredients,
  movements,
  onPurchaseStockIn,
  onAdjustOrWasteStock,
  onAddIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onRenameIngredient,
  onRenameIngredientField,
}) => {
  const [catFilter, setCatFilter] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [movementFilter, setMovementFilter] = useState<'ALL' | StockMovementType>('ALL');
  const [copiedRestock, setCopiedRestock] = useState(false);

  // User-editable dropdown lists (add + modify + delete, persisted in localStorage)
  const [ingCategories, setIngCategories] = useState<string[]>(() =>
    loadEditableStringList(
      POS_STORAGE_KEYS.ING_CATEGORIES_LIST,
      POS_STORAGE_KEYS.CUSTOM_ING_CATEGORIES,
      getInitialPosIngCategories()
    )
  );
  const [suppliersList, setSuppliersList] = useState<string[]>(() => {
    const baseSuppliers = Array.from(
      new Set(ingredients.map((i) => i.supplier).filter(Boolean))
    );
    return loadEditableStringList(
      POS_STORAGE_KEYS.SUPPLIERS_LIST,
      POS_STORAGE_KEYS.CUSTOM_SUPPLIERS,
      getInitialPosSuppliers(baseSuppliers.length > 0 ? baseSuppliers : ['大發早點食材行'])
    );
  });
  const [unitsList, setUnitsList] = useState<string[]>(() =>
    loadEditableStringList(
      POS_STORAGE_KEYS.UNITS_LIST,
      POS_STORAGE_KEYS.CUSTOM_UNITS,
      getInitialPosUnits()
    )
  );

  const allIngCategories = useMemo(() => {
    const merged = [...ingCategories];
    ingredients.forEach((i) => {
      if (i.category && !merged.includes(i.category)) merged.push(i.category);
    });
    return Array.from(new Set(merged));
  }, [ingCategories, ingredients]);

  const allSuppliers = useMemo(() => {
    const merged = [...suppliersList];
    ingredients.forEach((i) => {
      if (i.supplier && !merged.includes(i.supplier)) merged.push(i.supplier);
    });
    if (merged.length === 0) merged.push('大發早點食材行');
    return Array.from(new Set(merged));
  }, [ingredients, suppliersList]);

  const allUnits = useMemo(() => {
    const merged = [...unitsList];
    ingredients.forEach((i) => {
      if (i.unit && !merged.includes(i.unit)) merged.push(i.unit);
    });
    return Array.from(new Set(merged));
  }, [ingredients, unitsList]);

  // Stock-In Purchase Form State
  const [purchaseIngId, setPurchaseIngId] = useState<string>(ingredients[0]?.id || 'ING-01');
  const [purchaseQty, setPurchaseQty] = useState<string>('50');
  const [purchaseUnitCost, setPurchaseUnitCost] = useState<string>(
    String(ingredients[0]?.unitCost || 6)
  );
  const [purchaseSupplier, setPurchaseSupplier] = useState<string>(
    ingredients[0]?.supplier || '大發早點食材行'
  );
  const [purchaseNote, setPurchaseNote] = useState<string>('');

  // Waste / Audit Form State
  const [adjustIngId, setAdjustIngId] = useState<string>(ingredients[0]?.id || 'ING-01');
  const [adjustMode, setAdjustMode] = useState<'WASTE_OUT' | 'AUDIT_ADJUST'>('WASTE_OUT');
  const [adjustVal, setAdjustVal] = useState<string>('2');
  const [adjustNote, setAdjustNote] = useState<string>('');

  // New Ingredient Form Toggle & Inline Row Edit State (only active in CRUD Mode)
  const [showNewIngForm, setShowNewIngForm] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<string>('主食麵粉');
  const [newUnit, setNewUnit] = useState('包');
  const [newStock, setNewStock] = useState('30');
  const [newSafety, setNewSafety] = useState('10');
  const [newCost, setNewCost] = useState('25');
  const [newSupplier, setNewSupplier] = useState('大發早點食材行');

  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [editIngName, setEditIngName] = useState('');
  const [editIngCat, setEditIngCat] = useState('');
  const [editIngSupplier, setEditIngSupplier] = useState('');
  const [editIngUnit, setEditIngUnit] = useState('');
  const [editIngSafety, setEditIngSafety] = useState('10');
  const [editIngCost, setEditIngCost] = useState('10');

  useEffect(() => {
    if (!crudMode) {
      setShowNewIngForm(false);
      setEditingIngId(null);
    }
  }, [crudMode]);

  const handleStartEditIngredient = (ing: BreakfastIngredient) => {
    setEditingIngId(ing.id);
    setEditIngName(ing.name);
    setEditIngCat(ing.category);
    setEditIngSupplier(ing.supplier);
    setEditIngUnit(ing.unit);
    setEditIngSafety(String(ing.safetyStock));
    setEditIngCost(String(ing.unitCost));
  };

  const handleSaveEditIngredient = () => {
    if (!editingIngId || !onUpdateIngredient) return;
    const cleanName = editIngName.trim();
    if (!cleanName) return;
    onUpdateIngredient(editingIngId, {
      name: cleanName,
      category: editIngCat.trim() || '主食麵粉',
      supplier: editIngSupplier.trim() || '常配合食材商',
      unit: editIngUnit.trim() || '份',
      safetyStock: Math.max(0, Number(editIngSafety) || 0),
      unitCost: Math.max(0, Number(editIngCost) || 0),
    });
    setEditingIngId(null);
  };

  const handleAddIngCategory = (val: string) => {
    const clean = val.trim();
    if (!clean || ingCategories.includes(clean)) return;
    const next = [...ingCategories, clean];
    setIngCategories(next);
    writePosStorage(POS_STORAGE_KEYS.ING_CATEGORIES_LIST, next);
  };

  const handleEditIngCategory = (oldVal: string, newVal: string): string | void => {
    const clean = newVal.trim();
    if (!clean || clean === oldVal) return oldVal;
    const base = ingCategories.includes(oldVal) ? ingCategories : [...ingCategories, oldVal];
    const next = Array.from(new Set(base.map((c) => (c === oldVal ? clean : c))));
    setIngCategories(next);
    writePosStorage(POS_STORAGE_KEYS.ING_CATEGORIES_LIST, next);
    if (catFilter === oldVal) setCatFilter(clean);
    if (newCat === oldVal) setNewCat(clean);
    onRenameIngredientField?.('category', oldVal, clean);
    return clean;
  };

  const handleDeleteIngCategory = (target: string) => {
    const next = ingCategories.filter((c) => c !== target);
    if (next.length === 0) return;
    setIngCategories(next);
    writePosStorage(POS_STORAGE_KEYS.ING_CATEGORIES_LIST, next);
    if (catFilter === target) setCatFilter('全部');
  };

  const handleAddSupplier = (val: string) => {
    const clean = val.trim();
    if (!clean || suppliersList.includes(clean)) return;
    const next = [...suppliersList, clean];
    setSuppliersList(next);
    writePosStorage(POS_STORAGE_KEYS.SUPPLIERS_LIST, next);
  };

  const handleEditSupplier = (oldVal: string, newVal: string): string | void => {
    const clean = newVal.trim();
    if (!clean || clean === oldVal) return oldVal;
    const base = suppliersList.includes(oldVal) ? suppliersList : [...suppliersList, oldVal];
    const next = Array.from(new Set(base.map((s) => (s === oldVal ? clean : s))));
    setSuppliersList(next);
    writePosStorage(POS_STORAGE_KEYS.SUPPLIERS_LIST, next);
    if (purchaseSupplier === oldVal) setPurchaseSupplier(clean);
    if (newSupplier === oldVal) setNewSupplier(clean);
    onRenameIngredientField?.('supplier', oldVal, clean);
    return clean;
  };

  const handleDeleteSupplier = (target: string) => {
    const next = suppliersList.filter((s) => s !== target);
    if (next.length === 0) return;
    setSuppliersList(next);
    writePosStorage(POS_STORAGE_KEYS.SUPPLIERS_LIST, next);
  };

  const handleAddUnit = (val: string) => {
    const clean = val.trim();
    if (!clean || unitsList.includes(clean)) return;
    const next = [...unitsList, clean];
    setUnitsList(next);
    writePosStorage(POS_STORAGE_KEYS.UNITS_LIST, next);
  };

  const handleEditUnit = (oldVal: string, newVal: string): string | void => {
    const clean = newVal.trim();
    if (!clean || clean === oldVal) return oldVal;
    const base = unitsList.includes(oldVal) ? unitsList : [...unitsList, oldVal];
    const next = Array.from(new Set(base.map((u) => (u === oldVal ? clean : u))));
    setUnitsList(next);
    writePosStorage(POS_STORAGE_KEYS.UNITS_LIST, next);
    if (newUnit === oldVal) setNewUnit(clean);
    onRenameIngredientField?.('unit', oldVal, clean);
    return clean;
  };

  const handleDeleteUnit = (target: string) => {
    const next = unitsList.filter((u) => u !== target);
    if (next.length === 0) return;
    setUnitsList(next);
    writePosStorage(POS_STORAGE_KEYS.UNITS_LIST, next);
  };

  const handleQuickAddIngredientInline = (
    name: string,
    target: 'purchase' | 'adjust'
  ): string | void => {
    const clean = name.trim();
    if (!clean) return;
    const created = onAddIngredient({
      sku: `BF-${Date.now().toString().slice(-4)}`,
      name: clean,
      category: newCat || '主食麵粉',
      unit: '份',
      stock: 0,
      safetyStock: 15,
      unitCost: 15,
      supplier: purchaseSupplier || allSuppliers[0] || '大發早點食材行',
    });
    if (created && created.id) {
      if (target === 'purchase') {
        setPurchaseIngId(created.id);
        setPurchaseUnitCost(String(created.unitCost));
        setPurchaseSupplier(created.supplier);
      } else {
        setAdjustIngId(created.id);
      }
      return created.id;
    }
  };

  const lowStockItems = useMemo(
    () => ingredients.filter((i) => i.stock <= i.safetyStock),
    [ingredients]
  );

  const inventoryMetrics = useMemo(() => {
    const totalAssetValue = ingredients.reduce((s, i) => s + i.stock * i.unitCost, 0);
    const outOfStockCount = ingredients.filter((i) => i.stock <= 0).length;
    const todaySaleCost = movements
      .filter((m) => m.type === 'POS_SALE_OUT')
      .reduce((s, m) => s + m.totalCost, 0);
    const totalWasteCost = movements
      .filter((m) => m.type === 'WASTE_OUT')
      .reduce((s, m) => s + m.totalCost, 0);
    return {
      totalAssetValue: Math.round(totalAssetValue),
      lowStockCount: lowStockItems.length,
      outOfStockCount,
      todaySaleCost: Math.round(todaySaleCost),
      totalWasteCost: Math.round(totalWasteCost),
    };
  }, [ingredients, lowStockItems, movements]);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ingredients.filter((i) => {
      const catOk = catFilter === '全部' || i.category === catFilter;
      const qOk =
        !q ||
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.supplier.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [ingredients, catFilter, searchQuery]);

  const filteredMovements = useMemo(() => {
    if (movementFilter === 'ALL') return movements.slice(0, 60);
    return movements.filter((m) => m.type === movementFilter).slice(0, 60);
  }, [movements, movementFilter]);

  const handleSelectPurchaseIng = (id: string) => {
    setPurchaseIngId(id);
    const found = ingredients.find((i) => i.id === id);
    if (found) {
      setPurchaseUnitCost(String(found.unitCost));
      setPurchaseSupplier(found.supplier);
    }
  };

  const handlePurchaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(0.5, Number(purchaseQty) || 0);
    const unitCost = Math.max(0, Number(purchaseUnitCost) || 0);
    if (!purchaseIngId || qty <= 0) return;
    onPurchaseStockIn({
      ingredientId: purchaseIngId,
      qty,
      unitCost,
      supplier: purchaseSupplier.trim() || '常配合食材商',
      note: purchaseNote.trim(),
    });
    setPurchaseNote('');
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number(adjustVal) || 0);
    if (!adjustIngId) return;
    if (adjustMode === 'WASTE_OUT' && val <= 0) return;
    onAdjustOrWasteStock({
      ingredientId: adjustIngId,
      mode: adjustMode,
      qtyOrNewStock: val,
      note: adjustNote.trim(),
    });
    setAdjustNote('');
  };

  const handleAddNewIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddIngredient({
      sku: newSku.trim().toUpperCase() || `BF-${Date.now().toString().slice(-4)}`,
      name: newName.trim(),
      category: newCat,
      unit: newUnit.trim() || '份',
      stock: Math.max(0, Number(newStock) || 0),
      safetyStock: Math.max(1, Number(newSafety) || 10),
      unitCost: Math.max(0, Number(newCost) || 0),
      supplier: newSupplier.trim() || '常配合食材商',
    });
    setNewSku('');
    setNewName('');
    setShowNewIngForm(false);
  };

  const handleCopyLineRestock = async () => {
    const targets = lowStockItems.length > 0 ? lowStockItems : ingredients.slice(0, 5);
    const lines = [
      `【${shopName} · 明日早餐原物料叫貨單】`,
      `日期：${new Date().toLocaleDateString()}`,
      `────────────────────`,
      ...targets.map((i) => {
        const orderQty = Math.max(i.safetyStock, Math.ceil(i.safetyStock * 2 - i.stock));
        return `・${i.name}：叫貨 ${orderQty} ${i.unit}（目前庫存 ${i.stock} ${i.unit} · 廠商：${i.supplier}）`;
      }),
      `────────────────────`,
      `麻煩明早 05:00 前送達門市，謝謝！`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedRestock(true);
      setTimeout(() => setCopiedRestock(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportInventoryCsv = () => {
    const rows: string[][] = [
      ['時間', '流水號', '食材名稱', '異動類型', '變動數量', '單位', '異動後庫存', '單位成本', '金額', '關聯單號', '備註'],
      ...movements.map((m) => [
        new Date(m.createdAt).toLocaleString(),
        m.id,
        m.ingredientName,
        MOVEMENT_LABELS[m.type].label,
        String(m.deltaQty),
        m.unit,
        String(m.afterStock),
        String(m.unitCost),
        String(m.totalCost),
        m.refCode,
        m.note,
      ]),
    ];
    exportPosCsvDownload(
      `早餐店進銷存異動帳_${shopName}_${new Date().toISOString().slice(0, 10)}.csv`,
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Inventory KPI Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-400" />
              <span>早餐店進銷存管理（BOM 自動扣庫存 · 進貨入庫 · 盤點報廢 · 叫貨單）</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              櫃檯每出一張單，系統即依餐點配方自動扣除蛋餅皮、雞蛋、豬排、吐司與包材庫存，低於安全量立即提示叫貨。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLineRestock}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {copiedRestock ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedRestock ? '已複製 LINE 叫貨單' : '複製 LINE 叫貨單'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportInventoryCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>匯出進銷存 CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-800">
          <div>
            <div className="text-xs text-slate-400">庫存原物料總資產</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
              NT$ {inventoryMetrics.totalAssetValue.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              共管理 {ingredients.length} 項原物料
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">低於安全庫存 / 缺貨警示</div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                inventoryMetrics.lowStockCount > 0 ? 'text-amber-300' : 'text-slate-100'
              }`}
            >
              {inventoryMetrics.lowStockCount} 項
              {inventoryMetrics.outOfStockCount > 0 && (
                <span className="text-xs text-rose-400 ml-1.5">
                  ({inventoryMetrics.outOfStockCount} 項缺貨)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">累計 POS 銷售扣料成本</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-sky-400 mt-1">
              NT$ {inventoryMetrics.todaySaleCost.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">累計報廢耗損成本</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1">
              NT$ {inventoryMetrics.totalWasteCost.toLocaleString()}
            </div>
          </div>
        </div>

        {lowStockItems.length > 0 && (
          <div className="p-3.5 rounded-lg bg-amber-950/35 border border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                補貨提醒：{lowStockItems.map((i) => `${i.name}(剩 ${i.stock}${i.unit})`).join('、')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyLineRestock}
              className="text-amber-300 hover:text-amber-200 font-semibold underline cursor-pointer"
            >
              產生廠商 LINE 叫貨明細
            </button>
          </div>
        )}
      </div>

      {/* Purchase Stock-In + Waste/Audit Forms */}
      <div className="bf-pos-split-grid">
        {/* Stock-In Purchase Form */}
        <form
          onSubmit={handlePurchaseSubmit}
          className="bf-pos-split-half bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5 text-xs"
        >
          <div className="pb-2.5 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ArrowDownCircle className="w-4 h-4 text-emerald-400" />
              <span>進貨入庫登錄（採購補貨）</span>
            </h3>
            <span className="font-mono tabular-nums text-emerald-400 font-semibold">
              進貨小計 NT${' '}
              {Math.round(
                (Math.max(0, Number(purchaseQty) || 0) * Math.max(0, Number(purchaseUnitCost) || 0))
              ).toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">進貨食材品項</label>
              <EditableSelect
                ariaLabel="進貨食材品項"
                readOnly={!crudMode}
                value={purchaseIngId}
                onChange={handleSelectPurchaseIng}
                options={ingredients.map((i) => ({
                  value: i.id,
                  label: `${i.name}（現存 ${i.stock} ${i.unit}）`,
                  editValue: i.name,
                }))}
                onAddOption={(name) => handleQuickAddIngredientInline(name, 'purchase')}
                onEditOption={(ingId, newName) => {
                  onRenameIngredient?.(ingId, newName);
                  return ingId;
                }}
                addOptionLabel="＋ 手動增訂新食材..."
                editOptionLabel="✎ 修改目前食材名稱..."
                addPlaceholder="輸入新食材名稱"
                editPlaceholder="修改食材名稱"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">供應廠商</label>
              <EditableSelect
                ariaLabel="供應廠商"
                readOnly={!crudMode}
                value={purchaseSupplier}
                onChange={setPurchaseSupplier}
                options={allSuppliers}
                onAddOption={handleAddSupplier}
                onEditOption={handleEditSupplier}
                onDeleteOption={handleDeleteSupplier}
                addOptionLabel="＋ 手動增訂新廠商..."
                editOptionLabel="✎ 修改目前廠商..."
                addPlaceholder="輸入新供應商名稱"
                editPlaceholder="修改供應商名稱"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">本次進貨數量</label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                value={purchaseQty}
                onChange={(e) => setPurchaseQty(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">本次單位進價 (NTD)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                value={purchaseUnitCost}
                onChange={(e) => setPurchaseUnitCost(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={purchaseNote}
              onChange={(e) => setPurchaseNote(e.target.value)}
              placeholder="進貨單號／效期批號備註（選填）"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
            >
              確認進貨入庫
            </button>
          </div>
        </form>

        {/* Waste / Inventory Audit Form */}
        <form
          onSubmit={handleAdjustSubmit}
          className="bf-pos-split-half bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5 text-xs"
        >
          <div className="pb-2.5 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-amber-400" />
              <span>打烊盤點校正 ＆ 報廢耗損登錄</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">選擇原物料</label>
              <EditableSelect
                ariaLabel="盤點或報廢原物料"
                readOnly={!crudMode}
                value={adjustIngId}
                onChange={setAdjustIngId}
                options={ingredients.map((i) => ({
                  value: i.id,
                  label: `${i.name}（現存 ${i.stock} ${i.unit}）`,
                  editValue: i.name,
                }))}
                onAddOption={(name) => handleQuickAddIngredientInline(name, 'adjust')}
                onEditOption={(ingId, newName) => {
                  onRenameIngredient?.(ingId, newName);
                  return ingId;
                }}
                addOptionLabel="＋ 手動增訂新原物料..."
                editOptionLabel="✎ 修改目前原物料名稱..."
                addPlaceholder="輸入新食材名稱"
                editPlaceholder="修改原物料名稱"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">異動模式</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdjustMode('WASTE_OUT')}
                  className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                    adjustMode === 'WASTE_OUT'
                      ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  報廢扣減
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('AUDIT_ADJUST')}
                  className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                    adjustMode === 'AUDIT_ADJUST'
                      ? 'bg-amber-600/20 border-amber-500 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  實盤校正
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="number"
              step="0.5"
              min={0}
              value={adjustVal}
              onChange={(e) => setAdjustVal(e.target.value)}
              placeholder={adjustMode === 'WASTE_OUT' ? '報廢數量' : '實盤後庫存數'}
              className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100"
            />
            <input
              type="text"
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder={
                adjustMode === 'WASTE_OUT'
                  ? '報廢原因（例：蛋破裂、吐司到期）'
                  : '盤點備註（例：打烊冰箱實盤校正）'
              }
              className="sm:col-span-6 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600"
            />
            <button
              type="submit"
              className="sm:col-span-3 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold rounded-lg whitespace-nowrap cursor-pointer"
            >
              {adjustMode === 'WASTE_OUT' ? '登錄報廢' : '更新盤點'}
            </button>
          </div>
        </form>
      </div>

      {/* Master Ingredient Stock Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto bf-scroll-x pb-1 min-w-0 flex-1">
            {(['全部', ...allIngCategories] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  catFilter === c
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋食材/廠商..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600"
              />
            </div>
            {crudMode && (
              <button
                type="button"
                onClick={() => setShowNewIngForm((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>新增原物料</span>
              </button>
            )}
          </div>
        </div>

        {crudMode && showNewIngForm && (
          <form
            onSubmit={handleAddNewIngredient}
            className="p-4 rounded-lg bg-slate-950 border border-slate-800 grid grid-cols-2 sm:grid-cols-12 gap-2 text-xs"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="食材名稱*"
              className="col-span-2 sm:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
            />
            <EditableSelect
              ariaLabel="原物料分類"
              value={newCat}
              onChange={setNewCat}
              options={allIngCategories}
              onAddOption={handleAddIngCategory}
              onEditOption={handleEditIngCategory}
              onDeleteOption={handleDeleteIngCategory}
              addOptionLabel="＋ 手動增訂分類..."
              editOptionLabel="✎ 修改目前分類..."
              addPlaceholder="新食材分類"
              editPlaceholder="修改分類名稱"
              className="col-span-1 sm:col-span-2"
              selectClassName="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <EditableSelect
              ariaLabel="計量單位"
              value={newUnit}
              onChange={setNewUnit}
              options={allUnits}
              onAddOption={handleAddUnit}
              onEditOption={handleEditUnit}
              onDeleteOption={handleDeleteUnit}
              addOptionLabel="＋ 手動增訂單位..."
              editOptionLabel="✎ 修改目前單位..."
              addPlaceholder="新單位（例：箱）"
              editPlaceholder="修改單位名稱"
              className="col-span-1 sm:col-span-2"
              selectClassName="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <EditableSelect
              ariaLabel="原物料供應商"
              value={newSupplier}
              onChange={setNewSupplier}
              options={allSuppliers}
              onAddOption={handleAddSupplier}
              onEditOption={handleEditSupplier}
              onDeleteOption={handleDeleteSupplier}
              addOptionLabel="＋ 手動增訂廠商..."
              editOptionLabel="✎ 修改目前廠商..."
              addPlaceholder="新供應商"
              editPlaceholder="修改廠商名稱"
              className="col-span-2 sm:col-span-2"
              selectClassName="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              placeholder="期初量"
              className="col-span-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 font-mono text-slate-100"
            />
            <input
              type="number"
              value={newSafety}
              onChange={(e) => setNewSafety(e.target.value)}
              placeholder="安全量"
              className="col-span-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 font-mono text-slate-100"
            />
            <input
              type="number"
              value={newCost}
              onChange={(e) => setNewCost(e.target.value)}
              placeholder="進價"
              className="col-span-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 font-mono text-slate-100"
            />
            <button
              type="submit"
              className="col-span-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg px-3 py-1.5 cursor-pointer"
            >
              儲存
            </button>
          </form>
        )}

        <div className="max-h-[420px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
          <table className="w-full min-w-[700px] text-xs text-left">
            <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-semibold">料號 / 食材名稱</th>
                <th className="py-2.5 px-3 font-semibold">分類 / 廠商</th>
                <th className="py-2.5 px-3 font-semibold text-right">現有庫存</th>
                <th className="py-2.5 px-3 font-semibold text-right">安全庫存</th>
                <th className="py-2.5 px-3 font-semibold text-right">單位進價</th>
                <th className="py-2.5 px-3 font-semibold text-right">庫存總值</th>
                <th className="py-2.5 px-3 font-semibold">庫存狀態</th>
                <th className="py-2.5 px-3 font-semibold text-right">快捷動作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              {filteredIngredients.map((ing) => {
                const isOut = ing.stock <= 0;
                const isLow = !isOut && ing.stock <= ing.safetyStock;
                const isEditingRow = crudMode && editingIngId === ing.id;

                if (isEditingRow) {
                  return (
                    <tr key={ing.id} className="bg-amber-950/25">
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={editIngName}
                          onChange={(e) => setEditIngName(e.target.value)}
                          className="w-full bg-slate-950 border border-amber-500/80 rounded px-2 py-1 text-xs text-slate-100"
                        />
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">{ing.sku}</div>
                      </td>
                      <td className="py-2 px-3 space-y-1">
                        <input
                          type="text"
                          value={editIngCat}
                          onChange={(e) => setEditIngCat(e.target.value)}
                          placeholder="分類"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                        />
                        <input
                          type="text"
                          value={editIngSupplier}
                          onChange={(e) => setEditIngSupplier(e.target.value)}
                          placeholder="供應商"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        <div className="text-slate-200 font-semibold">{ing.stock}</div>
                        <input
                          type="text"
                          value={editIngUnit}
                          onChange={(e) => setEditIngUnit(e.target.value)}
                          placeholder="單位"
                          className="w-16 mt-1 text-right bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-slate-100"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={editIngSafety}
                          onChange={(e) => setEditIngSafety(e.target.value)}
                          className="w-20 text-right bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono tabular-nums text-xs text-slate-100"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          value={editIngCost}
                          onChange={(e) => setEditIngCost(e.target.value)}
                          className="w-20 text-right bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono tabular-nums text-xs text-slate-100"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400">
                        NT$ {Math.round(ing.stock * (Number(editIngCost) || 0)).toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-amber-300 font-semibold">
                        編輯中
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleSaveEditIngredient}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            <span>儲存</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingIngId(null)}
                            className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                            title="取消"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={ing.id} className="hover:bg-slate-950/60">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-100">{ing.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{ing.sku}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-300">{ing.category}</div>
                      <div className="text-[11px] text-slate-500">{ing.supplier}</div>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                        isOut ? 'text-rose-400' : isLow ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {ing.stock} {ing.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">
                      {ing.safetyStock} {ing.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      NT$ {ing.unitCost}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100">
                      NT$ {Math.round(ing.stock * ing.unitCost).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          isOut
                            ? 'text-rose-400 font-bold'
                            : isLow
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400'
                        }
                      >
                        {isOut ? '缺貨停售' : isLow ? '偏低需叫貨' : '庫存正常'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectPurchaseIng(ing.id);
                            setPurchaseQty(String(Math.max(20, ing.safetyStock)));
                          }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded text-[11px] font-semibold cursor-pointer"
                        >
                          帶入進貨
                        </button>
                        {crudMode && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStartEditIngredient(ing)}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-700/60 text-amber-200 rounded text-[11px] font-semibold cursor-pointer"
                              title="修改原物料"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>修改</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteIngredient?.(ing.id)}
                              className="p-1 text-slate-500 hover:text-rose-400 rounded cursor-pointer"
                              title="刪除此原物料"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-100">
            進銷存異動流水帳（最近 {filteredMovements.length} 筆）
          </h3>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {(
              [
                { id: 'ALL', label: '全部異動' },
                { id: 'POS_SALE_OUT', label: 'POS 扣料' },
                { id: 'PURCHASE_IN', label: '進貨入庫' },
                { id: 'VOID_RESTOCK', label: '退單回補' },
                { id: 'WASTE_OUT', label: '報廢耗損' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMovementFilter(f.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  movementFilter === f.id
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMovements.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            尚無進銷存異動紀錄；在「點餐 POS」出單或在上方「進貨入庫」後將自動寫入流水帳。
          </div>
        ) : (
          <div className="max-h-[380px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
            <table className="w-full min-w-[660px] text-xs text-left">
              <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">時間</th>
                  <th className="py-2.5 px-3 font-semibold">食材品名</th>
                  <th className="py-2.5 px-3 font-semibold">異動類別</th>
                  <th className="py-2.5 px-3 font-semibold text-right">變動數量</th>
                  <th className="py-2.5 px-3 font-semibold text-right">異動後庫存</th>
                  <th className="py-2.5 px-3 font-semibold text-right">異動金額</th>
                  <th className="py-2.5 px-3 font-semibold">單號 / 備註</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                {filteredMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-100">{m.ingredientName}</td>
                    <td className={`py-2 px-3 font-semibold ${MOVEMENT_LABELS[m.type].color}`}>
                      {MOVEMENT_LABELS[m.type].label}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums font-bold ${
                        m.deltaQty >= 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {m.deltaQty > 0 ? `+${m.deltaQty}` : m.deltaQty} {m.unit}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {m.afterStock} {m.unit}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-200">
                      NT$ {Math.round(m.totalCost).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-slate-400">
                      <span className="font-mono text-slate-500 mr-1.5">{m.refCode}</span>
                      <span>{m.note}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
