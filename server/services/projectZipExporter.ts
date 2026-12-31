/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  loadBreakfastMasterTemplate,
  renderBreakfastMasterDefaultTs,
} from './breakfastMasterTemplateStore.ts';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  '.erp-server-data',
  'coverage',
]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(d: Date): { time: number; date: number } {
  const year = Math.max(1980, d.getFullYear());
  const time =
    ((d.getHours() & 0x1f) << 11) |
    ((d.getMinutes() & 0x3f) << 5) |
    ((d.getSeconds() >> 1) & 0x1f);
  const date =
    (((year - 1980) & 0x7f) << 9) |
    (((d.getMonth() + 1) & 0x0f) << 5) |
    (d.getDate() & 0x1f);
  return { time, date };
}

function shouldIncludeFile(relPosix: string): boolean {
  const base = path.posix.basename(relPosix);
  if (
    base === '.DS_Store' ||
    base === 'bun.lock' ||
    base === 'bun.lockb' ||
    base.endsWith('.log') ||
    base.endsWith('.zip') ||
    base.endsWith('.gs') ||
    base.endsWith('.keystore') ||
    base.endsWith('.jks')
  ) {
    return false;
  }
  if (base.startsWith('.env') && base !== '.env.example') return false;
  if (relPosix.startsWith('public/assets/aistudio/')) return false;
  if (relPosix === 'src/components/BinaryTreeVisualizer.tsx') return false;
  return true;
}

function collectProjectFiles(rootDir: string, currentRel = ''): Array<{ relPath: string; absPath: string }> {
  const targetDir = currentRel ? path.join(rootDir, currentRel) : rootDir;
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  const results: Array<{ relPath: string; absPath: string }> = [];

  for (const entry of entries) {
    const relPosix = currentRel ? `${currentRel}/${entry.name}` : entry.name;
    const absPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      results.push(...collectProjectFiles(rootDir, relPosix));
    } else if (entry.isFile()) {
      if (shouldIncludeFile(relPosix)) {
        results.push({ relPath: relPosix, absPath });
      }
    }
  }
  return results;
}

export interface ZipExtraFile {
  relPath: string;
  content: string | Buffer;
}

interface ZipEntryInput {
  relPath: string;
  raw: Buffer;
  mtime: Date;
}

const PRECOMPRESSED_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.ico',
  '.mp4',
  '.webm',
  '.mp3',
  '.woff2',
  '.zip',
]);

function encodeZipEntries(entries: ZipEntryInput[]): {
  buffer: Buffer;
  fileCount: number;
} {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const raw = entry.raw;
    const { time, date } = toDosTimeDate(entry.mtime);
    const ext = path.posix.extname(entry.relPath).toLowerCase();
    const useStore = raw.length === 0 || PRECOMPRESSED_EXTS.has(ext);
    const compressionMethod = useStore ? 0 : 8;
    const payload = useStore ? raw : zlib.deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);
    const nameBuf = Buffer.from(entry.relPath, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(compressionMethod, 8);
    localHeader.writeUInt16LE(time, 10);
    localHeader.writeUInt16LE(date, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(compressionMethod, 10);
    centralHeader.writeUInt16LE(time, 12);
    centralHeader.writeUInt16LE(date, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return {
    buffer: Buffer.concat([...localChunks, centralDirBuf, eocd]),
    fileCount: entries.length,
  };
}

export function buildProjectSourceZip(
  rootDir = process.cwd(),
  extraFiles: ZipExtraFile[] = []
): {
  buffer: Buffer;
  fileCount: number;
} {
  const diskFiles = collectProjectFiles(rootDir);
  const extraPaths = new Set(extraFiles.map((e) => e.relPath));
  const entries: ZipEntryInput[] = diskFiles
    .filter((f) => !extraPaths.has(f.relPath))
    .map((f) => ({
      relPath: f.relPath,
      raw: fs.readFileSync(f.absPath),
      mtime: fs.statSync(f.absPath).mtime,
    }));

  const now = new Date();
  for (const extra of extraFiles) {
    entries.push({
      relPath: extra.relPath,
      raw: Buffer.isBuffer(extra.content) ? extra.content : Buffer.from(extra.content, 'utf8'),
      mtime: now,
    });
  }

  return encodeZipEntries(entries);
}

/**
 * GitHub Web UI ("Upload files") rejects > 100 files in a single drag-and-drop.
 * Splits the repository cleanly into three GitHub-web-safe archives (< 100 files each):
 * - Part 1: Core frontend/root source code, server.ts, configs, services, top-level components, and Code-v4.0.gs
 * - Part 2: Backend services (server/services/) + specialized standalone module components
 * - Part 3: High-resolution product & UI image assets (src/assets/images/)
 */
function classifyGitHubWebPart(relPath: string): 1 | 2 | 3 {
  if (relPath.startsWith('src/assets/images/')) {
    return 3;
  }
  if (
    relPath.startsWith('server/services/') ||
    relPath.startsWith('src/components/lightbox/') ||
    relPath.startsWith('src/components/mall/') ||
    relPath.startsWith('src/components/boardroom/') ||
    relPath.startsWith('src/components/tutorials/') ||
    relPath.startsWith('src/components/video/') ||
    relPath.startsWith('src/components/stagehost/') ||
    relPath.startsWith('src/components/research/') ||
    relPath.startsWith('src/components/civic/') ||
    relPath.startsWith('src/components/pavilions/') ||
    relPath.startsWith('src/components/greeting/') ||
    relPath.startsWith('src/components/familyerp/')
  ) {
    return 2;
  }
  return 1;
}

export function getProjectZipSummary(
  rootDir = process.cwd(),
  extraFilesForPart1: ZipExtraFile[] = []
): {
  totalFiles: number;
  part1Files: number;
  part2Files: number;
  part3Files: number;
} {
  const diskFiles = collectProjectFiles(rootDir);
  const extraPaths = new Set(extraFilesForPart1.map((e) => e.relPath));
  let part1Files = extraFilesForPart1.length;
  let part2Files = 0;
  let part3Files = 0;
  for (const f of diskFiles) {
    if (extraPaths.has(f.relPath)) continue;
    const p = classifyGitHubWebPart(f.relPath);
    if (p === 1) part1Files += 1;
    else if (p === 2) part2Files += 1;
    else part3Files += 1;
  }
  return {
    totalFiles: part1Files + part2Files + part3Files,
    part1Files,
    part2Files,
    part3Files,
  };
}

export function buildGitHubWebPartZip(
  part: 1 | 2 | 3,
  rootDir = process.cwd(),
  extraFilesForPart1: ZipExtraFile[] = []
): {
  buffer: Buffer;
  fileCount: number;
} {
  const diskFiles = collectProjectFiles(rootDir);
  const selectedDiskFiles = diskFiles.filter((f) => classifyGitHubWebPart(f.relPath) === part);

  const extraFiles = part === 1 ? extraFilesForPart1 : [];
  const extraPaths = new Set(extraFiles.map((e) => e.relPath));

  const entries: ZipEntryInput[] = selectedDiskFiles
    .filter((f) => !extraPaths.has(f.relPath))
    .map((f) => ({
      relPath: f.relPath,
      raw: fs.readFileSync(f.absPath),
      mtime: fs.statSync(f.absPath).mtime,
    }));

  const now = new Date();
  for (const extra of extraFiles) {
    entries.push({
      relPath: extra.relPath,
      raw: Buffer.isBuffer(extra.content) ? extra.content : Buffer.from(extra.content, 'utf8'),
      mtime: now,
    });
  }

  return encodeZipEntries(entries);
}

/**
 * Lightweight full-source ZIP containing ALL frontend/backend code + configs + Code-v4.0.gs
 * (~1.6 MB, excludes the 38 MB static jpg image folder) for instant browser-native download.
 */
export function buildCodeOnlySourceZip(
  rootDir = process.cwd(),
  extraFiles: ZipExtraFile[] = []
): {
  buffer: Buffer;
  fileCount: number;
} {
  const diskFiles = collectProjectFiles(rootDir).filter(
    (f) => !f.relPath.startsWith('src/assets/images/')
  );
  const extraPaths = new Set(extraFiles.map((e) => e.relPath));
  const entries: ZipEntryInput[] = diskFiles
    .filter((f) => !extraPaths.has(f.relPath))
    .map((f) => ({
      relPath: f.relPath,
      raw: fs.readFileSync(f.absPath),
      mtime: fs.statSync(f.absPath).mtime,
    }));

  const now = new Date();
  for (const extra of extraFiles) {
    entries.push({
      relPath: extra.relPath,
      raw: Buffer.isBuffer(extra.content) ? extra.content : Buffer.from(extra.content, 'utf8'),
      mtime: now,
    });
  }

  return encodeZipEntries(entries);
}

/**
 * Splits Part 3 (src/assets/images/, 46 JPGs / ~37.5 MB) into two deterministic halves
 * ('a' and 'b', each ~19 MB) so both stay safely below Cloud Run's 32 MiB single-response cap
 * and support direct browser-native HTTP downloads without Blob memory limits.
 */
export function buildGitHubWebPart3HalfZip(
  half: 'a' | 'b',
  rootDir = process.cwd()
): {
  buffer: Buffer;
  fileCount: number;
} {
  const imageFiles = collectProjectFiles(rootDir)
    .filter((f) => classifyGitHubWebPart(f.relPath) === 3)
    .sort((x, y) => x.relPath.localeCompare(y.relPath));
  const mid = Math.ceil(imageFiles.length / 2);
  const selected = half === 'a' ? imageFiles.slice(0, mid) : imageFiles.slice(mid);

  const entries: ZipEntryInput[] = selected.map((f) => ({
    relPath: f.relPath,
    raw: fs.readFileSync(f.absPath),
    mtime: fs.statSync(f.absPath).mtime,
  }));

  return encodeZipEntries(entries);
}

const STANDALONE_BREAKFAST_DISK_FILES = [
  'vite.config.ts',
  'tsconfig.json',
  'src/main.tsx',
  'src/index.css',
  'src/components/BreakfastShopSystemView.tsx',
  'src/components/BreakfastPosOrderTab.tsx',
  'src/components/BreakfastPosKitchenTab.tsx',
  'src/components/BreakfastPosCheckoutTab.tsx',
  'src/components/BreakfastPosInventoryTab.tsx',
  'src/components/EditableSelect.tsx',
  'src/components/FreeImageSearchPicker.tsx',
  'src/components/MobileDeviceShell.tsx',
  'src/services/breakfastPosEngine.ts',
  'src/services/breakfastPosPhotos.ts',
  'src/components/LightBoxCameraStudioView.tsx',
  'src/components/lightbox/LightBoxSideDrawers.tsx',
  'src/components/lightbox/LightBoxMediaLibrary.tsx',
  'src/components/lightbox/LightBoxSettingsView.tsx',
  'src/components/lightbox/LightBoxLiveRoomView.tsx',
  'src/components/lightbox/LightBoxSubscriptionCard.tsx',
  'src/components/lightbox/liveRoomAudioAndHelpers.ts',
  'src/components/lightbox/LiveStudioPreferencesSheet.tsx',
  'src/components/lightbox/InlineLightBoxVideoModal.tsx',
  'src/components/lightbox/SystemLightBoxShowcaseStrip.tsx',
  'src/components/lightbox/LiveCommerceCardWall.tsx',
  'src/components/lightbox/YoutubeTheaterStage.tsx',
  'src/components/video/DesktopVideoTunerPanel.tsx',
  'src/components/video/AudioAntiEchoPanel.tsx',
  'src/components/video/PosStyleStudioChrome.tsx',
  'src/components/video/MeetZoomLiveBridge.tsx',
  'src/components/video/SessionRecordButton.tsx',
  'src/components/video/SessionReplayCenter.tsx',
  'src/components/video/PersonalMonthlyBundleModal.tsx',
  'src/components/tutorials/LiveTutorialAcademyModal.tsx',
  'src/components/tutorials/InteractiveTutorialStage.tsx',
  'src/components/tutorials/tutorialCurriculum.ts',
  'src/services/lightBoxMediaStore.ts',
  'src/services/lightBoxCanvasEngine.ts',
  'src/services/lightBoxErpRouter.ts',
  'src/services/liveSfuClient.ts',
  'src/services/voiceAudioDsp.ts',
  'src/services/sessionRecordingStore.ts',
];

function buildStandaloneBreakfastGeneratedFiles(): ZipExtraFile[] {
  const packageJson = JSON.stringify(
    {
      name: 'breakfast-pos-standalone',
      private: true,
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'vite --port=3000 --host=0.0.0.0',
        build: 'vite build',
        preview: 'vite preview --port=3000 --host=0.0.0.0',
        lint: 'tsc --noEmit',
      },
      dependencies: {
        '@tailwindcss/vite': '^4.3.3',
        '@types/qrcode': '^1.5.6',
        '@vitejs/plugin-react': '^6.1.1',
        'livekit-client': '^2.26.2',
        'lucide-react': '^0.546.0',
        qrcode: '^1.5.4',
        react: '^19.0.1',
        'react-dom': '^19.0.1',
        vite: '^8.3.0',
      },
      devDependencies: {
        '@types/node': '^22.14.0',
        '@types/react': '^19.3.0',
        '@types/react-dom': '^19.3.0',
        autoprefixer: '^10.4.21',
        tailwindcss: '^4.3.3',
        typescript: '^7.0.2',
      },
    },
    null,
    2
  );

  const metadataJson = JSON.stringify(
    {
      name: '專屬早餐店 POS 智慧點餐系統（客製樣本）',
      description:
        '獨立版早餐店／早午餐 POS 點餐、廚房出餐 KDS、結帳日結、食材進銷存與 QR 桌牌系統，含 24 色主題與頁面修改模式，適合品牌客製與獨立部署。',
      requestFramePermissions: [],
    },
    null,
    2
  );

  const indexHtml = `<!doctype html>
<html lang="zh-Hant" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="早餐店 POS" />
    <meta name="theme-color" content="#020617" />
    <title>專屬早餐店 POS 智慧點餐系統</title>
    <meta name="description" content="獨立版早餐店／早午餐 POS 點餐、廚房出餐 KDS、結帳日結、食材進銷存與 QR 桌牌系統。" />
    <meta property="og:title" content="專屬早餐店 POS 智慧點餐系統" />
    <meta property="og:description" content="獨立版早餐店／早午餐 POS 點餐、廚房出餐 KDS、結帳日結、食材進銷存與 QR 桌牌系統。" />
    <meta property="og:type" content="website" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=LXGW+WenKai+TC:wght@400;700&family=Noto+Sans+TC:wght@400;500;600;700&family=Noto+Serif+TC:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Zen+Maru+Gothic:wght@400;500;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-slate-950 text-slate-100 antialiased selection:bg-emerald-500 selection:text-white">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

  const rolePortalUrlServiceTs = `/**
 * Standalone Breakfast POS URL Helper (No external ERP dependencies)
 */

export const OFFICIAL_SHARED_APP_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'https://breakfast-pos.example.com';

function normalizeBaseUrlForQuery(baseUrl?: string): string {
  if (baseUrl && baseUrl.trim()) {
    const trimmed = baseUrl.trim().replace(/\\/+$/, '');
    if (/\\/(?:exec|dev)$/i.test(trimmed) || /\\.html?$/i.test(trimmed)) {
      return trimmed;
    }
    return \`\${trimmed}/\`;
  }
  if (typeof window !== 'undefined') {
    return \`\${window.location.origin}\${window.location.pathname}\`;
  }
  return '/';
}

export function buildBreakfastPortalUrl(
  baseUrl?: string,
  options?: {
    device?: 'mobile' | 'desktop';
    openExternalBrowser?: boolean;
    shop?: string;
    table?: string;
    tab?: string;
  }
): string {
  const originAndPath = normalizeBaseUrlForQuery(baseUrl || OFFICIAL_SHARED_APP_URL);
  const params = new URLSearchParams();
  if (options?.tab && options.tab.trim()) {
    params.set('tab', options.tab.trim());
  }
  if (options?.shop && options.shop.trim()) {
    params.set('shop', options.shop.trim());
  }
  if (options?.table && options.table.trim()) {
    params.set('table', options.table.trim());
  }
  if (options?.device === 'mobile') {
    params.set('device', 'mobile');
  }
  if (options?.openExternalBrowser) {
    params.set('openExternalBrowser', '1');
  }
  const qs = params.toString();
  return qs ? \`\${originAndPath}?\${qs}\` : originAndPath;
}
`;

  const standaloneAppTsx = `import React, { useEffect, useMemo, useState } from 'react';
import { Laptop, Monitor, Smartphone, Tablet, Type, X } from 'lucide-react';
import { BreakfastShopSystemView } from './components/BreakfastShopSystemView';
import { MobileDeviceShell, MobilePhonePreset } from './components/MobileDeviceShell';

type ViewportMode = 'desktop' | 'laptop' | 'tablet' | 'mobile';
type FontPresetId = 'sans' | 'rounded' | 'serif' | 'kai' | 'mono';

const FONT_OPTIONS: Array<{ id: FontPresetId; label: string; stack: string }> = [
  {
    id: 'sans',
    label: '現代黑體（預設）',
    stack: "'Plus Jakarta Sans', 'Noto Sans TC', system-ui, sans-serif",
  },
  {
    id: 'rounded',
    label: '圓潤可愛體',
    stack: "'Zen Maru Gothic', 'Noto Sans TC', system-ui, sans-serif",
  },
  {
    id: 'serif',
    label: '優雅明體',
    stack: "'Noto Serif TC', Georgia, serif",
  },
  {
    id: 'kai',
    label: '溫潤文楷體',
    stack: "'LXGW WenKai TC', 'Noto Serif TC', serif",
  },
  {
    id: 'mono',
    label: '清晰等寬體',
    stack: "'JetBrains Mono', 'Noto Sans TC', monospace",
  },
];

const PREFS_KEY = 'standalone_breakfast_pos_ui_prefs_v1';

export default function App() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') {
      return { shop: null, table: null, tab: null, device: null as ViewportMode | null };
    }
    const sp = new URLSearchParams(window.location.search);
    const dev = (sp.get('device') || '').toLowerCase();
    return {
      shop: sp.get('shop'),
      table: sp.get('table'),
      tab: sp.get('tab'),
      device: dev === 'mobile' ? ('mobile' as ViewportMode) : null,
    };
  }, []);

  const [viewportMode, setViewportMode] = useState<ViewportMode>(() => urlParams.device || 'desktop');
  const [mobilePreset, setMobilePreset] = useState<MobilePhonePreset>('standard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fontId, setFontId] = useState<FontPresetId>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return saved.fontId || 'sans';
    } catch {
      return 'sans';
    }
  });
  const [fontScale, setFontScale] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return typeof saved.fontScale === 'number' ? saved.fontScale : 100;
    } catch {
      return 100;
    }
  });

  useEffect(() => {
    const activeFont = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
    document.documentElement.style.setProperty('--ais-font-family', activeFont.stack);
    document.documentElement.style.fontSize = \`\${Math.round((16 * fontScale) / 100)}px\`;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ fontId, fontScale }));
    } catch {
      // ignore storage errors
    }
  }, [fontId, fontScale]);

  const settingsOverlay = settingsOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="版面預覽與字體設定"
      className="fixed inset-0 z-50 flex"
    >
      <div
        onClick={() => setSettingsOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <aside className="relative z-10 w-[300px] max-w-[86vw] h-full bg-slate-900 border-r border-slate-800 shadow-2xl p-4 flex flex-col gap-5 overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <div className="text-sm font-bold text-slate-100">版面預覽與字體設定</div>
            <div className="text-[11px] text-slate-400">專屬早餐店 POS 獨立客製樣本</div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="關閉設定抽屜"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-300">多裝置版面預覽</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'desktop', label: '桌機版', icon: Monitor },
                { id: 'laptop', label: '手提版', icon: Laptop },
                { id: 'tablet', label: '平板版', icon: Tablet },
                { id: 'mobile', label: '手機版', icon: Smartphone },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = viewportMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setViewportMode(item.id);
                    setSettingsOpen(false);
                  }}
                  className={\`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer \${
                    active
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                  }\`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-emerald-400" />
            <span>介面字體風格</span>
          </div>
          <div className="space-y-1.5">
            {FONT_OPTIONS.map((font) => (
              <button
                key={font.id}
                type="button"
                onClick={() => setFontId(font.id)}
                className={\`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer \${
                  fontId === font.id
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }\`}
              >
                {font.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">整體字體縮放</span>
            <span className="font-mono text-emerald-300">{fontScale}%</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[90, 100, 110, 120].map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => setFontScale(scale)}
                className={\`py-1.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer \${
                  fontScale === scale
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }\`}
              >
                {scale}%
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  ) : null;

  const posContent = (
    <BreakfastShopSystemView
      initialShopName={urlParams.shop}
      initialTableLabel={urlParams.table}
      initialTab={urlParams.tab}
      onExitToMain={() => {
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }}
      exitLabel="回到點餐首頁"
      onOpenSettingsDrawer={() => setSettingsOpen((v) => !v)}
      settingsDrawerOpen={settingsOpen}
    />
  );

  if (viewportMode === 'mobile') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <MobileDeviceShell
          preset={mobilePreset}
          onChangePreset={setMobilePreset}
          onExitMobileMode={() => setViewportMode('desktop')}
          scrollContent={posContent}
          overlayContent={settingsOverlay}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <div className="flex-1 bg-slate-950 overflow-x-auto">
        <div
          data-viewport={viewportMode}
          className={
            viewportMode === 'tablet'
              ? 'ais-viewport-frame relative w-full max-w-[768px] mx-auto my-3 rounded-2xl border-2 border-slate-700 shadow-2xl overflow-hidden h-[calc(100vh-1.5rem)] flex flex-col bg-slate-950'
              : viewportMode === 'laptop'
                ? 'ais-viewport-frame relative w-full max-w-[1024px] mx-auto my-2 rounded-xl border border-slate-800 shadow-2xl overflow-hidden h-[calc(100vh-1rem)] flex flex-col bg-slate-950'
                : 'ais-viewport-frame w-full flex-1 flex flex-col bg-slate-950'
          }
        >
          {viewportMode === 'tablet' || viewportMode === 'laptop' ? (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col">
              {posContent}
            </div>
          ) : (
            posContent
          )}
          {settingsOverlay}
        </div>
      </div>
    </div>
  );
}
`;

  const gitignore = `node_modules
dist
.DS_Store
*.log
.env
.env.local
.env.*.local
`;

  const readmeMd = `# 專屬早餐店 POS 智慧點餐系統（獨立客製樣本）

本壓縮包為完全獨立的早餐店／早午餐 POS 前端專案樣本，已抽離原本總部 ERP 邏輯，可直接作為品牌客製樣本使用。

## 內建完整功能
- 桌機／手提／平板／手機四裝置統一頂部固定導覽列（左側三條線｜內/外｜點餐｜餐/明｜結/明｜掛單｜右側三條線）
- 4:3 高畫質商品大圖彈窗＋絲滑點圖上下滾動＋單一產品專屬副產品打 ✓ 勾選控制
- 廚房出餐 KDS（煎台／飲品分站叫號）
- 櫃檯結帳、現金找零、多元支付與日結報表
- 食材進銷存 BOM 自動扣庫與低庫存提醒
- 24 色深淺主題底色與管理員「頁面修改（CRUD）」模式（預設密碼：\`8888\`）
- 門市桌號 QR Code 掃碼立牌即時產製

## 匯入 Google AI Studio「My Apps」成為全新獨立專案
1. 解壓縮本檔案，將整個資料夾上傳至你自己的 GitHub 倉庫（可設為 Private 私人倉庫）。
2. 開啟 Google AI Studio Build，點選 **Import from GitHub** 匯入該倉庫。
3. 匯入完成後即會在你的 **My Apps** 清單中成為一個全新、獨立的 App 專案，可自由修改店名、菜單、串接 Firebase 雲端資料庫或獨立部署上線。

## 本機開發啟動
\`\`\`bash
npm install
npm run dev
\`\`\`
瀏覽器開啟 \`http://localhost:3000\` 即可使用。
`;

  const confidentialApiClientStubTs = `/**
 * Standalone Breakfast POS Auth Header Stub (No ERP backend dependencies)
 */
export function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  return { ...(extra || {}) };
}
`;

  return [
    { relPath: 'package.json', content: packageJson },
    { relPath: 'metadata.json', content: metadataJson },
    { relPath: 'index.html', content: indexHtml },
    { relPath: 'src/services/rolePortalUrlService.ts', content: rolePortalUrlServiceTs },
    { relPath: 'src/services/confidentialApiClient.ts', content: confidentialApiClientStubTs },
    { relPath: 'src/App.tsx', content: standaloneAppTsx },
    { relPath: '.gitignore', content: gitignore },
    { relPath: 'README.md', content: readmeMd },
  ];
}

export function buildStandaloneBreakfastPosZip(rootDir = process.cwd()): {
  buffer: Buffer;
  fileCount: number;
} {
  const entries: ZipEntryInput[] = [];
  const addedPaths = new Set<string>();

  for (const relPath of STANDALONE_BREAKFAST_DISK_FILES) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`找不到獨立樣本必要檔案：${relPath}`);
    }
    entries.push({
      relPath,
      raw: fs.readFileSync(absPath),
      mtime: fs.statSync(absPath).mtime,
    });
    addedPaths.add(relPath);
  }

  // Include all breakfast dish images from src/assets/images
  const imagesDir = path.join(rootDir, 'src/assets/images');
  if (fs.existsSync(imagesDir)) {
    for (const fileName of fs.readdirSync(imagesDir)) {
      if (!fileName.startsWith('breakfast_')) continue;
      const absPath = path.join(imagesDir, fileName);
      if (!fs.statSync(absPath).isFile()) continue;
      const relPath = `src/assets/images/${fileName}`;
      if (addedPaths.has(relPath)) continue;
      entries.push({
        relPath,
        raw: fs.readFileSync(absPath),
        mtime: fs.statSync(absPath).mtime,
      });
      addedPaths.add(relPath);
    }
  }

  const now = new Date();
  const latestMasterTemplate = loadBreakfastMasterTemplate(rootDir);
  const generatedFiles: ZipExtraFile[] = [
    ...buildStandaloneBreakfastGeneratedFiles(),
    {
      relPath: 'src/data/breakfastPosMasterDefault.ts',
      content: renderBreakfastMasterDefaultTs(latestMasterTemplate),
    },
  ];
  for (const generated of generatedFiles) {
    entries.push({
      relPath: generated.relPath,
      raw: Buffer.isBuffer(generated.content)
        ? generated.content
        : Buffer.from(generated.content, 'utf8'),
      mtime: now,
    });
  }

  return encodeZipEntries(entries);
}

