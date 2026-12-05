/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Package,
  Plus,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  SalonClientProfile,
  SalonConsumableItem,
  SalonServiceItem,
  SalonStockMovement,
  SalonStylist,
  calculateServiceMaterialCost,
  compressSalonPhotoFile,
} from '../services/hairSalonPosEngine';

interface HairSalonPosInventoryClientTabProps {
  isLightTheme: boolean;
  consumables: SalonConsumableItem[];
  movements: SalonStockMovement[];
  services: SalonServiceItem[];
  clients: SalonClientProfile[];
  stylists: SalonStylist[];
  onRestockConsumable: (id: string, amount: number, note: string) => void;
  onAddClient: (client: SalonClientProfile) => void;
  onUpdateClient: (client: SalonClientProfile) => void;
  onTopUpClientBalance: (clientId: string, amount: number) => void;
}

export const HairSalonPosInventoryClientTab: React.FC<HairSalonPosInventoryClientTabProps> = ({
  isLightTheme,
  consumables,
  movements,
  services,
  clients,
  stylists,
  onRestockConsumable,
  onAddClient,
  onUpdateClient,
  onTopUpClientBalance,
}) => {
  const [subTab, setSubTab] = useState<'CLIENTS' | 'INVENTORY'>('CLIENTS');
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');

  // New client modal
  const [showNewClientModal, setShowNewClientModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newStylistId, setNewStylistId] = useState(stylists[0]?.id || 'sty-any');
  const [newHairType, setNewHairType] = useState('');
  const [newFormula, setNewFormula] = useState('');
  const [newStoredValue, setNewStoredValue] = useState(0);

  // Add look photo state
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoFormula, setPhotoFormula] = useState('');
  const [uploadingLook, setUploadingLook] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(3000);

  // Restock modal state
  const [restockTarget, setRestockTarget] = useState<SalonConsumableItem | null>(null);
  const [restockQty, setRestockQty] = useState<number>(500);
  const [restockNote, setRestockNote] = useState('供應商進貨補庫存');

  const surfaceCard = isLightTheme
    ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-sm'
    : 'bg-slate-900/75 border-white/10 text-slate-100';
  const surfaceSubtle = isLightTheme
    ? 'bg-slate-100/90 border-slate-200 text-slate-800'
    : 'bg-white/[0.04] border-white/10 text-slate-200';
  const inputCls = isLightTheme
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-600'
    : 'bg-slate-950/70 border-white/15 text-white placeholder:text-slate-400 focus:border-amber-400';
  const mutedText = isLightTheme ? 'text-slate-600' : 'text-slate-400';
  const headingText = isLightTheme ? 'text-slate-900' : 'text-white';

  const lowStockCount = useMemo(
    () => consumables.filter((c) => c.stock <= c.minStock).length,
    [consumables]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.colorFormula.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || filteredClients[0] || null,
    [clients, selectedClientId, filteredClients]
  );

  const handleCreateClient = () => {
    if (!newName.trim()) return;
    const created: SalonClientProfile = {
      id: `cli-${Date.now()}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      preferredStylistId: newStylistId,
      storedValueBalance: Math.max(0, newStoredValue),
      hairType: newHairType.trim() || '一般髮質',
      colorFormula: newFormula.trim() || '尚無染燙紀錄',
      lastVisitDate: new Date().toISOString().slice(0, 10),
      visitCount: 1,
      totalSpent: 0,
      notes: '',
      photos: [],
    };
    onAddClient(created);
    setSelectedClientId(created.id);
    setShowNewClientModal(false);
    setNewName('');
    setNewPhone('');
    setNewHairType('');
    setNewFormula('');
    setNewStoredValue(0);
  };

  const handleUploadLookPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeClient) return;
    setUploadingLook(true);
    try {
      const dataUrl = await compressSalonPhotoFile(file);
      const prefStylist = stylists.find((s) => s.id === activeClient.preferredStylistId);
      const nextClient: SalonClientProfile = {
        ...activeClient,
        lastVisitDate: new Date().toISOString().slice(0, 10),
        colorFormula: photoFormula.trim() || activeClient.colorFormula,
        photos: [
          {
            id: `look-${Date.now()}`,
            date: new Date().toISOString().slice(0, 10),
            title: photoTitle.trim() || '本次完髮造型紀錄',
            formula: photoFormula.trim() || activeClient.colorFormula,
            stylistName: prefStylist?.name || '設計師',
            imageDataUrl: dataUrl,
          },
          ...activeClient.photos,
        ],
      };
      onUpdateClient(nextClient);
      setPhotoTitle('');
      setPhotoFormula('');
    } catch {
      // Ignore invalid photo
    } finally {
      setUploadingLook(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-Tab Switcher */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${surfaceCard}`}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('CLIENTS')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'CLIENTS' ? 'bg-amber-600 text-white' : surfaceSubtle
            }`}
          >
            <Users className="h-4 w-4" />
            顧客髮型履歷與儲值金（{clients.length}）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('INVENTORY')}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'INVENTORY' ? 'bg-amber-600 text-white' : surfaceSubtle
            }`}
          >
            <Package className="h-4 w-4" />
            染膏／藥水進銷存 BOM
            {lowStockCount > 0 && (
              <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                {lowStockCount} 低庫存
              </span>
            )}
          </button>
        </div>

        {subTab === 'CLIENTS' && (
          <button
            type="button"
            onClick={() => setShowNewClientModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <UserPlus className="h-4 w-4" />
            新增顧客履歷
          </button>
        )}
      </div>

      {/* SUB-TAB 1: Client Hair History & Stored-Value Wallet */}
      {subTab === 'CLIENTS' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Client List */}
          <div className={`rounded-2xl border p-4 lg:col-span-4 ${surfaceCard}`}>
            <div className="relative mb-3">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="搜尋姓名、手機或染膏配方..."
                className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none ${inputCls}`}
              />
            </div>

            <div className="space-y-2">
              {filteredClients.map((c) => {
                const active = activeClient?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedClientId(c.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-500 bg-amber-600/15 ring-1 ring-amber-500'
                        : surfaceSubtle
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-bold ${headingText}`}>{c.name}</span>
                      <span className="text-xs font-bold tabular-nums text-amber-500">
                        儲值 ${c.storedValueBalance.toLocaleString()}
                      </span>
                    </div>
                    <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                      {c.phone || '未留電話'} · 來店 {c.visitCount} 次 · 上次 {c.lastVisitDate}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Client Hair Formula + Photo Gallery + Stored-Value Top-up */}
          <div className={`rounded-2xl border p-5 lg:col-span-8 ${surfaceCard}`}>
            {!activeClient ? (
              <div className={`py-14 text-center text-sm ${mutedText}`}>
                請點選左側顧客或新增一筆顧客髮型履歷
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-current/10 pb-4">
                  <div>
                    <h3 className={`text-xl font-black ${headingText}`}>{activeClient.name}</h3>
                    <div className={`mt-1 text-xs ${mutedText}`}>
                      {activeClient.phone || '未留電話'} · 髮質：{activeClient.hairType} · 累計消費 NT${' '}
                      {activeClient.totalSpent.toLocaleString()}（{activeClient.visitCount} 次）
                    </div>
                  </div>
                  <div className={`rounded-xl border px-4 py-2.5 text-right ${surfaceSubtle}`}>
                    <div className={`text-[11px] ${mutedText}`}>會員儲值金餘額</div>
                    <div className="text-xl font-black tabular-nums text-amber-500">
                      NT$ {activeClient.storedValueBalance.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Formula & Notes Editable */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={`mb-1 block text-xs font-semibold ${mutedText}`}>
                      專屬染膏／燙髮藥水配方紀錄
                    </label>
                    <textarea
                      rows={3}
                      value={activeClient.colorFormula}
                      onChange={(e) =>
                        onUpdateClient({ ...activeClient, colorFormula: e.target.value })
                      }
                      className={`w-full rounded-xl border px-3 py-2 text-xs leading-relaxed outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`mb-1 block text-xs font-semibold ${mutedText}`}>
                      顧客偏好與服務備忘
                    </label>
                    <textarea
                      rows={3}
                      value={activeClient.notes}
                      onChange={(e) =>
                        onUpdateClient({ ...activeClient, notes: e.target.value })
                      }
                      placeholder="例如：洗頭水溫偏好、飲品喜好、頭皮易敏感部位..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs leading-relaxed outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Quick Stored-Value Top-up */}
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${surfaceSubtle}`}>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Wallet className="h-4 w-4 text-amber-500" />
                    快速加值會員儲值金：
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[2000, 3000, 5000, 10000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTopUpAmount(amt)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                          topUpAmount === amt
                            ? 'border-amber-500 bg-amber-600 text-white'
                            : surfaceCard
                        }`}
                      >
                        +${amt.toLocaleString()}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onTopUpClientBalance(activeClient.id, topUpAmount)}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      確認儲值
                    </button>
                  </div>
                </div>

                {/* Photo Capture & Look Archive */}
                <div className={`rounded-xl border p-4 ${surfaceSubtle}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className={`text-sm font-bold ${headingText}`}>
                        顧客完髮作品照相簿（{activeClient.photos.length} 張）
                      </h4>
                      <p className={`text-[11px] ${mutedText}`}>
                        手機可直接拍照或從相簿上傳，自動壓縮防遺失，下次來店一秒對照
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={photoTitle}
                      onChange={(e) => setPhotoTitle(e.target.value)}
                      placeholder="造型名稱（如：霧感茶棕＋八字瀏海）"
                      className={`rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={photoFormula}
                      onChange={(e) => setPhotoFormula(e.target.value)}
                      placeholder="本次染膏比例（選填）"
                      className={`rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                    <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-500">
                      <Camera className="h-4 w-4" />
                      {uploadingLook ? '壓縮儲存中...' : '拍照／上傳作品照'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleUploadLookPhoto}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {activeClient.photos.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {activeClient.photos.map((p) => (
                        <div
                          key={p.id}
                          className={`overflow-hidden rounded-xl border ${surfaceCard}`}
                        >
                          <img
                            src={p.imageDataUrl}
                            alt={p.title}
                            referrerPolicy="no-referrer"
                            className="aspect-[4/3] w-full object-cover"
                          />
                          <div className="p-2.5 text-xs">
                            <div className={`truncate font-bold ${headingText}`}>{p.title}</div>
                            <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                              {p.date} · {p.stylistName}
                            </div>
                            {p.formula && (
                              <div className={`mt-1 line-clamp-2 text-[11px] ${mutedText}`}>
                                配方：{p.formula}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Dye / Perm Consumables BOM Inventory */}
      {subTab === 'INVENTORY' && (
        <div className="space-y-5">
          {/* Consumables Stock Table */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${surfaceCard}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={`text-base font-bold ${headingText}`}>
                  染膏、雙氧乳、燙髮藥水與店販庫存表
                </h3>
                <p className={`text-xs ${mutedText}`}>
                  結帳完單時系統會依服務項目與髮長係數自動扣減耗材用量
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className={`border-b border-current/10 ${mutedText}`}>
                    <th className="py-2.5 font-semibold">品項名稱</th>
                    <th className="py-2.5 font-semibold">類別</th>
                    <th className="py-2.5 text-right font-semibold">現有庫存</th>
                    <th className="py-2.5 text-right font-semibold">安全警戒量</th>
                    <th className="py-2.5 text-right font-semibold">單位成本</th>
                    <th className="py-2.5 text-right font-semibold">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-current/10">
                  {consumables.map((c) => {
                    const isLow = c.stock <= c.minStock;
                    return (
                      <tr key={c.id}>
                        <td className={`py-3 font-bold ${headingText}`}>
                          <div className="flex items-center gap-2">
                            {isLow && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                            {c.name}
                          </div>
                        </td>
                        <td className={`py-3 ${mutedText}`}>{c.category}</td>
                        <td
                          className={`py-3 text-right font-black tabular-nums ${
                            isLow ? 'text-rose-500' : headingText
                          }`}
                        >
                          {c.stock.toLocaleString()} {c.unit}
                        </td>
                        <td className={`py-3 text-right tabular-nums ${mutedText}`}>
                          {c.minStock.toLocaleString()} {c.unit}
                        </td>
                        <td className={`py-3 text-right tabular-nums ${mutedText}`}>
                          NT$ {c.unitCost} / {c.unit}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockTarget(c);
                              setRestockQty(c.unit === '瓶' ? 10 : 500);
                            }}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500"
                          >
                            快速入庫
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Service Material Cost & Margin Reference + Recent Stock Movements */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
              <h4 className={`mb-3 text-sm font-bold ${headingText}`}>
                主力服務 BOM 耗材成本與毛利率試算
              </h4>
              <div className="space-y-2">
                {services.slice(0, 8).map((srv) => {
                  const matCost = calculateServiceMaterialCost(srv, consumables);
                  const margin = srv.price > 0 ? Math.round(((srv.price - matCost) / srv.price) * 100) : 0;
                  return (
                    <div
                      key={srv.id}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${surfaceSubtle}`}
                    >
                      <span className={`font-semibold ${headingText}`}>{srv.name}</span>
                      <span className="tabular-nums">
                        售 ${srv.price.toLocaleString()} · 料 ${matCost} ·{' '}
                        <strong className="text-emerald-500">毛利 {margin}%</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${surfaceCard}`}>
              <h4 className={`mb-3 text-sm font-bold ${headingText}`}>
                近期藥水異動紀錄（最新 15 筆）
              </h4>
              {movements.length === 0 ? (
                <div className={`py-8 text-center text-xs ${mutedText}`}>
                  尚無進出貨或結帳扣料紀錄
                </div>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {movements.slice(0, 15).map((m) => (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${surfaceSubtle}`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className={`truncate font-semibold ${headingText}`}>
                          {m.consumableName}
                        </div>
                        <div className={`truncate text-[11px] ${mutedText}`}>{m.note}</div>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          m.delta >= 0 ? 'text-emerald-500' : 'text-amber-500'
                        }`}
                      >
                        {m.delta >= 0 ? '+' : ''}
                        {m.delta} {m.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Client Modal */}
      {showNewClientModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs"
          onClick={() => setShowNewClientModal(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${surfaceCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-3">
              <h3 className={`text-base font-bold ${headingText}`}>新增顧客髮型履歷</h3>
              <button type="button" onClick={() => setShowNewClientModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="顧客姓名（必填）"
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`}
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="手機號碼"
                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`}
              />
              <select
                value={newStylistId}
                onChange={(e) => setNewStylistId(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
              >
                {stylists.map((s) => (
                  <option key={s.id} value={s.id}>
                    習慣設計師：{s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newHairType}
                onChange={(e) => setNewHairType(e.target.value)}
                placeholder="髮質特徵（如：細軟髮、易出油、自然捲）"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
              />
              <input
                type="text"
                value={newFormula}
                onChange={(e) => setNewFormula(e.target.value)}
                placeholder="染膏／燙髮配方備忘（選填）"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
              />
              <div>
                <label className={`mb-1 block text-xs ${mutedText}`}>初始儲值金（NT$）</label>
                <input
                  type="number"
                  min={0}
                  value={newStoredValue}
                  onChange={(e) => setNewStoredValue(Math.max(0, Number(e.target.value) || 0))}
                  className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none ${inputCls}`}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewClientModal(false)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${surfaceSubtle}`}
              >
                取消
              </button>
              <button
                type="button"
                disabled={!newName.trim()}
                onClick={handleCreateClient}
                className="rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-40"
              >
                建立履歷
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs"
          onClick={() => setRestockTarget(null)}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl ${surfaceCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={`text-base font-bold ${headingText}`}>入庫補貨：{restockTarget.name}</h3>
            <p className={`mt-1 text-xs ${mutedText}`}>
              目前庫存：{restockTarget.stock} {restockTarget.unit}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={`mb-1 block text-xs ${mutedText}`}>
                  本次入庫數量（{restockTarget.unit}）
                </label>
                <input
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value) || 1))}
                  className={`w-full rounded-xl border px-3 py-2 text-sm font-bold tabular-nums outline-none ${inputCls}`}
                />
              </div>
              <input
                type="text"
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                placeholder="進貨備註"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${surfaceSubtle}`}
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestockConsumable(restockTarget.id, restockQty, restockNote);
                  setRestockTarget(null);
                }}
                className="flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                確認入庫
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
