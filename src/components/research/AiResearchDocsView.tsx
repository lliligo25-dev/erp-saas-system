/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Link2,
  Loader2,
  Printer,
  Search,
  Send,
  Sparkles,
  Trash2,
  ListTree,
  Sun,
  Moon,
  Plus,
} from 'lucide-react';

export type ResearchDepth = 'quick' | 'standard' | 'deep';

export interface ResearchCitationSource {
  title: string;
  uri: string;
  domain: string;
}

export interface ResearchSectionItem {
  id: string;
  title: string;
  level: 2 | 3;
}

export interface ResearchFollowupEntry {
  id: string;
  question: string;
  answerMarkdown: string;
  sources: ResearchCitationSource[];
  searchQueries: string[];
  generatedAt: string;
}

export interface SavedResearchDocument {
  id: string;
  title: string;
  query: string;
  domain: string;
  docType: string;
  depth: ResearchDepth;
  audience: string;
  summary: string;
  markdown: string;
  sections: ResearchSectionItem[];
  sources: ResearchCitationSource[];
  searchQueries: string[];
  modelUsed: string;
  generatedAt: string;
  savedAt?: string;
  userNotes?: string;
  followups?: ResearchFollowupEntry[];
}

export interface AiResearchDocsViewProps {
  defaultDisplayName?: string;
  onExit: () => void;
  exitLabel?: string;
}

const STORAGE_KEY = 'ai_professional_research_docs_library_v1';

const DOMAIN_OPTIONS = [
  '婚喪喜慶典禮主持（婚禮／追思／壽宴）',
  '大會典禮與專題論壇主持',
  '晚會活動與尾牙春酒主持',
  '會議主席與貴賓介紹講稿',
  '節目主持與舞台表演串場',
  '綜合專業領域',
  '商業策略與市場趨勢',
  '人工智慧與數位轉型',
  '企業營運與餐飲零售',
  '法律合規與財稅政策',
  '醫療健康與銀髮長照',
  '教育培訓與課程教材',
  '不動產與金融投資',
  '製造工程與ESG永續',
  '行銷直播與電商經營',
];

const DOC_TYPE_OPTIONS = [
  'AI 專屬客製講稿（萬用提詞版）',
  '婚喪喜慶專業主持講稿',
  '大會主持人專題講稿',
  '晚會主持人專題講稿',
  '會議主席致詞與主持講稿',
  '節目主持人串場講稿',
  '主席介紹貴賓專屬講稿',
  '專題深度研究報告',
  '產業市場分析白皮書',
  'SOP 標準作業流程文件',
  '專案企劃與提案簡報大綱',
  '法規政策與風險檢核清單',
  '教學講義與培訓手冊',
];

const AUDIENCE_OPTIONS = [
  '大會／晚會全體與會貴賓與來賓',
  '企業決策高層與管理團隊',
  '婚喪喜慶親友與家屬賓客',
  '社團／公協會會員與理監事',
  '專案執行與營運人員',
  '客戶簡報與合作提案',
  '教育訓練學員與一般大眾',
];

const DEPTH_OPTIONS: Array<{ id: ResearchDepth; label: string; desc: string }> = [
  { id: 'quick', label: '重點速覽', desc: '約 800–1,200 字，快速掌握結論或精簡講稿' },
  { id: 'standard', label: '專業標準', desc: '約 1,600–2,400 字，完整逐字講稿／研究報告與對照表' },
  { id: 'deep', label: '深度完整', desc: '約 2,600–3,800 字，全流程腳本／深度白皮書與應變指南' },
];

type TemplateGroup = 'all' | 'speech' | 'research';

const TOPIC_TEMPLATES: Array<{
  group: 'speech' | 'research';
  title: string;
  query: string;
  domain: string;
  docType: string;
  depth: ResearchDepth;
}> = [
  {
    group: 'speech',
    title: '婚喪喜慶專業司儀講稿（婚禮／追思／壽宴）',
    query: '台灣婚喪喜慶典禮司儀完整主持講稿：包含婚禮喜宴進場交手、追思告別式莊嚴引禮慰問、長輩壽宴祝壽開場與禁忌禮儀檢核',
    domain: '婚喪喜慶典禮主持（婚禮／追思／壽宴）',
    docType: '婚喪喜慶專業主持講稿',
    depth: 'standard',
  },
  {
    group: 'speech',
    title: '大會主持人「針對專題」全場串場講稿',
    query: '大型產業年會與「AI 數位轉型與永續經營」專題論壇大會主持人講稿：開場定調、專題引言、講者串場與圓滿閉幕詞',
    domain: '大會典禮與專題論壇主持',
    docType: '大會主持人專題講稿',
    depth: 'standard',
  },
  {
    group: 'speech',
    title: '晚會主持人「專題主題」開場與高潮講稿',
    query: '企業尾牙春酒暨感恩晚會主持人針對年度主題之專業講稿：開場熱場、舉杯敬酒、摸彩大獎懸念帶動與溫馨壓軸收尾',
    domain: '晚會活動與尾牙春酒主持',
    docType: '晚會主持人專題講稿',
    depth: 'standard',
  },
  {
    group: 'speech',
    title: '會議主席致詞、議程推進與總結講稿',
    query: '企業年會／理監事會／會員大會會議主席完整講稿：隆重開幕致詞、宣布開會與議程導引、決議重點凝聚與結語感謝',
    domain: '會議主席與貴賓介紹講稿',
    docType: '會議主席致詞與主持講稿',
    depth: 'standard',
  },
  {
    group: 'speech',
    title: '節目主持人表演介紹與互動訪談講稿',
    query: '大型聯歡活動節目主持人串場講稿：開場鼓陣／樂團／舞蹈節目介紹、台下互動問答暖場、換場救場話術與壓軸節目預告',
    domain: '節目主持與舞台表演串場',
    docType: '節目主持人串場講稿',
    depth: 'quick',
  },
  {
    group: 'speech',
    title: '主席介紹貴賓專屬講稿（稱謂與貢獻致敬）',
    query: '正式典禮與專題大會「主席介紹貴賓」標準示範講稿：政商產學多重頭銜排序介紹、貴賓經歷亮點讚揚、誠摯邀請致詞與致謝詞',
    domain: '會議主席與貴賓介紹講稿',
    docType: '主席介紹貴賓專屬講稿',
    depth: 'quick',
  },
  {
    group: 'speech',
    title: 'AI 提供的專屬客製講稿（萬用專題提詞版）',
    query: 'AI 智慧輔助撰寫年度盛會專題主講與主持講稿：含口語提詞段落、【停頓／掌聲／音效】舞台標記與 30 秒精簡應變版',
    domain: '大會典禮與專題論壇主持',
    docType: 'AI 專屬客製講稿（萬用提詞版）',
    depth: 'standard',
  },
  {
    group: 'research',
    title: '2026 台灣中小企業 AI 導入實戰白皮書',
    query: '2026 台灣中小企業導入生成式 AI 與自動化工具之成本效益、政府補助與成功案例分析',
    domain: '人工智慧與數位轉型',
    docType: '產業市場分析白皮書',
    depth: 'standard',
  },
  {
    group: 'research',
    title: '餐飲連鎖加盟 SOP 與食安法規合規手冊',
    query: '台灣餐飲門市標準化營運 SOP、中央廚房食安法規 GHP 檢核重點與加盟管理制度',
    domain: '企業營運與餐飲零售',
    docType: 'SOP 標準作業流程文件',
    depth: 'standard',
  },
  {
    group: 'research',
    title: '長照 3.0 與銀髮健康產業商機專題',
    query: '台灣高齡社會長照政策最新趨勢、銀髮健康照護科技與社區據點營運模式專題報告',
    domain: '醫療健康與銀髮長照',
    docType: '專題深度研究報告',
    depth: 'standard',
  },
  {
    group: 'research',
    title: '企業 ESG 碳盤查實務與補助指南',
    query: '台灣企業溫室氣體碳盤查 ISO 14064-1 實務步驟、減碳路徑與經濟部補助申請文件整理',
    domain: '製造工程與ESG永續',
    docType: '法規政策與風險檢核清單',
    depth: 'standard',
  },
  {
    group: 'research',
    title: '直播電商與短影音帶貨企劃大綱',
    query: '台灣零售品牌直播帶貨營運架構、主播腳本設計、轉單漏斗與法規廣告標示注意事項',
    domain: '行銷直播與電商經營',
    docType: '專案企劃與提案簡報大綱',
    depth: 'quick',
  },
];

const QUICK_FOLLOWUPS = [
  '請將這份內容改寫成「會議主席 2 分鐘正式開幕致詞講稿」，附上【停頓】【掌聲】提示',
  '請依本專題撰寫「主席介紹貴賓」的隆重專屬介紹詞（含稱謂禮節與邀請上台語句）',
  '請改寫成「大會／晚會節目主持人」口語提詞機逐字稿（自然流暢、好唸順口）',
  '請將這份文件濃縮成「10 頁高管簡報大綱」，每頁條列標題與 3 個重點',
  '請針對本主題補充「臨場超時／冷場應變話術與禮儀風險檢核表」',
  '請將核心結論與致詞重點翻譯成專業英文 Executive Summary',
];

function formatClientErrorText(raw: unknown, fallback: string): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (!str) return fallback;
  const upper = str.toUpperCase();
  if (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('429') ||
    upper.includes('EXCEEDED YOUR CURRENT QUOTA')
  ) {
    return '目前 AI 服務的使用額度已達上限（代碼 429）。請稍候約 1 分鐘後再重新嘗試；若經常需要使用，建議至 AI Studio 的「Settings > Secrets」切換為已啟用計費的 API 金鑰以提高額度。';
  }
  if (upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return '目前的 AI API 金鑰無效或權限不足，請至 AI Studio 的「Settings > Secrets」確認設定。';
  }
  if (str.startsWith('{') && str.endsWith('}')) {
    try {
      const obj = JSON.parse(str);
      const msg = obj?.error?.message || obj?.message;
      if (typeof msg === 'string' && msg.trim()) {
        return `AI 服務回傳提示：${msg.trim()}`;
      }
    } catch {
      // fall through
    }
    return fallback;
  }
  return str;
}

function loadSavedDocs(): SavedResearchDocument[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveDocsToStorage(docs: SavedResearchDocument[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(docs.slice(0, 60)));
  } catch {
    // ignore quota error
  }
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    keyIdx += 1;
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyIdx}`} className="font-bold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyIdx}`}
          className="px-1.5 py-0.5 rounded bg-slate-500/15 font-mono text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`a-${keyIdx}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-sky-400/70 underline-offset-2 text-sky-500 hover:text-sky-400"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const SafeMarkdownRenderer: React.FC<{
  markdown: string;
  paperMode: boolean;
}> = ({ markdown, paperMode }) => {
  const blocks = useMemo(() => {
    const lines = markdown.split(/\r?\n/);
    const result: Array<
      | { type: 'h1'; text: string }
      | { type: 'h2'; id: string; text: string }
      | { type: 'h3'; id: string; text: string }
      | { type: 'hr' }
      | { type: 'quote'; lines: string[] }
      | { type: 'ul'; items: string[] }
      | { type: 'ol'; items: string[] }
      | { type: 'table'; headers: string[]; rows: string[][] }
      | { type: 'p'; text: string }
    > = [];

    let i = 0;
    let secIdx = 0;

    while (i < lines.length) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
        result.push({ type: 'hr' });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('# ')) {
        result.push({ type: 'h1', text: trimmed.replace(/^#\s+/, '').trim() });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        secIdx += 1;
        result.push({
          type: 'h2',
          id: `sec-${secIdx}`,
          text: trimmed.replace(/^##\s+/, '').trim(),
        });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        secIdx += 1;
        result.push({
          type: 'h3',
          id: `sec-${secIdx}`,
          text: trimmed.replace(/^###\s+/, '').trim(),
        });
        i += 1;
        continue;
      }

      // Markdown table
      if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().includes('---')) {
        const parseRow = (rowStr: string) =>
          rowStr
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

        const headers = parseRow(trimmed);
        i += 2; // skip separator
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseRow(lines[i]));
          i += 1;
        }
        result.push({ type: 'table', headers, rows });
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        result.push({ type: 'quote', lines: quoteLines });
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i += 1;
        }
        result.push({ type: 'ul', items });
        continue;
      }

      // Ordered list
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i += 1;
        }
        result.push({ type: 'ol', items });
        continue;
      }

      // Paragraph
      const pLines: string[] = [trimmed];
      i += 1;
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].trim().startsWith('#') &&
        !lines[i].trim().startsWith('|') &&
        !lines[i].trim().startsWith('>') &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim()) &&
        !/^---+$/.test(lines[i].trim())
      ) {
        pLines.push(lines[i].trim());
        i += 1;
      }
      result.push({ type: 'p', text: pLines.join(' ') });
    }

    return result;
  }, [markdown]);

  const h1Class = paperMode
    ? 'text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 pb-3 border-b border-slate-200 mb-5'
    : 'text-2xl sm:text-3xl font-extrabold tracking-tight text-white pb-3 border-b border-slate-800 mb-5';
  const h2Class = paperMode
    ? 'text-lg sm:text-xl font-bold text-slate-900 mt-7 mb-3 pt-2 border-t border-slate-100 scroll-mt-24'
    : 'text-lg sm:text-xl font-bold text-sky-300 mt-7 mb-3 pt-2 border-t border-slate-800/80 scroll-mt-24';
  const h3Class = paperMode
    ? 'text-base font-bold text-slate-800 mt-5 mb-2 scroll-mt-24'
    : 'text-base font-bold text-slate-100 mt-5 mb-2 scroll-mt-24';
  const bodyClass = paperMode
    ? 'text-[15px] leading-relaxed text-slate-700 mb-3.5'
    : 'text-[15px] leading-relaxed text-slate-200 mb-3.5';

  return (
    <div className="space-y-1">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'h1':
            return (
              <h1 key={idx} className={h1Class}>
                {renderInlineMarkdown(block.text)}
              </h1>
            );
          case 'h2':
            return (
              <h2 key={idx} id={block.id} className={h2Class}>
                {renderInlineMarkdown(block.text)}
              </h2>
            );
          case 'h3':
            return (
              <h3 key={idx} id={block.id} className={h3Class}>
                {renderInlineMarkdown(block.text)}
              </h3>
            );
          case 'hr':
            return (
              <hr
                key={idx}
                className={paperMode ? 'my-5 border-slate-200' : 'my-5 border-slate-800'}
              />
            );
          case 'quote':
            return (
              <blockquote
                key={idx}
                className={`my-4 pl-4 py-2.5 pr-3 border-l-4 rounded-r-lg text-sm leading-relaxed ${
                  paperMode
                    ? 'border-sky-600 bg-sky-50 text-slate-700'
                    : 'border-sky-500 bg-sky-950/35 text-slate-200'
                }`}
              >
                {block.lines.map((line, lIdx) => (
                  <p key={lIdx}>{renderInlineMarkdown(line)}</p>
                ))}
              </blockquote>
            );
          case 'ul':
            return (
              <ul
                key={idx}
                className={`list-disc pl-5 space-y-1.5 mb-4 text-[15px] leading-relaxed ${
                  paperMode ? 'text-slate-700' : 'text-slate-200'
                }`}
              >
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol
                key={idx}
                className={`list-decimal pl-5 space-y-1.5 mb-4 text-[15px] leading-relaxed ${
                  paperMode ? 'text-slate-700' : 'text-slate-200'
                }`}
              >
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <div key={idx} className="my-5 overflow-x-auto rounded-lg border border-slate-700/60">
                <table className="w-full text-sm text-left border-collapse">
                  <thead
                    className={
                      paperMode
                        ? 'bg-slate-100 text-slate-900 border-b border-slate-300'
                        : 'bg-slate-900 text-slate-100 border-b border-slate-700'
                    }
                  >
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={hIdx} className="px-3.5 py-2.5 font-bold whitespace-nowrap">
                          {renderInlineMarkdown(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody
                    className={
                      paperMode
                        ? 'divide-y divide-slate-200 bg-white text-slate-700'
                        : 'divide-y divide-slate-800 bg-slate-950/60 text-slate-200'
                    }
                  >
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {block.headers.map((_, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 align-top leading-relaxed">
                            {renderInlineMarkdown(row[cIdx] || '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'p':
            return (
              <p key={idx} className={bodyClass}>
                {renderInlineMarkdown(block.text)}
              </p>
            );
          default:
            return null;
        }
      })}
    </div>
  );
};

function escapeHtmlForWordDoc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintableWordHtml(doc: SavedResearchDocument): string {
  const safeTitle = escapeHtmlForWordDoc(doc.title);
  const metaLine = escapeHtmlForWordDoc(
    `領域：${doc.domain} ｜ 文件格式：${doc.docType} ｜ 對象：${doc.audience} ｜ 產生時間：${new Date(
      doc.generatedAt
    ).toLocaleString('zh-TW')}`
  );

  const lines = doc.markdown.split(/\r?\n/);
  const bodyHtml = lines
    .map((line) => {
      const t = line.trim();
      if (!t) return '<br/>';
      if (t.startsWith('# ')) return `<h1>${escapeHtmlForWordDoc(t.slice(2))}</h1>`;
      if (t.startsWith('## ')) return `<h2>${escapeHtmlForWordDoc(t.slice(3))}</h2>`;
      if (t.startsWith('### ')) return `<h3>${escapeHtmlForWordDoc(t.slice(4))}</h3>`;
      return `<p>${escapeHtmlForWordDoc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
    })
    .join('\n');

  const sourcesHtml =
    doc.sources.length > 0
      ? `<h2>參考資料與即時查證來源</h2><ul>${doc.sources
          .map(
            (s) =>
              `<li><a href="${escapeHtmlForWordDoc(s.uri)}">${escapeHtmlForWordDoc(
                s.title
              )}</a> (${escapeHtmlForWordDoc(s.domain)})</li>`
          )
          .join('')}</ul>`
      : '';

  const notesHtml = doc.userNotes?.trim()
    ? `<h2>個人研究備註</h2><p>${escapeHtmlForWordDoc(doc.userNotes).replace(/\n/g, '<br/>')}</p>`
    : '';

  const followupsHtml =
    doc.followups && doc.followups.length > 0
      ? `<h2>AI 延伸研究與改寫補充</h2>${doc.followups
          .map(
            (f) =>
              `<h3>${escapeHtmlForWordDoc(f.question)}</h3><pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtmlForWordDoc(
                f.answerMarkdown
              )}</pre>`
          )
          .join('')}`
      : '';

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: "Microsoft JhengHei", "PingFang TC", sans-serif; line-height: 1.7; color: #1e293b; max-width: 820px; margin: 24px auto; padding: 0 20px; }
    h1 { font-size: 24px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; }
    h2 { font-size: 18px; color: #0369a1; margin-top: 24px; }
    h3 { font-size: 15px; color: #334155; margin-top: 16px; }
    .meta { color: #475569; font-size: 12px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="meta">${metaLine}</div>
  ${bodyHtml}
  ${notesHtml}
  ${followupsHtml}
  ${sourcesHtml}
</body>
</html>`;
}

export const AiResearchDocsView: React.FC<AiResearchDocsViewProps> = ({
  defaultDisplayName = '',
  onExit,
  exitLabel = '返回主系統',
}) => {
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState(DOMAIN_OPTIONS[0]);
  const [docType, setDocType] = useState(DOC_TYPE_OPTIONS[0]);
  const [depth, setDepth] = useState<ResearchDepth>('standard');
  const [audience, setAudience] = useState(AUDIENCE_OPTIONS[0]);
  const [extraNotes, setExtraNotes] = useState('');
  const [focusUrlInput, setFocusUrlInput] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<SavedResearchDocument | null>(null);
  const [savedDocs, setSavedDocs] = useState<SavedResearchDocument[]>(() => loadSavedDocs());
  const [libraryFilter, setLibraryFilter] = useState('');
  const [activeSidebarTab, setActiveSidebarTab] = useState<'library' | 'toc' | 'sources'>('library');
  const [paperMode, setPaperMode] = useState(true);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [followupInput, setFollowupInput] = useState('');
  const [followupLoading, setFollowupLoading] = useState(false);
  const [followupError, setFollowupError] = useState<string | null>(null);
  const [templateGroup, setTemplateGroup] = useState<TemplateGroup>('all');

  const visibleTemplates = useMemo(() => {
    if (templateGroup === 'all') return TOPIC_TEMPLATES;
    return TOPIC_TEMPLATES.filter((t) => t.group === templateGroup);
  }, [templateGroup]);

  const resultTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveDocsToStorage(savedDocs);
  }, [savedDocs]);

  const filteredSavedDocs = useMemo(() => {
    const kw = libraryFilter.trim().toLowerCase();
    if (!kw) return savedDocs;
    return savedDocs.filter(
      (d) =>
        d.title.toLowerCase().includes(kw) ||
        d.query.toLowerCase().includes(kw) ||
        d.domain.toLowerCase().includes(kw) ||
        d.docType.toLowerCase().includes(kw)
    );
  }, [savedDocs, libraryFilter]);

  const isCurrentDocSaved = useMemo(() => {
    if (!activeDoc) return false;
    return savedDocs.some((d) => d.id === activeDoc.id);
  }, [activeDoc, savedDocs]);

  const runSearch = async (override?: {
    query?: string;
    domain?: string;
    docType?: string;
    depth?: ResearchDepth;
  }) => {
    const finalQuery = (override?.query ?? query).trim();
    if (finalQuery.length < 2) {
      setErrorMsg('請輸入至少 2 個字的專題關鍵字或研究主題。');
      return;
    }

    const finalDomain = override?.domain ?? domain;
    const finalDocType = override?.docType ?? docType;
    const finalDepth = override?.depth ?? depth;

    if (override?.query) setQuery(finalQuery);
    if (override?.domain) setDomain(finalDomain);
    if (override?.docType) setDocType(finalDocType);
    if (override?.depth) setDepth(finalDepth);

    const focusUrls = focusUrlInput
      .split(/[\n,\s]+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u))
      .slice(0, 5);

    setLoading(true);
    setErrorMsg(null);
    setFollowupError(null);

    try {
      const res = await fetch('/api/ai-research/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: finalQuery,
          domain: finalDomain,
          docType: finalDocType,
          depth: finalDepth,
          audience,
          extraNotes: extraNotes.trim() || undefined,
          focusUrls: focusUrls.length > 0 ? focusUrls : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.document) {
        throw new Error(data?.error || '專題資料搜尋失敗，請稍後再試。');
      }

      const newDoc: SavedResearchDocument = {
        ...data.document,
        savedAt: new Date().toISOString(),
        userNotes: '',
        followups: [],
      };
      setActiveDoc(newDoc);
      setSavedDocs((prev) => [newDoc, ...prev.filter((d) => d.id !== newDoc.id)].slice(0, 60));
      setActiveSidebarTab(newDoc.sections.length > 0 ? 'toc' : 'sources');

      setTimeout(() => {
        resultTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err: any) {
      setErrorMsg(
        formatClientErrorText(err?.message, '搜尋專題文件時發生錯誤，請稍後重試。')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOrUpdateDoc = (docToSave: SavedResearchDocument) => {
    const stamped: SavedResearchDocument = {
      ...docToSave,
      savedAt: new Date().toISOString(),
    };
    setActiveDoc(stamped);
    setSavedDocs((prev) => {
      const exists = prev.some((d) => d.id === stamped.id);
      if (exists) {
        return prev.map((d) => (d.id === stamped.id ? stamped : d));
      }
      return [stamped, ...prev].slice(0, 60);
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleDeleteSavedDoc = (docId: string) => {
    setSavedDocs((prev) => prev.filter((d) => d.id !== docId));
    if (activeDoc?.id === docId) {
      setActiveDoc(null);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!activeDoc) return;
    const sourcesText =
      activeDoc.sources.length > 0
        ? `\n\n---\n### 參考資料來源\n${activeDoc.sources
            .map((s, idx) => `${idx + 1}. ${s.title} - ${s.uri}`)
            .join('\n')}`
        : '';
    try {
      await navigator.clipboard.writeText(`${activeDoc.markdown}${sourcesText}`);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
    } catch {
      // ignore clipboard fallback
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activeDoc) return;
    const safeName = activeDoc.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || 'ai_research_doc';
    const sourcesSection =
      activeDoc.sources.length > 0
        ? `\n\n---\n## 參考資料與即時查證來源\n${activeDoc.sources
            .map((s, idx) => `${idx + 1}. [${s.title}](${s.uri}) (${s.domain})`)
            .join('\n')}`
        : '';
    const notesSection = activeDoc.userNotes?.trim()
      ? `\n\n---\n## 個人研究備註\n${activeDoc.userNotes.trim()}`
      : '';
    const followupsSection =
      activeDoc.followups && activeDoc.followups.length > 0
        ? `\n\n---\n## AI 延伸研究與改寫補充\n${activeDoc.followups
            .map((f) => `### ${f.question}\n\n${f.answerMarkdown}`)
            .join('\n\n')}`
        : '';

    const blob = new Blob(
      [`${activeDoc.markdown}${notesSection}${followupsSection}${sourcesSection}`],
      { type: 'text/markdown;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWordDoc = () => {
    if (!activeDoc) return;
    const safeName = activeDoc.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || 'ai_research_doc';
    const html = buildPrintableWordHtml(activeDoc);
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRunFollowup = async (customQuestion?: string) => {
    if (!activeDoc) return;
    const q = (customQuestion ?? followupInput).trim();
    if (!q) return;

    setFollowupLoading(true);
    setFollowupError(null);
    if (!customQuestion) setFollowupInput('');

    try {
      const res = await fetch('/api/ai-research/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentTitle: activeDoc.title,
          documentMarkdown: activeDoc.markdown,
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.result) {
        throw new Error(data?.error || 'AI 延伸分析失敗，請稍後再試。');
      }

      const entry: ResearchFollowupEntry = {
        id: `FU-${Date.now().toString(36).toUpperCase()}`,
        question: data.result.question,
        answerMarkdown: data.result.answerMarkdown,
        sources: data.result.sources || [],
        searchQueries: data.result.searchQueries || [],
        generatedAt: data.result.generatedAt,
      };

      const updated: SavedResearchDocument = {
        ...activeDoc,
        followups: [...(activeDoc.followups || []), entry],
        savedAt: new Date().toISOString(),
      };
      setActiveDoc(updated);
      setSavedDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err: any) {
      setFollowupError(
        formatClientErrorText(err?.message, '延伸追問發生錯誤，請稍後重試。')
      );
    } finally {
      setFollowupLoading(false);
    }
  };

  const handleNotesChange = (nextNotes: string) => {
    if (!activeDoc) return;
    const updated: SavedResearchDocument = { ...activeDoc, userNotes: nextNotes };
    setActiveDoc(updated);
    setSavedDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0D1424]/95 backdrop-blur-md border-b border-slate-800 print:hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
              AI 專業專題資料文件搜尋
            </span>
          </div>

          <div className="hidden md:flex items-center gap-4 text-xs text-slate-400">
            <span>即時網路查證引證</span>
            <span className="text-slate-700">|</span>
            <span>專題書庫：{savedDocs.length} 份文件</span>
            {defaultDisplayName && (
              <>
                <span className="text-slate-700">|</span>
                <span className="text-slate-300 font-semibold">{defaultDisplayName}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Search & Research Composer */}
        <section className="bg-[#10182A] border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                搜尋與彙整專業專題資料文件
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                輸入研究主題或專業關鍵字，系統自動檢索最新公開資訊、附上可點擊引證來源，並整理成可下載 Word / Markdown 與列印的專業文件。
              </p>
            </div>
            {activeDoc && (
              <button
                type="button"
                onClick={() => {
                  setActiveDoc(null);
                  setQuery('');
                  setErrorMsg(null);
                }}
                className="self-start sm:self-auto px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新建專題搜尋</span>
              </button>
            )}
          </div>

          {/* Primary Search Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="例如：2026 台灣長照 3.0 政策補助與銀髮健康產業商機、餐飲加盟食安 SOP..."
                className="w-full h-12 pl-10 pr-4 rounded-lg bg-white text-black placeholder:text-slate-500 text-sm font-medium border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-12 px-6 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI 檢索撰寫中...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>搜尋並產生專題文件</span>
                </>
              )}
            </button>
          </form>

          {/* Compact Filter Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-400">專業領域</span>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white text-black text-sm font-medium border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {DOMAIN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-400">文件格式</span>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white text-black text-sm font-medium border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {DOC_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-400">目標讀者</span>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white text-black text-sm font-medium border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-400">研究深度</span>
              <div className="grid grid-cols-3 gap-1.5">
                {DEPTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.desc}
                    onClick={() => setDepth(opt.id)}
                    className={`h-10 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      depth === opt.id
                        ? 'bg-sky-600 text-white border-sky-400'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Advanced Scope */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{showAdvanced ? '收合進階條件（補充需求與指定網址）' : '展開進階條件（補充角度／指定參考網址）'}</span>
            </button>

            {showAdvanced && (
              <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-400">
                    補充研究重點或指定比較項目（選填）
                  </span>
                  <textarea
                    rows={3}
                    value={extraNotes}
                    onChange={(e) => setExtraNotes(e.target.value)}
                    placeholder="例如：著重台灣 2025–2026 最新法規修訂、列出導入預算區間與 30/60/90 天執行計畫..."
                    className="w-full p-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-400">
                    指定優先參考網址（選填，每行一個 https:// 網址，最多 5 筆）
                  </span>
                  <textarea
                    rows={3}
                    value={focusUrlInput}
                    onChange={(e) => setFocusUrlInput(e.target.value)}
                    placeholder="https://example.gov.tw/report&#10;https://example.org/whitepaper"
                    className="w-full p-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-sm font-mono border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </label>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-sm font-medium">
              {errorMsg}
            </div>
          )}

          {/* Quick Templates when no active doc */}
          {!activeDoc && !loading && (
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-300">
                  專題研究與主持講稿快捷範本（涵蓋婚喪喜慶、大會／晚會主持、會議主席、節目主持、主席介紹貴賓與 AI 講稿）
                </div>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                  {(
                    [
                      { id: 'all', label: '全部範本' },
                      { id: 'speech', label: '主持與主席講稿' },
                      { id: 'research', label: '產業專題文件' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTemplateGroup(tab.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                        templateGroup === tab.id
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleTemplates.map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() =>
                      void runSearch({
                        query: tpl.query,
                        domain: tpl.domain,
                        docType: tpl.docType,
                        depth: tpl.depth,
                      })
                    }
                    className="text-left p-3.5 rounded-lg bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-sky-500/50 transition-colors cursor-pointer group"
                  >
                    <div className="text-sm font-bold text-slate-100 group-hover:text-sky-300 transition-colors">
                      {tpl.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-400 line-clamp-2">{tpl.query}</div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{tpl.domain}</span>
                      <span className="text-sky-400 font-semibold">{tpl.docType}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Workspace Split: Sidebar (Library / TOC / Sources) + Main Document Reader */}
        <div ref={resultTopRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail */}
          <aside className="lg:col-span-4 xl:col-span-3 bg-[#10182A] border border-slate-800 rounded-xl overflow-hidden print:hidden lg:sticky lg:top-20">
            <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60">
              <button
                type="button"
                onClick={() => setActiveSidebarTab('library')}
                className={`py-3 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  activeSidebarTab === 'library'
                    ? 'border-sky-400 text-sky-300 bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>書庫 ({savedDocs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSidebarTab('toc')}
                className={`py-3 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  activeSidebarTab === 'toc'
                    ? 'border-sky-400 text-sky-300 bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>目錄 ({activeDoc?.sections.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSidebarTab('sources')}
                className={`py-3 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  activeSidebarTab === 'sources'
                    ? 'border-sky-400 text-sky-300 bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>來源 ({activeDoc?.sources.length || 0})</span>
              </button>
            </div>

            <div className="p-4 max-h-[68vh] overflow-y-auto space-y-3">
              {activeSidebarTab === 'library' && (
                <>
                  <input
                    type="text"
                    value={libraryFilter}
                    onChange={(e) => setLibraryFilter(e.target.value)}
                    placeholder="篩選已儲存的專題文件..."
                    className="w-full h-9 px-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-xs border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {filteredSavedDocs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      {savedDocs.length === 0
                        ? '尚未儲存任何專題文件，完成搜尋後將自動收藏於此。'
                        : '查無符合關鍵字的已存文件。'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredSavedDocs.map((doc) => {
                        const isSelected = activeDoc?.id === doc.id;
                        return (
                          <div
                            key={doc.id}
                            className={`p-3 rounded-lg border transition-colors ${
                              isSelected
                                ? 'bg-sky-950/50 border-sky-500/60'
                                : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveDoc(doc)}
                              className="w-full text-left cursor-pointer"
                            >
                              <div className="text-xs font-bold text-slate-100 line-clamp-2">
                                {doc.title}
                              </div>
                              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                                <span>{doc.docType}</span>
                                <span className="tabular-nums">
                                  {new Date(doc.generatedAt).toLocaleDateString('zh-TW')}
                                </span>
                              </div>
                            </button>
                            <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                              <span className="text-slate-500 truncate max-w-[140px]">
                                {doc.sources.length} 筆來源
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteSavedDoc(doc.id)}
                                className="text-slate-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>刪除</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeSidebarTab === 'toc' && (
                <>
                  {!activeDoc || activeDoc.sections.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      產生或開啟專題文件後，此處將顯示可點擊跳轉的章節目錄。
                    </div>
                  ) : (
                    <nav className="space-y-1" aria-label="文件章節目錄">
                      {activeDoc.sections.map((sec) => (
                        <a
                          key={sec.id}
                          href={`#${sec.id}`}
                          className={`block py-1.5 px-2.5 rounded-md text-xs transition-colors hover:bg-slate-800 hover:text-sky-300 ${
                            sec.level === 3 ? 'pl-5 text-slate-400' : 'font-semibold text-slate-200'
                          }`}
                        >
                          {sec.title}
                        </a>
                      ))}
                    </nav>
                  )}
                </>
              )}

              {activeSidebarTab === 'sources' && (
                <>
                  {!activeDoc ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      搜尋專題後，此處將顯示 AI 實際查證的網路引證連結與檢索關鍵字。
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeDoc.searchQueries.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-400">
                            AI 實際執行檢索關鍵字
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeDoc.searchQueries.map((q, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-300"
                              >
                                {q}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-slate-400">
                          查證來源網頁（{activeDoc.sources.length} 筆）
                        </div>
                        {activeDoc.sources.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            本次回應未附帶額外外部網址引證。
                          </p>
                        ) : (
                          activeDoc.sources.map((src, idx) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block p-2.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 transition-colors"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-semibold text-sky-300 line-clamp-2">
                                  {idx + 1}. {src.title}
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                              </div>
                              <div className="mt-1 text-[11px] text-slate-500 truncate">
                                {src.domain || src.uri}
                              </div>
                            </a>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>

          {/* Main Document Area */}
          <section className="lg:col-span-8 xl:col-span-9 space-y-5">
            {loading && (
              <div className="bg-[#10182A] border border-slate-800 rounded-xl p-10 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto" />
                <div className="text-base font-bold text-white">
                  正在進行即時網路搜尋與專業專題文件彙整...
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  系統正檢索最新公開資料、比對事實與整理結構化表格，深度報告約需 10～25 秒完成。
                </p>
              </div>
            )}

            {!loading && !activeDoc && (
              <div className="bg-[#10182A] border border-slate-800 rounded-xl p-10 text-center space-y-3">
                <FileText className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="text-base font-bold text-slate-200">
                  準備好撰寫您的下一份專業專題文件
                </div>
                <p className="text-sm text-slate-400 max-w-lg mx-auto">
                  在上方輸入任意主題、選擇文件格式（研究報告、白皮書、SOP、提案大綱、法規檢核表或教學手冊），即可即時產出附帶查證來源的完整文件，或從左側「書庫」重新開啟歷史文件。
                </p>
              </div>
            )}

            {!loading && activeDoc && (
              <>
                {/* Document Action Bar */}
                <div className="bg-[#10182A] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-bold text-sky-300">{activeDoc.domain}</span>
                    <span>·</span>
                    <span>{activeDoc.docType}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {new Date(activeDoc.generatedAt).toLocaleString('zh-TW')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaperMode((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      {paperMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                      <span>{paperMode ? '深色閱讀' : '白紙閱讀'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedNotice ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedNotice ? '已複製全文' : '複製全文'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadWordDoc}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>下載 Word</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Markdown</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>列印 / PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveOrUpdateDoc(activeDoc)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{savedNotice ? '已更新書庫' : isCurrentDocSaved ? '已收藏' : '收藏'}</span>
                    </button>
                  </div>
                </div>

                {/* Reading Sheet */}
                <article
                  className={`rounded-xl border p-6 sm:p-8 lg:p-10 shadow-sm ${
                    paperMode
                      ? 'bg-white text-slate-900 border-slate-200'
                      : 'bg-[#0F172A] text-slate-100 border-slate-800'
                  }`}
                >
                  <SafeMarkdownRenderer markdown={activeDoc.markdown} paperMode={paperMode} />

                  {/* Grounded Sources Footer inside Document */}
                  {activeDoc.sources.length > 0 && (
                    <div
                      className={`mt-8 pt-6 border-t ${
                        paperMode ? 'border-slate-200' : 'border-slate-800'
                      }`}
                    >
                      <h2
                        className={`text-base font-bold mb-3 flex items-center gap-2 ${
                          paperMode ? 'text-slate-900' : 'text-sky-300'
                        }`}
                      >
                        <Globe className="w-4 h-4" />
                        <span>即時查證與參考資料來源（{activeDoc.sources.length} 筆）</span>
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {activeDoc.sources.map((src, idx) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-2 transition-colors ${
                              paperMode
                                ? 'bg-slate-50 hover:bg-sky-50 border-slate-200 text-slate-800'
                                : 'bg-slate-900/70 hover:bg-slate-800 border-slate-800 text-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold line-clamp-1">
                                {idx + 1}. {src.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {src.domain || src.uri}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </article>

                {/* Personal Research Notes */}
                <div className="bg-[#10182A] border border-slate-800 rounded-xl p-5 space-y-2.5 print:hidden">
                  <div className="text-xs font-bold text-slate-300">
                    個人專題筆記與修訂備註（自動同步儲存至書庫，匯出 Word 時一併附帶）
                  </div>
                  <textarea
                    rows={3}
                    value={activeDoc.userNotes || ''}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    placeholder="在此記錄您的專案心得、客戶需求重點或內部會議結論..."
                    className="w-full p-3 rounded-lg bg-white text-black placeholder:text-slate-500 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                {/* AI Follow-Up & Repurposing Workbench */}
                <div className="bg-[#10182A] border border-slate-800 rounded-xl p-5 space-y-4 print:hidden">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-sky-400" />
                      <span>AI 延伸追問・簡報大綱與改寫工作台</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      針對目前這份專題文件進一步深挖數據、轉成簡報大綱、英文摘要或實務檢核表。
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {QUICK_FOLLOWUPS.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        disabled={followupLoading}
                        onClick={() => void handleRunFollowup(promptText)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-slate-700 text-xs text-slate-200 font-medium cursor-pointer transition-colors"
                      >
                        {promptText.replace(/^請將這份專題文件/, '').replace(/^請/, '')}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRunFollowup();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={followupInput}
                      onChange={(e) => setFollowupInput(e.target.value)}
                      placeholder="輸入延伸問題或改寫指令（例如：幫我補充 2026 年台灣最新法規條文或預算比較表）..."
                      className="flex-1 h-10 px-3.5 rounded-lg bg-white text-black placeholder:text-slate-500 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button
                      type="submit"
                      disabled={followupLoading || !followupInput.trim()}
                      className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {followupLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>送出</span>
                    </button>
                  </form>

                  {followupError && (
                    <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
                      {followupError}
                    </div>
                  )}

                  {activeDoc.followups && activeDoc.followups.length > 0 && (
                    <div className="space-y-4 pt-2 border-t border-slate-800">
                      {activeDoc.followups.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-5 ${
                            paperMode
                              ? 'bg-white text-slate-900 border-slate-200'
                              : 'bg-slate-950/70 text-slate-100 border-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold text-sky-500 mb-3 pb-2 border-b border-slate-200/20 flex items-center justify-between gap-2">
                            <span>追問：{item.question}</span>
                            <span className="text-[11px] font-normal text-slate-500 tabular-nums shrink-0">
                              {new Date(item.generatedAt).toLocaleTimeString('zh-TW')}
                            </span>
                          </div>
                          <SafeMarkdownRenderer
                            markdown={item.answerMarkdown}
                            paperMode={paperMode}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
