/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Database, ShieldCheck, Trash2, Volume2 } from 'lucide-react';
import {
  formatBytes,
  LIGHTBOX_ERP_SCENARIO_PRESETS,
  LightBoxErpContext,
  LightBoxErpScenario,
} from '../../services/lightBoxMediaStore';

export interface LightBoxStudioSettings {
  photoFormat: 'image/jpeg' | 'image/webp';
  photoQuality: number; // 0.7 - 0.96
  videoBitrateMbps: number; // 4 or 10
  timelapseIntervalSec: 2 | 5 | 10;
  watermarkEnabled: boolean;
  watermarkOrderCode: string;
  watermarkOperator: string;
  seniorVoiceEnabled: boolean;
}

interface LightBoxSettingsViewProps {
  settings: LightBoxStudioSettings;
  onChangeSettings: (next: LightBoxStudioSettings) => void;
  erpContext: LightBoxErpContext;
  onApplyErpScenario: (scenario: LightBoxErpScenario) => void;
  totalMediaCount: number;
  totalStorageBytes: number;
  onClearVault: () => void;
  isCinemaMode: boolean;
}

export const LightBoxSettingsView: React.FC<LightBoxSettingsViewProps> = ({
  settings,
  onChangeSettings,
  erpContext,
  onApplyErpScenario,
  totalMediaCount,
  totalStorageBytes,
  onClearVault,
  isCinemaMode,
}) => {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#0B0C0E] text-[#F3F4F6] p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 1. ERP 業務場景快速連動 */}
        <section className="rounded-xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">ERP 業務場景快速套用</h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                一鍵切換對應比例、浮水印與介面模式，拍攝後可透過 onAttachToErp 直接掛載至 ERP 資料表。
              </p>
            </div>
            {erpContext.tenantId && (
              <span className="text-xs font-mono text-[#E5A93B] shrink-0">
                租戶：{erpContext.tenantId}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {LIGHTBOX_ERP_SCENARIO_PRESETS.map((sc) => {
              const active = erpContext.scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onApplyErpScenario(sc.id)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    active
                      ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                      : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{sc.label}</span>
                      {active && <span className="text-[11px] font-semibold text-[#E5A93B]">套用中</span>}
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{sc.description}</p>
                  </div>
                  <div className="text-[11px] font-mono text-[#9CA3AF] pt-2 border-t border-[#262B36] flex items-center justify-between">
                    <span>目標表：{sc.targetTable}</span>
                    <span className="text-[#E5A93B]">{sc.recommendedAspect}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 物流與產銷浮水印存證設定 */}
        <section className="rounded-xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E5A93B]" />
              <div>
                <h2 className="text-sm font-bold text-white">照片時間戳記浮水印（瀏覽器 Canvas 燒錄）</h2>
                <p className="text-xs text-[#9CA3AF]">
                  物流出貨、驗收或退貨存證建議開啟，輸出時直接將單號與精準時間寫入影像左下角。
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeSettings({ ...settings, watermarkEnabled: !settings.watermarkEnabled })
              }
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer shrink-0 ${
                settings.watermarkEnabled
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
              }`}
            >
              {settings.watermarkEnabled ? '已開啟浮水印' : '未開啟浮水印'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#9CA3AF]">綁定訂單／物流單號／商品 SKU</span>
              <input
                type="text"
                value={settings.watermarkOrderCode}
                onChange={(e) =>
                  onChangeSettings({ ...settings, watermarkOrderCode: e.target.value })
                }
                placeholder="例如：ORD-20261205-001 或 SKU-TEA01"
                className="w-full h-10 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#9CA3AF]">拍攝／驗收人員姓名</span>
              <input
                type="text"
                value={settings.watermarkOperator}
                onChange={(e) =>
                  onChangeSettings({ ...settings, watermarkOperator: e.target.value })
                }
                placeholder="例如：總部倉儲驗收員"
                className="w-full h-10 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* 3. 編碼畫質、縮時與語音 */}
        <section className="rounded-xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">純前端編碼與輔助設定</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs text-[#9CA3AF]">靜態照片格式</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'image/jpeg' as const, label: 'JPEG（高相容）' },
                    { id: 'image/webp' as const, label: 'WebP（超省頻寬）' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, photoFormat: fmt.id })}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      settings.photoFormat === fmt.id
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9CA3AF]">照片壓縮品質</span>
                <span className="font-mono tabular-nums text-[#E5A93B]">
                  {Math.round(settings.photoQuality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={96}
                step={2}
                value={Math.round(settings.photoQuality * 100)}
                onChange={(e) =>
                  onChangeSettings({ ...settings, photoQuality: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#E5A93B] cursor-pointer"
              />
            </label>

            <div className="space-y-1.5">
              <div className="text-xs text-[#9CA3AF]">
                錄影編碼碼率 {isCinemaMode ? '（專業電影已解鎖高碼率）' : ''}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { mbps: 4, label: '標準 4 Mbps' },
                  { mbps: 10, label: '電影高碼率 10 Mbps' },
                ].map((opt) => (
                  <button
                    key={opt.mbps}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, videoBitrateMbps: opt.mbps })}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      settings.videoBitrateMbps === opt.mbps
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs text-[#9CA3AF]">縮時連拍間隔（專業模式）</div>
              <div className="grid grid-cols-3 gap-2">
                {([2, 5, 10] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, timelapseIntervalSec: sec })}
                    className={`h-9 rounded-lg border text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                      settings.timelapseIntervalSec === sec
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    每 {sec} 秒
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#262B36] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#E5A93B]" />
              <div>
                <div className="text-xs font-semibold text-white">樂齡大字中文語音提示</div>
                <div className="text-[11px] text-[#9CA3AF]">
                  於樂齡大字模式下播報倒數、拍照完成與錄影開始／結束語音。
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  seniorVoiceEnabled: !settings.seniorVoiceEnabled,
                })
              }
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer shrink-0 ${
                settings.seniorVoiceEnabled
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
              }`}
            >
              {settings.seniorVoiceEnabled ? '語音開啟' : '語音關閉'}
            </button>
          </div>
        </section>

        {/* 4. IndexedDB 離線暫存管理 */}
        <section className="rounded-xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#E5A93B] shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">本機 IndexedDB 離線媒體暫存庫</div>
              <div className="text-xs text-[#9CA3AF] font-mono tabular-nums mt-0.5">
                已暫存 {totalMediaCount} 件作品 · 佔用約 {formatBytes(totalStorageBytes)} · 斷網仍可先拍後傳
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={totalMediaCount === 0}
            onClick={onClearVault}
            className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] hover:bg-[#E11D48] disabled:opacity-40 border border-[#262B36] text-xs font-semibold text-[#E5E7EB] hover:text-white flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清空離線暫存</span>
          </button>
        </section>
      </div>
    </div>
  );
};
