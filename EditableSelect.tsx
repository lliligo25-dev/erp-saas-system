/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';

const ADD_NEW_SENTINEL = '__MANUAL_ADD_NEW__';
const EDIT_CURRENT_SENTINEL = '__MANUAL_EDIT_CURRENT__';

export interface EditableSelectOption {
  value: string;
  label: string;
  /** 當顯示文字包含庫存等後綴時，指定點「修改」要帶入輸入框的純名稱 */
  editValue?: string;
}

interface EditableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<string | EditableSelectOption>;
  onAddOption: (newValue: string) => string | void;
  /** 修改目前選中項目；回傳字串時會同步切換 value，否則若為純文字選項則切換為新文字 */
  onEditOption?: (oldValue: string, newText: string) => string | void;
  /** 刪除目前選中項目（僅在選項數 > 1 時顯示刪除鈕） */
  onDeleteOption?: (targetValue: string) => void;
  addOptionLabel?: string;
  editOptionLabel?: string;
  addPlaceholder?: string;
  editPlaceholder?: string;
  className?: string;
  selectClassName?: string;
  ariaLabel?: string;
  /** 營業模式為 true：僅提供純下拉選取，隱藏增訂／修改／刪除控制項 */
  readOnly?: boolean;
}

/**
 * 支援「下拉選取 ＋ 原地修改目前選項 ＋ 手動增訂新選項 ＋ 刪除」的共用選單元件
 */
export const EditableSelect: React.FC<EditableSelectProps> = ({
  value,
  onChange,
  options,
  onAddOption,
  onEditOption,
  onDeleteOption,
  addOptionLabel = '＋ 手動增訂選項...',
  editOptionLabel = '✎ 修改目前選項...',
  addPlaceholder = '輸入新項目名稱',
  editPlaceholder = '輸入修改後名稱',
  className = '',
  selectClassName = 'w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-emerald-500',
  ariaLabel,
  readOnly = false,
}) => {
  const [mode, setMode] = useState<'select' | 'add' | 'edit'>('select');
  const [draft, setDraft] = useState('');

  const normalizedOptions: EditableSelectOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt, editValue: opt } : opt
  );

  const currentOption = normalizedOptions.find((o) => o.value === value);
  const canEdit = !readOnly && Boolean(onEditOption && currentOption);
  const canDelete = !readOnly && Boolean(onDeleteOption && currentOption && normalizedOptions.length > 1);

  if (readOnly) {
    return (
      <div className={`flex items-center ${className}`}>
        <select
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`min-w-0 flex-1 ${selectClassName}`}
        >
          {normalizedOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const enterEditMode = () => {
    if (!canEdit || !currentOption) return;
    setDraft(currentOption.editValue ?? currentOption.label);
    setMode('edit');
  };

  const handleConfirmAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    const resolved = onAddOption(clean);
    onChange(typeof resolved === 'string' && resolved ? resolved : clean);
    setDraft('');
    setMode('select');
  };

  const handleConfirmEdit = () => {
    const clean = draft.trim();
    if (!clean || !onEditOption || !currentOption) return;
    const originalText = currentOption.editValue ?? currentOption.label;
    if (clean !== originalText) {
      const resolved = onEditOption(currentOption.value, clean);
      if (typeof resolved === 'string' && resolved) {
        onChange(resolved);
      } else if (currentOption.value === currentOption.label) {
        onChange(clean);
      }
    }
    setDraft('');
    setMode('select');
  };

  const handleConfirmDelete = () => {
    if (!canDelete || !onDeleteOption || !currentOption) return;
    const remaining = normalizedOptions.filter((o) => o.value !== currentOption.value);
    onDeleteOption(currentOption.value);
    if (remaining[0]) {
      onChange(remaining[0].value);
    }
    setDraft('');
    setMode('select');
  };

  if (mode === 'add' || mode === 'edit') {
    const isEdit = mode === 'edit';
    return (
      <div className={`flex items-center gap-1 ${className}`}>
        <input
          type="text"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => {
            if (isEdit) e.currentTarget.select();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (isEdit) {
                handleConfirmEdit();
              } else {
                handleConfirmAdd();
              }
            } else if (e.key === 'Escape') {
              setDraft('');
              setMode('select');
            }
          }}
          placeholder={isEdit ? editPlaceholder : addPlaceholder}
          className={`min-w-0 flex-1 bg-slate-950 border rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none ${
            isEdit ? 'border-amber-500' : 'border-emerald-500'
          }`}
        />
        <button
          type="button"
          onClick={isEdit ? handleConfirmEdit : handleConfirmAdd}
          title={isEdit ? '確認修改' : '確認新增'}
          className={`p-1.5 rounded-lg text-white shrink-0 cursor-pointer ${
            isEdit ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
        </button>
        {isEdit && canDelete && (
          <button
            type="button"
            onClick={handleConfirmDelete}
            title="刪除此選項"
            className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-800 border border-rose-800/70 text-rose-300 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setDraft('');
            setMode('select');
          }}
          title="取消"
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => {
          if (e.target.value === ADD_NEW_SENTINEL) {
            setDraft('');
            setMode('add');
            return;
          }
          if (e.target.value === EDIT_CURRENT_SENTINEL) {
            enterEditMode();
            return;
          }
          onChange(e.target.value);
        }}
        className={`min-w-0 flex-1 ${selectClassName}`}
      >
        {normalizedOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {canEdit && <option value={EDIT_CURRENT_SENTINEL}>{editOptionLabel}</option>}
        <option value={ADD_NEW_SENTINEL}>{addOptionLabel}</option>
      </select>
      {canEdit && (
        <button
          type="button"
          onClick={enterEditMode}
          title={`修改「${currentOption?.editValue ?? currentOption?.label ?? ''}」`}
          aria-label={`修改${ariaLabel || '目前選項'}`}
          className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/70 text-slate-400 hover:text-amber-300 shrink-0 cursor-pointer transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
