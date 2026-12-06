/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  Heart,
  Link2,
  Search,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  formatBytes,
  formatDuration,
  formatMediaTime,
  LIGHTBOX_ERP_SCENARIO_PRESETS,
  LightBoxErpContext,
  LightBoxErpScenario,
  LightBoxMediaItem,
  triggerBlobDownload,
} from '../../services/lightBoxMediaStore';

interface LightBoxMediaLibraryProps {
  items: LightBoxMediaItem[];
  onOpenLightbox: (item: LightBoxMediaItem) => void;
  onToggleFavorite: (item: LightBoxMediaItem) => void;
  onRenameItem: (item: LightBoxMediaItem, nextName: string) => void;
  onDeleteItems: (ids: string[]) => void;
  onAttachItem: (item: LightBoxMediaItem, scenario: LightBoxErpScenario) => void;
  erpContext: LightBoxErpContext;
  isSenior: boolean;
}

type LibraryFilter = 'all' | 'photo' | 'video' | 'favorite' | 'attached';

export const LightBoxMediaLibrary: React.FC<LightBoxMediaLibraryProps> = ({
  items,
  onOpenLightbox,
  onToggleFavorite,
  onRenameItem,
  onDeleteItems,
  onAttachItem,
  erpContext,
  isSenior,
}) => {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'photo' && item.kind !== 'photo') return false;
      if (filter === 'video' && item.kind !== 'video') return false;
      if (filter === 'favorite' && !item.favorite) return false;
      if (filter === 'attached' && !item.erpAttachedTarget) return false;
      if (q) {
        const hay = `${item.name} ${item.aspectLabel} ${item.colorPresetLabel} ${item.erpRecordRef || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, query]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDelete = () => {
    if (selectedIds.size === 0) return;
    onDeleteItems(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const startRename = (item: LightBoxMediaItem) => {
    setEditingId(item.id);
    setDraftName(item.name);
  };

  const commitRename = (item: LightBoxMediaItem) => {
    const cleaned = draftName.trim();
    if (cleaned && cleaned !== item.name) {
      onRenameItem(item, cleaned);
    }
    setEditingId(null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0B0C0E] text-[#F3F4F6] overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-[#262B36] bg-[#15181F] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-1 flex-wrap">
          {(
            [
              { id: 'all' as const, label: `全部 (${items.length})` },
              { id: 'photo' as const, label: '照片' },
              { id: 'video' as const, label: '影片' },
              { id: 'favorite' as const, label: '收藏' },
              { id: 'attached' as const, label: '已掛載 ERP' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`${isSenior ? 'px-3.5 py-2 text-sm' : 'px-3 py-1.5 text-xs'} rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-[#0B0C0E] text-[#D1D5DB] border border-[#262B36] hover:border-[#4B5563]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋檔名或單號..."
              className="pl-8 pr-3 py-1.5 rounded-md bg-[#0B0C0E] border border-[#262B36] text-xs text-white placeholder:text-[#6B7280] focus:border-[#E5A93B] focus:outline-none w-44"
            />
          </div>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBatchDelete}
              className="px-3 py-1.5 rounded-md bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>批次刪除 ({selectedIds.size})</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredItems.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-[#9CA3AF] gap-2">
            <p className="text-sm font-semibold text-white">本機 IndexedDB 媒體庫目前沒有符合的作品</p>
            <p className="text-xs text-[#6B7280]">
              支援產地與倉庫斷網離線暫存，拍攝完成後即可於此分類檢視、下載或掛載至 ERP 業務單據。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredItems.map((item) => {
              const selected = selectedIds.has(item.id);
              const isEditing = editingId === item.id;
              return (
                <article
                  key={item.id}
                  className={`rounded-xl bg-[#15181F] border overflow-hidden flex flex-col transition-colors ${
                    selected ? 'border-[#E5A93B]' : 'border-[#262B36]'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-[4/3] bg-[#0B0C0E] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(item)}
                      className="w-full h-full block cursor-pointer"
                    >
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSelect(item.id)}
                      aria-label={selected ? '取消選取' : '選取作品'}
                      className="absolute top-2 left-2 w-8 h-8 rounded-md bg-[#0B0C0E]/85 border border-[#262B36] text-white flex items-center justify-center cursor-pointer"
                    >
                      {selected ? (
                        <CheckSquare className="w-4 h-4 text-[#E5A93B]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#9CA3AF]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item)}
                      aria-label={item.favorite ? '取消收藏' : '加入收藏'}
                      className="absolute top-2 right-2 w-8 h-8 rounded-md bg-[#0B0C0E]/85 border border-[#262B36] flex items-center justify-center cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          item.favorite ? 'fill-[#E11D48] text-[#E11D48]' : 'text-[#D1D5DB]'
                        }`}
                      />
                    </button>

                    {item.kind === 'video' && (
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#E11D48] text-white text-[11px] font-mono tabular-nums flex items-center gap-1">
                        <Video className="w-3 h-3" />
                        <span>{formatDuration(item.durationSec ?? 0)}</span>
                      </div>
                    )}
                  </div>

                  {/* Metadata & Actions */}
                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(item);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0B0C0E] border border-[#E5A93B] text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(item)}
                            className="px-2 py-1 rounded bg-[#E5A93B] text-[#0B0C0E] text-[11px] font-bold cursor-pointer"
                          >
                            儲存
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1.5">
                          <h4 className="text-xs font-bold text-white truncate">{item.name}</h4>
                          <button
                            type="button"
                            onClick={() => startRename(item)}
                            aria-label="重新命名"
                            className="p-1 text-[#9CA3AF] hover:text-white cursor-pointer shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="text-[11px] text-[#9CA3AF] font-mono tabular-nums flex flex-wrap items-center gap-x-1.5">
                        <span className="font-sans text-[#E5A93B] font-semibold">{item.aspectLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.width}×{item.height}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(item.sizeBytes)}</span>
                      </div>

                      <div className="text-[11px] text-[#6B7280] flex flex-wrap items-center gap-x-1.5">
                        <span>{formatMediaTime(item.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.colorPresetLabel}</span>
                        {item.erpAttachedTarget && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#E5A93B]">已掛載：{item.erpAttachedTarget}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#262B36] flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAttachItem(item, erpContext.scenario === 'general' ? 'product_catalog' : erpContext.scenario)
                        }
                        className="flex-1 min-h-[34px] px-2.5 rounded-md bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span>掛載至 ERP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerBlobDownload(item.blob, item.name)}
                        aria-label="下載檔案"
                        className="min-w-[34px] min-h-[34px] rounded-md bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-[#E5E7EB] flex items-center justify-center cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItems([item.id])}
                        aria-label="刪除作品"
                        className="min-w-[34px] min-h-[34px] rounded-md bg-[#0B0C0E] hover:bg-[#E11D48] border border-[#262B36] text-[#D1D5DB] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ================= FULLSCREEN LIGHTBOX MODAL =================

interface LightBoxPreviewModalProps {
  item: LightBoxMediaItem | null;
  onClose: () => void;
  onToggleFavorite: (item: LightBoxMediaItem) => void;
  onRenameItem: (item: LightBoxMediaItem, nextName: string) => void;
  onDeleteItem: (id: string) => void;
  onAttachItem: (item: LightBoxMediaItem, scenario: LightBoxErpScenario) => void;
  defaultScenario: LightBoxErpScenario;
}

export const LightBoxPreviewModal: React.FC<LightBoxPreviewModalProps> = ({
  item,
  onClose,
  onToggleFavorite,
  onRenameItem,
  onDeleteItem,
  onAttachItem,
  defaultScenario,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [attachScenario, setAttachScenario] = useState<LightBoxErpScenario>(
    defaultScenario === 'general' ? 'product_catalog' : defaultScenario
  );

  useEffect(() => {
    if (!item) {
      setObjectUrl(null);
      return;
    }
    setNameInput(item.name);
    const url = URL.createObjectURL(item.blob);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item || !objectUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="光匣媒體燈箱檢視"
      className="fixed inset-0 z-[70] bg-[#0B0C0E]/96 flex flex-col text-[#F3F4F6]"
    >
      {/* Top Bar */}
      <div className="h-14 px-4 border-b border-[#262B36] bg-[#15181F] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onBlur={() => {
              const cleaned = nameInput.trim();
              if (cleaned && cleaned !== item.name) onRenameItem(item, cleaned);
            }}
            className="bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none rounded-md px-2.5 py-1 text-xs font-semibold text-white min-w-0 w-full max-w-[300px]"
          />
          <span className="hidden md:inline text-xs text-[#9CA3AF] font-mono tabular-nums whitespace-nowrap">
            {item.aspectLabel} · {item.width}×{item.height} · {item.colorPresetLabel} · {formatBytes(item.sizeBytes)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            className="h-9 px-3 rounded-md bg-[#0B0C0E] border border-[#262B36] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Heart className={`w-3.5 h-3.5 ${item.favorite ? 'fill-[#E11D48] text-[#E11D48]' : 'text-[#D1D5DB]'}`} />
            <span className="hidden sm:inline">{item.favorite ? '已收藏' : '收藏'}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerBlobDownload(item.blob, item.name)}
            className="h-9 px-3 rounded-md bg-[#0B0C0E] border border-[#262B36] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#E5A93B]" />
            <span className="hidden sm:inline">下載</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onDeleteItem(item.id);
              onClose();
            }}
            className="h-9 px-3 rounded-md bg-[#0B0C0E] hover:bg-[#E11D48] border border-[#262B36] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">刪除</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉燈箱"
            className="w-9 h-9 rounded-md bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Media Viewport */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden">
        {item.kind === 'video' ? (
          <video
            src={objectUrl}
            controls
            autoPlay
            playsInline
            className="max-w-full max-h-full rounded-lg border border-[#262B36] bg-black"
          />
        ) : (
          <img
            src={objectUrl}
            alt={item.name}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain rounded-lg border border-[#262B36] bg-black"
          />
        )}
      </div>

      {/* Bottom ERP Attachment Bar */}
      <div className="px-4 py-3 border-t border-[#262B36] bg-[#15181F] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-[#9CA3AF] flex flex-wrap items-center gap-x-2">
          <span>拍攝時間：{formatMediaTime(item.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>浮水印：{item.watermarked ? '已燒錄時間戳' : '未啟用'}</span>
          {item.erpAttachedTarget && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#E5A93B] font-semibold">
                已掛載：{item.erpAttachedTarget} {item.erpRecordRef ? `(${item.erpRecordRef})` : ''}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={attachScenario}
            onChange={(e) => setAttachScenario(e.target.value as LightBoxErpScenario)}
            aria-label="選擇 ERP 掛載業務模組"
            className="h-9 px-3 rounded-md bg-[#0B0C0E] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none cursor-pointer"
          >
            {LIGHTBOX_ERP_SCENARIO_PRESETS.map((sc) => (
              <option key={sc.id} value={sc.id} className="bg-[#15181F] text-white">
                {sc.label} ({sc.targetTable})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onAttachItem(item, attachScenario)}
            className="h-9 px-4 rounded-md bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>掛載至 ERP 業務單據</span>
          </button>
        </div>
      </div>
    </div>
  );
};
