/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 關機自動儲存最後版面・開機自動開啟最後版面服務
 * - 在頁面切換、切換獨立系統、調整版面視窗、以及瀏覽器關閉／關機（beforeunload / pagehide / visibilitychange）時自動同步寫入 localStorage。
 * - 下次開機或重新開啟系統時（若網址未指定特定外部深連結參數），自動恢復最後離開時的獨立系統、主分頁、工作區模組、浮貼卡片狀態、裝置版面與滾動位置。
 */

export type StandalonePortalSnapshot =
  | { kind: 'none' }
  | { kind: 'breakfast' }
  | { kind: 'hair_salon' }
  | { kind: 'lightbox' }
  | { kind: 'live_room'; roomId: string }
  | { kind: 'live_mall'; boothId: string }
  | { kind: 'boardroom'; roomId: string }
  | {
      kind: 'stage_host';
      tab: 'ceremony' | 'gala' | 'karaoke';
      ktvRoomId: string;
      isMobileRemote: boolean;
    }
  | { kind: 'ai_research' }
  | { kind: 'civic_office' }
  | {
      kind: 'themed_pavilions';
      pavilion: 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium';
    }
  | {
      kind: 'greeting_cards';
      tab: 'studio' | 'search' | 'contacts' | 'gallery' | 'plan';
    }
  | {
      kind: 'family_erp';
      tab: 'ledger' | 'inventory' | 'masters' | 'query' | 'plan';
    };

export type FloatingCardTabSnapshot = 'ai_store' | 'core' | 'master' | 'detail';

export interface LastLayoutSnapshot {
  version: 1;
  savedAt: string;
  label: string;
  standalone: StandalonePortalSnapshot;
  role?: string;
  userId?: string;
  currentTab?: string;
  workspaceSys?: string;
  workspaceSidebarCollapsed?: boolean;
  workspaceAiQuickMenuOpen?: boolean;
  floatingNavOpen?: boolean;
  floatingCardTab?: FloatingCardTabSnapshot;
  viewportMode?: string;
  mobilePreset?: string;
  memberBgTheme?: string;
  scrollY?: number;
}

const SNAPSHOT_STORAGE_KEY = 'ais_last_layout_snapshot_v1';
const AUTO_RESTORE_ENABLED_KEY = 'ais_auto_restore_last_layout_v1';
export const LAST_LAYOUT_UPDATED_EVENT = 'ais-last-layout-updated';

export function isAutoRestoreLastLayoutEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_RESTORE_ENABLED_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setAutoRestoreLastLayoutEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_RESTORE_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  notifyLastLayoutUpdated();
}

export function hasExplicitUrlPortalOverride(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    const keys = ['portal', 'role', 'join', 'qrToken', 'room', 'booth', 'ktv_room', 'mid'];
    return keys.some((k) => {
      const val = sp.get(k);
      return Boolean(val && val.trim().length > 0);
    });
  } catch {
    return false;
  }
}

export function describeLastLayoutLabel(snapshot: Partial<LastLayoutSnapshot>): string {
  const s = snapshot.standalone;
  if (s && s.kind !== 'none') {
    switch (s.kind) {
      case 'breakfast':
        return '早餐店 POS 智慧點餐系統';
      case 'hair_salon':
        return '美髮沙龍 POS 智慧系統';
      case 'lightbox':
        return '光匣｜專業拍照與錄影';
      case 'live_room':
        return s.roomId ? `多人群組直播室 (${s.roomId})` : '多人群組直播室';
      case 'live_mall':
        return s.boothId ? `雲端實體百貨直播 (${s.boothId})` : '雲端實體百貨直播';
      case 'boardroom':
        return '企業高管 AI 會議室';
      case 'stage_host':
        return s.tab === 'karaoke'
          ? '卡拉OK 掃碼點歌舞台'
          : s.tab === 'gala'
            ? '晚會主持與摸彩抽獎'
            : '婚喪喜慶・晚會主持系統';
      case 'ai_research':
        return 'AI 專業專題資料文件搜尋';
      case 'civic_office':
        return '立委・議員・里鄰長選服系統';
      case 'themed_pavilions':
        return '五大特色主題直播館';
      case 'greeting_cards':
        return '親朋好友節慶關懷照片圖卡';
      case 'family_erp':
        return '家庭收支明細＆進銷存系統';
    }
  }

  const tabLabels: Record<string, string> = {
    member_fivestar: '全能五星會員系統',
    software_order: 'AI 軟體訂購系統',
    member_portal: '個人戰情室',
    booking_system: 'AI 個人預約系統',
    member_nodes: '我的組織與節點',
    registration: '推薦夥伴開通',
    overview: '總部營運總覽',
    tree_explorer: '全網組織樹圖',
    settlement: '即時閉環清算',
    store_portal: '營業店工作站',
    center_portal: '教育中心工作站',
  };

  const tabName = (snapshot.currentTab && tabLabels[snapshot.currentTab]) || '企業智能雲端主工作區';

  if (snapshot.currentTab === 'member_fivestar') {
    if (snapshot.floatingNavOpen) {
      return `${tabName}・主導覽浮貼照片卡片`;
    }
    const sys = snapshot.workspaceSys;
    if (sys && sys !== 'ALL') {
      const sysLabels: Record<string, string> = {
        TODO_BOARD: '待辦看板',
        BOOKING: '個人預約',
        ORG_TREE: '組織樹圖',
        ORDER_STORE: 'AI 購買選單',
        CONTACT_M: '通訊錄主檔',
        CONTACT_T: '通訊錄聯繫明細',
        EVENT_M: '活動花絮主檔',
        EVENT_T: '活動花絮明細',
        ATOMY_M: '艾多美會員',
        ELDER_M: '長者關懷紀錄',
        GROCERY_M: '家庭食材庫存',
      };
      return `${tabName}・${sysLabels[sys] || sys}`;
    }
  }

  return tabName;
}

export function loadLastLayoutSnapshot(): LastLayoutSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastLayoutSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.standalone) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadRestorableBootLayout(): LastLayoutSnapshot | null {
  if (!isAutoRestoreLastLayoutEnabled()) return null;
  if (hasExplicitUrlPortalOverride()) return null;
  return loadLastLayoutSnapshot();
}

export function notifyLastLayoutUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LAST_LAYOUT_UPDATED_EVENT));
}

export function saveLastLayoutSnapshot(snapshot: LastLayoutSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized: LastLayoutSnapshot = {
      ...snapshot,
      version: 1,
      savedAt: snapshot.savedAt || new Date().toISOString(),
      label: snapshot.label || describeLastLayoutLabel(snapshot),
    };
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
  notifyLastLayoutUpdated();
}

export function patchLastLayoutSnapshot(
  patch: Partial<Omit<LastLayoutSnapshot, 'version'>>
): LastLayoutSnapshot | null {
  if (typeof window === 'undefined') return null;
  const existing = loadLastLayoutSnapshot();
  const merged: LastLayoutSnapshot = {
    version: 1,
    savedAt: new Date().toISOString(),
    standalone: patch.standalone ?? existing?.standalone ?? { kind: 'none' },
    role: patch.role !== undefined ? patch.role : existing?.role,
    userId: patch.userId !== undefined ? patch.userId : existing?.userId,
    currentTab: patch.currentTab !== undefined ? patch.currentTab : existing?.currentTab,
    workspaceSys: patch.workspaceSys !== undefined ? patch.workspaceSys : existing?.workspaceSys,
    workspaceSidebarCollapsed:
      patch.workspaceSidebarCollapsed !== undefined
        ? patch.workspaceSidebarCollapsed
        : existing?.workspaceSidebarCollapsed,
    workspaceAiQuickMenuOpen:
      patch.workspaceAiQuickMenuOpen !== undefined
        ? patch.workspaceAiQuickMenuOpen
        : existing?.workspaceAiQuickMenuOpen,
    floatingNavOpen:
      patch.floatingNavOpen !== undefined ? patch.floatingNavOpen : existing?.floatingNavOpen,
    floatingCardTab:
      patch.floatingCardTab !== undefined ? patch.floatingCardTab : existing?.floatingCardTab,
    viewportMode: patch.viewportMode !== undefined ? patch.viewportMode : existing?.viewportMode,
    mobilePreset: patch.mobilePreset !== undefined ? patch.mobilePreset : existing?.mobilePreset,
    memberBgTheme: patch.memberBgTheme !== undefined ? patch.memberBgTheme : existing?.memberBgTheme,
    scrollY: patch.scrollY !== undefined ? patch.scrollY : existing?.scrollY,
    label: '',
  };
  merged.label = patch.label || describeLastLayoutLabel(merged);
  saveLastLayoutSnapshot(merged);
  return merged;
}

export function clearLastLayoutSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  notifyLastLayoutUpdated();
}
