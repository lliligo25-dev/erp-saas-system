/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { CeremonyHostWorkspace } from './CeremonyHostWorkspace';
import { GalaHostWorkspace } from './GalaHostWorkspace';
import { KaraokeOrderingWorkspace } from './KaraokeOrderingWorkspace';
import { KARAOKE_SONGBOOK } from './stageHostData';
import type { GalaGuestSongRecord } from './GalaGuestSongLogPanel';

export type StageHostModuleTab = 'ceremony' | 'gala' | 'karaoke';

export interface StageHostKaraokeSystemViewProps {
  initialTab?: StageHostModuleTab;
  initialKtvRoomId?: string;
  isMobileKtvRemote?: boolean;
  defaultDisplayName?: string;
  onExit: () => void;
  exitLabel?: string;
}

function resolveActiveKtvRoomId(initialKtvRoomId?: string): string {
  if (initialKtvRoomId && initialKtvRoomId.trim()) {
    return initialKtvRoomId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }
  try {
    const saved = localStorage.getItem('ais_ktv_last_room_id');
    if (saved && /^KTV-[A-Z0-9]{4,8}$/.test(saved)) return saved;
    const fresh = `KTV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    localStorage.setItem('ais_ktv_last_room_id', fresh);
    return fresh;
  } catch {
    return 'KTV-GALA';
  }
}

export const StageHostKaraokeSystemView: React.FC<StageHostKaraokeSystemViewProps> = ({
  initialTab = 'ceremony',
  initialKtvRoomId = '',
  isMobileKtvRemote = false,
  defaultDisplayName = '',
  onExit,
  exitLabel = '返回主系統',
}) => {
  const [activeTab, setActiveTab] = useState<StageHostModuleTab>(initialTab);

  const handleSendGuestSongToKtv = async (record: GalaGuestSongRecord): Promise<boolean> => {
    const roomId = resolveActiveKtvRoomId(initialKtvRoomId);
    const matched = KARAOKE_SONGBOOK.find(
      (s) => s.title === record.songTitle || (record.songCode && s.code === record.songCode)
    );
    const payloadSong = {
      code: matched?.code || record.songCode || '9001',
      title: record.songTitle,
      artist: record.artist || matched?.artist || '自選曲',
      category: matched?.category || '晚會點唱',
      orderedBy: `${record.tableOrUnit} ${record.guestName}`.trim(),
      durationSec: matched?.durationSec || 240,
      youtubeUrl: matched?.youtubeUrl || '',
      lyrics: matched?.lyrics || [
        `熱烈歡迎 ${record.tableOrUnit} ${record.guestName} 登台獻唱`,
        `《${record.songTitle}》— ${record.artist || '自選曲'}`,
        record.dedicationNote || '祝現場各位貴賓晚會愉快、萬事如意！',
      ],
    };

    try {
      const res = await fetch(`/api/ktv/rooms/${encodeURIComponent(roomId)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: record.isVipPriority ? 'cut_in' : 'enqueue',
          song: payloadSong,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0D1320]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            專業主持・晚會・卡拉OK系統
          </div>

          <nav
            className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar"
            aria-label="舞台主持與點歌系統切換"
          >
            {(
              [
                { id: 'ceremony', label: '婚喪喜慶・大會主持' },
                { id: 'gala', label: '晚會主持控台' },
                { id: 'karaoke', label: '卡拉OK點歌系統' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#E5A93B] border-[#E5A93B]'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onExit}
            className="h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'ceremony' && <CeremonyHostWorkspace />}
        {activeTab === 'gala' && (
          <GalaHostWorkspace onSendGuestSongToKtv={handleSendGuestSongToKtv} />
        )}
        {activeTab === 'karaoke' && (
          <KaraokeOrderingWorkspace
            initialRoomId={initialKtvRoomId}
            isMobileRemote={isMobileKtvRemote}
            defaultSingerName={defaultDisplayName}
          />
        )}
      </main>
    </div>
  );
};
