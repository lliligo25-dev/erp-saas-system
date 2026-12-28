/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';
const LITE_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

export function formatGeminiApiError(err: unknown): Error & { status?: number } {
  const rawMessage =
    typeof err === 'string'
      ? err
      : typeof (err as any)?.message === 'string'
      ? (err as any).message
      : '';
  let statusCode: number =
    typeof (err as any)?.status === 'number'
      ? (err as any).status
      : typeof (err as any)?.code === 'number'
      ? (err as any).code
      : 500;
  let statusText = typeof (err as any)?.statusText === 'string' ? (err as any).statusText : '';
  let parsedDetail = rawMessage;

  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      const inner = obj?.error || obj;
      if (typeof inner?.code === 'number') statusCode = inner.code;
      if (typeof inner?.status === 'string') statusText = inner.status;
      if (typeof inner?.message === 'string') parsedDetail = inner.message;
    } catch {
      // ignore non-json
    }
  }

  const combined = `${statusCode} ${statusText} ${parsedDetail}`.toUpperCase();
  let friendlyMessage = 'AI 服務暫時無法完成處理，請稍後再試一次。';

  if (
    statusCode === 429 ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('EXCEEDED YOUR CURRENT QUOTA') ||
    combined.includes('RATE LIMIT') ||
    combined.includes('QUOTA')
  ) {
    statusCode = 429;
    friendlyMessage =
      '目前 AI 服務的使用額度已達上限（代碼 429）。請稍候約 1 分鐘後再重新嘗試；若經常需要使用，建議至 AI Studio 的「Settings > Secrets」切換為已啟用計費的 API 金鑰以提高額度。';
  } else if (
    statusCode === 403 ||
    combined.includes('PERMISSION_DENIED') ||
    combined.includes('API_KEY_INVALID') ||
    combined.includes('API KEY NOT VALID')
  ) {
    statusCode = statusCode === 400 ? 400 : 403;
    friendlyMessage =
      '目前的 AI API 金鑰無效或權限不足，請至 AI Studio 的「Settings > Secrets」檢查並確認 GEMINI_API_KEY 設定。';
  } else if (statusCode === 404 || combined.includes('NOT_FOUND')) {
    statusCode = 404;
    friendlyMessage = '目前請求的 AI 模型暫時無法使用，請稍後重試或更新系統模型設定。';
  } else if (
    statusCode === 503 ||
    statusCode === 500 ||
    combined.includes('UNAVAILABLE') ||
    combined.includes('OVERLOADED')
  ) {
    statusCode = 503;
    friendlyMessage = 'AI 伺服器目前處於尖峰忙碌狀態，請稍候幾秒後再點擊重試。';
  } else if (parsedDetail && !parsedDetail.trim().startsWith('{')) {
    friendlyMessage = `AI 處理時發生狀況：${parsedDetail.slice(0, 180)}`;
  }

  const out = new Error(friendlyMessage) as Error & { status?: number };
  out.status = statusCode;
  return out;
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    contents: string;
    thinkingLevel: ThinkingLevel;
    tools?: Array<Record<string, unknown>>;
    systemInstruction: string;
  }
): Promise<{ response: any; modelUsed: string }> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: params.contents,
      config: {
        thinkingConfig: { thinkingLevel: params.thinkingLevel },
        ...(params.tools && params.tools.length > 0 ? { tools: params.tools as any } : {}),
        systemInstruction: params.systemInstruction,
      },
    });
    return { response, modelUsed: MODEL_NAME };
  } catch (primaryErr) {
    const formattedPrimary = formatGeminiApiError(primaryErr);
    if (formattedPrimary.status === 429 || formattedPrimary.status === 503) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      try {
        const fallbackResponse = await ai.models.generateContent({
          model: LITE_FALLBACK_MODEL,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
          },
        });
        return { response: fallbackResponse, modelUsed: LITE_FALLBACK_MODEL };
      } catch (fallbackErr) {
        throw formatGeminiApiError(fallbackErr);
      }
    }
    throw formattedPrimary;
  }
}

export type ResearchDepth = 'quick' | 'standard' | 'deep';

export interface ResearchSearchRequest {
  query: string;
  domain?: string;
  docType?: string;
  depth?: ResearchDepth;
  audience?: string;
  extraNotes?: string;
  focusUrls?: string[];
}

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

export interface ResearchDocumentResult {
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
}

export interface ResearchFollowupRequest {
  documentTitle: string;
  documentMarkdown: string;
  question: string;
}

export interface ResearchFollowupResult {
  question: string;
  answerMarkdown: string;
  sources: ResearchCitationSource[];
  searchQueries: string[];
  modelUsed: string;
  generatedAt: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      '伺服器尚未設定 GEMINI_API_KEY，請至 Settings > Secrets 設定後即可使用 AI 專業專題搜尋。'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeUrls(rawUrls: unknown): string[] {
  if (!Array.isArray(rawUrls)) return [];
  const valid: string[] = [];
  for (const item of rawUrls) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        valid.push(parsed.toString());
      }
    } catch {
      // ignore invalid url
    }
    if (valid.length >= 5) break;
  }
  return valid;
}

function extractDomainFromUrl(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function extractGroundingData(response: any): {
  sources: ResearchCitationSource[];
  searchQueries: string[];
} {
  const metadata = response?.candidates?.[0]?.groundingMetadata;
  const rawChunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];
  const seenUris = new Set<string>();
  const sources: ResearchCitationSource[] = [];

  for (const chunk of rawChunks) {
    const uri = typeof chunk?.web?.uri === 'string' ? chunk.web.uri.trim() : '';
    if (!uri || seenUris.has(uri)) continue;
    seenUris.add(uri);
    const domain = extractDomainFromUrl(uri);
    const title =
      (typeof chunk?.web?.title === 'string' && chunk.web.title.trim()) ||
      domain ||
      '外部參考資料';
    sources.push({ title, uri, domain });
  }

  const rawQueries = Array.isArray(metadata?.webSearchQueries) ? metadata.webSearchQueries : [];
  const searchQueries = rawQueries
    .map((q: unknown) => (typeof q === 'string' ? q.trim() : ''))
    .filter(Boolean)
    .slice(0, 12);

  return { sources, searchQueries };
}

function parseTitleSummaryAndSections(
  markdown: string,
  fallbackTitle: string
): {
  title: string;
  summary: string;
  sections: ResearchSectionItem[];
} {
  const lines = markdown.split(/\r?\n/);
  let title = fallbackTitle;
  const sections: ResearchSectionItem[] = [];
  const summaryLines: string[] = [];
  let inSummarySection = false;
  let sectionIdx = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inSummarySection && summaryLines.length > 0) {
        inSummarySection = false;
      }
      continue;
    }

    if (line.startsWith('# ') && title === fallbackTitle) {
      title = line.replace(/^#\s+/, '').trim() || fallbackTitle;
      continue;
    }

    if (line.startsWith('## ')) {
      const headingText = line.replace(/^##\s+/, '').trim();
      if (headingText) {
        sectionIdx += 1;
        sections.push({
          id: `sec-${sectionIdx}`,
          title: headingText,
          level: 2,
        });
        inSummarySection =
          summaryLines.length === 0 &&
          (headingText.includes('摘要') ||
            headingText.includes('總覽') ||
            headingText.includes('執行') ||
            sectionIdx === 1);
      }
      continue;
    }

    if (line.startsWith('### ')) {
      const headingText = line.replace(/^###\s+/, '').trim();
      if (headingText) {
        sectionIdx += 1;
        sections.push({
          id: `sec-${sectionIdx}`,
          title: headingText,
          level: 3,
        });
      }
      inSummarySection = false;
      continue;
    }

    if (inSummarySection && !line.startsWith('|') && !line.startsWith('---')) {
      summaryLines.push(line.replace(/^[-*>\d.]+\s+/, '').replace(/\*\*/g, ''));
      if (summaryLines.join(' ').length >= 260) {
        inSummarySection = false;
      }
    }
  }

  const summary =
    summaryLines.join(' ').slice(0, 320).trim() ||
    markdown
      .replace(/^#.*$/gm, '')
      .replace(/[*`>|_-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);

  return { title, summary, sections };
}

function getDepthDirective(depth: ResearchDepth): {
  label: string;
  guidance: string;
  thinkingLevel: ThinkingLevel;
} {
  if (depth === 'quick') {
    return {
      label: '重點速覽版',
      guidance: '字數約 800～1,200 字，聚焦核心結論、關鍵數據與立即行動重點，結構簡潔有力。',
      thinkingLevel: ThinkingLevel.LOW,
    };
  }
  if (depth === 'deep') {
    return {
      label: '完整深度專題版',
      guidance:
        '字數約 2,600～3,800 字，完整涵蓋背景脈絡、現況數據、比較表格、案例解析、法規／風險評估、分階段落地路線圖與 KPI 檢核指標。',
      thinkingLevel: ThinkingLevel.MEDIUM,
    };
  }
  return {
    label: '專業專題標準版',
    guidance:
      '字數約 1,600～2,400 字，兼顧深度與可讀性，包含執行摘要、核心趨勢／架構、Markdown 比較表、實務建議與後續檢查清單。',
    thinkingLevel: ThinkingLevel.LOW,
  };
}

export async function generateAiResearchDocument(
  input: ResearchSearchRequest
): Promise<ResearchDocumentResult> {
  const query = sanitizeText(input.query, 300);
  if (query.length < 2) {
    throw new Error('請輸入至少 2 個字的專題關鍵字或研究主題。');
  }

  const domain = sanitizeText(input.domain, 60) || '綜合專業領域';
  const docType = sanitizeText(input.docType, 60) || '專題深度研究報告';
  const depth: ResearchDepth =
    input.depth === 'quick' || input.depth === 'deep' ? input.depth : 'standard';
  const audience = sanitizeText(input.audience, 60) || '企業決策者與實務專業人員';
  const extraNotes = sanitizeText(input.extraNotes, 600);
  const focusUrls = sanitizeUrls(input.focusUrls);
  const depthInfo = getDepthDirective(depth);

  const ai = getGeminiClient();
  const todayStr = new Date().toISOString().slice(0, 10);

  const tools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
  if (focusUrls.length > 0) {
    tools.push({ urlContext: {} });
  }

  const isSpeechDocType =
    docType.includes('講稿') ||
    docType.includes('致詞') ||
    docType.includes('主持') ||
    domain.includes('主持') ||
    domain.includes('婚喪喜慶') ||
    domain.includes('主席');

  const isMemorialTopic =
    query.includes('喪') ||
    query.includes('追思') ||
    query.includes('告別式') ||
    query.includes('公奠') ||
    query.includes('家奠') ||
    extraNotes.includes('追思') ||
    extraNotes.includes('告別式');

  const structureDirectives = isSpeechDocType
    ? [
        '請撰寫一份「可直接上台唸讀、字字順口、禮節得體」的繁體中文（台灣主持與典禮習慣用語）專業講稿文件。若主題涉及專題背景、貴賓經歷或最新時事，請先用 Google 搜尋查證事實資料再融入講稿。',
        isMemorialTopic
          ? '【重要禮節要求】本主題涉及追思／告別式，全文語氣必須莊嚴、溫馨、肅穆、克制感性，嚴禁任何輕浮、喜慶或過度渲染之詞彙。'
          : '【語氣節奏要求】講稿請符合對應場合氛圍，並在關鍵句插入清楚的舞台節奏提示標記（例如：【停頓 2 秒】、【全場掌聲】、【鞠躬致意】、【音樂淡入】、【請貴賓上台】）。',
        '請嚴格遵循以下 Markdown 文件結構：',
        '1. 第一行使用 `# 講稿正式標題`。',
        '2. 第一章 `## 1. 場合定位、語氣基調與預估時長`（說明適用身分：如會議主席／大會主持人／晚會主持人／節目主持人／司儀，預估唸讀分鐘數、站位與儀態提醒）。',
        '3. 第二章 `## 2. 完整上台逐字講稿（提詞機專用版）`（分段撰寫開場白、主題核心闡述／貴賓隆重介紹／專題串場、互動或轉場過渡、結語收尾，每段皆為自然口語可直接唸讀）。',
        '4. 第三章 `## 3. 流程銜接與場控對照表`（使用標準 Markdown 表格 `| 階段 | 預估時間 | 核心口令／重點 | 音控與燈光配合 |`）。',
        '5. 第四章 `## 4. 臨場備用版本與主持禁忌提醒`（提供「30 秒精簡救場版」、超時／冷場應變話術、貴賓稱謂與禮儀禁忌檢核清單）。',
      ]
    : [
        '請務必使用 Google 搜尋查詢最新、具公信力的公開資料、統計數據、官方政策或業界案例，撰寫一份可直接交付閱讀、列印或作為簡報依據的「繁體中文（台灣專業用語）」專題資料文件。',
        '請嚴格遵循以下 Markdown 文件結構：',
        '1. 第一行使用 `# 文件正式標題`（精準專業，不加多餘前綴）。',
        '2. 第一章 `## 1. 執行摘要與核心結論`（3～5 點關鍵洞見，直指決策重點）。',
        '3. 後續章節依文件類型展開（使用 `## 2. ...`、`## 3. ...`、`### ...`），並至少包含一個結構清晰的 Markdown 比較／評估表格（使用標準 `| 欄位 |` 語法）。',
        '4. 包含實務案例、數據佐證（標註年份或來源機構名稱；若查無精確數據請明確標註，切勿編造假數字）。',
        '5. 最後一章提供 `## 實務落地建議與檢核清單`（可直接執行之步驟、風險提醒與推薦延伸閱讀方向）。',
      ];

  const promptParts = [
    `今天日期：${todayStr}`,
    `專題／講稿主題：${query}`,
    `所屬專業領域：${domain}`,
    `目標文件格式：${docType}`,
    `目標聽眾／讀者對象：${audience}`,
    `篇幅深度要求：${depthInfo.label}（${depthInfo.guidance}）`,
    extraNotes ? `補充需求、人物頭銜或指定角度：${extraNotes}` : '',
    focusUrls.length > 0 ? `請優先研讀並整合以下指定參考網址：\n${focusUrls.map((u) => `- ${u}`).join('\n')}` : '',
    '',
    ...structureDirectives,
  ].filter(Boolean);

  const { response, modelUsed } = await callGeminiWithRetry(ai, {
    contents: promptParts.join('\n'),
    thinkingLevel: depthInfo.thinkingLevel,
    tools,
    systemInstruction: isSpeechDocType
      ? '你是一位台灣最資深的典禮總監、金鐘級活動主持人暨企業董事會演說撰稿顧問，精通婚喪喜慶司儀禮節、大型論壇大會專題主持、尾牙春酒晚會帶動、會議主席正式致詞、節目串場訪談，以及隆重得體的貴賓介紹詞。你的講稿字字講究口語節奏、稱謂禮儀與現場張力，可直接放上大字提詞機使用。'
      : '你是一位頂級產業研究總監暨專業技術文件主筆，精通台灣與全球市場趨勢、法規合規、企業管理、科技應用與教學培訓文件撰寫。你必須善用 Google 搜尋取得最新事實資料，以嚴謹、清晰、可落地的繁體中文撰寫結構化專業專題文件。絕不憑空捏造數據、法條編號或不存在的統計數字。',
  });

  const markdown = (response.text ?? '').trim();
  if (!markdown) {
    throw new Error('AI 未能產生專題文件內容，請調整關鍵字後重試。');
  }

  const { sources, searchQueries } = extractGroundingData(response);
  const parsed = parseTitleSummaryAndSections(markdown, `${query}｜${docType}`);

  return {
    id: `DOC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    title: parsed.title,
    query,
    domain,
    docType,
    depth,
    audience,
    summary: parsed.summary,
    markdown,
    sections: parsed.sections,
    sources,
    searchQueries,
    modelUsed,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateAiResearchFollowup(
  input: ResearchFollowupRequest
): Promise<ResearchFollowupResult> {
  const documentTitle = sanitizeText(input.documentTitle, 160) || '專題研究文件';
  const documentMarkdown = sanitizeText(input.documentMarkdown, 14000);
  const question = sanitizeText(input.question, 400);

  if (!question) {
    throw new Error('請輸入要追問或改寫的指令。');
  }
  if (!documentMarkdown) {
    throw new Error('目前沒有可延伸追問的專題文件內容。');
  }

  const ai = getGeminiClient();
  const todayStr = new Date().toISOString().slice(0, 10);

  const prompt = [
    `今天日期：${todayStr}`,
    `原始專題文件標題：${documentTitle}`,
    '--- 原始文件內容摘錄 ---',
    documentMarkdown,
    '--- 結束 ---',
    '',
    `使用者延伸需求／追問：${question}`,
    '',
    '請根據上述文件內容，並在需要最新資訊時使用 Google 搜尋補充查證，以結構清晰的繁體中文 Markdown 回覆（善用標題、條列或表格，可直接複製使用）。',
  ].join('\n');

  const { response, modelUsed } = await callGeminiWithRetry(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    tools: [{ googleSearch: {} }],
    systemInstruction:
      '你是協助高階主管與研究團隊深化專題文件的資深研究分析師，回覆簡潔精準、結構化，使用台灣繁體中文，必要時運用即時搜尋查證最新事實。',
  });

  const answerMarkdown = (response.text ?? '').trim();
  if (!answerMarkdown) {
    throw new Error('AI 未回傳延伸內容，請稍後再試。');
  }

  const { sources, searchQueries } = extractGroundingData(response);

  return {
    question,
    answerMarkdown,
    sources,
    searchQueries,
    modelUsed,
    generatedAt: new Date().toISOString(),
  };
}

export type StageSpeechRole =
  | 'ceremony_mc'
  | 'conference_topic_mc'
  | 'gala_topic_mc'
  | 'meeting_chair'
  | 'program_host'
  | 'chair_vip_intro'
  | 'ai_custom';

export interface StageHostSpeechRequest {
  role: StageSpeechRole;
  eventTitle: string;
  topicOrSegment: string;
  vipInfo?: string;
  tone?: string;
  durationMin?: number;
  ceremonyType?: string;
}

export interface StageHostSpeechResult {
  roleLabel: string;
  scriptText: string;
  cueTip: string;
  estimatedMinutes: number;
  modelUsed: string;
  generatedAt: string;
}

const SPEECH_ROLE_LABELS: Record<StageSpeechRole, string> = {
  ceremony_mc: '婚喪喜慶專業司儀講稿',
  conference_topic_mc: '大會主持人專題講稿',
  gala_topic_mc: '晚會主持人專題講稿',
  meeting_chair: '會議主席致詞講稿',
  program_host: '節目主持人串場講稿',
  chair_vip_intro: '主席介紹貴賓專屬講稿',
  ai_custom: 'AI 專業客製講稿',
};

export async function generateStageHostSpeechScript(
  input: StageHostSpeechRequest
): Promise<StageHostSpeechResult> {
  const role: StageSpeechRole = input.role in SPEECH_ROLE_LABELS ? input.role : 'ai_custom';
  const roleLabel = SPEECH_ROLE_LABELS[role];
  const eventTitle = sanitizeText(input.eventTitle, 120) || '年度盛會典禮';
  const topicOrSegment = sanitizeText(input.topicOrSegment, 300);
  const vipInfo = sanitizeText(input.vipInfo, 300);
  const tone = sanitizeText(input.tone, 60) || '隆重得體、自然口語';
  const ceremonyType = sanitizeText(input.ceremonyType, 60);
  const durationMin = Math.max(1, Math.min(15, Number(input.durationMin) || 2));

  if (!topicOrSegment && !vipInfo) {
    throw new Error('請輸入講稿專題重點、流程環節或貴賓姓名頭銜。');
  }

  const ai = getGeminiClient();
  const isSolemn =
    ceremonyType.includes('追思') ||
    ceremonyType.includes('告別') ||
    tone.includes('莊嚴') ||
    topicOrSegment.includes('追思') ||
    topicOrSegment.includes('告別式');

  const targetCharRange =
    durationMin <= 1
      ? '約 180～260 字'
      : durationMin <= 2
      ? '約 320～480 字'
      : durationMin <= 3
      ? '約 500～700 字'
      : `約 ${durationMin * 180}～${durationMin * 230} 字`;

  const prompt = [
    `講稿身分與類型：${roleLabel}`,
    `活動／會議名稱：${eventTitle}`,
    ceremonyType ? `典禮類別：${ceremonyType}` : '',
    topicOrSegment ? `專題／環節主題：${topicOrSegment}` : '',
    vipInfo ? `貴賓姓名、頭銜與經歷重點：${vipInfo}` : '',
    `語氣風格：${tone}`,
    `預估口語唸讀時長：約 ${durationMin} 分鐘（${targetCharRange}）`,
    '',
    '請直接輸出「可立即貼入大字提詞機上台唸讀」的純文字口語講稿：',
    '- 不要輸出 Markdown 井字號標題或額外前言說明，直接從開口第一句開始寫。',
    '- 適當分段空行，並在關鍵處加入清楚的舞台提示，如【停頓】、【掌聲】、【微笑掃視全場】或【鞠躬致意】。',
    isSolemn
      ? '- 【嚴格禮儀】此為追思告別場合，全程保持莊嚴、溫和、敬重與撫慰人心的語氣，禁止任何歡慶或掌聲提示。'
      : '- 善用台灣正式典禮與主持口語韻律，稱謂順序得體，收尾俐落有力。',
  ]
    .filter(Boolean)
    .join('\n');

  const { response, modelUsed } = await callGeminiWithRetry(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    tools: [{ googleSearch: {} }],
    systemInstruction:
      '你是台灣專業典禮司儀、大型大會與晚會主持人及企業會議主席講稿總監。請直接產出可直接放上提詞機唸讀的繁體中文口語講稿，不加多餘客套說明。',
  });

  const scriptText = (response.text ?? '').trim();
  if (!scriptText) {
    throw new Error('AI 未能產生講稿內容，請稍後重試。');
  }

  return {
    roleLabel,
    scriptText,
    cueTip: isSolemn
      ? '語速放慢、沉穩柔和，換段時略作停頓並配合追思樂音。'
      : '唸至【掌聲】或【停頓】處請與台下目光交流，待音效／掌聲自然收尾再接下一句。',
    estimatedMinutes: durationMin,
    modelUsed,
    generatedAt: new Date().toISOString(),
  };
}

export interface CivicOfficeDraftRequest {
  roleLabel: string;
  officeName: string;
  draftType: string;
  topic: string;
  details?: string;
}

export interface CivicOfficeDraftResult {
  draftType: string;
  content: string;
  modelUsed: string;
  generatedAt: string;
}

export async function generateCivicOfficeDraft(
  input: CivicOfficeDraftRequest
): Promise<CivicOfficeDraftResult> {
  const roleLabel = sanitizeText(input.roleLabel, 40) || '民意代表／里鄰幹部';
  const officeName = sanitizeText(input.officeName, 80) || '地方服務處';
  const draftType = sanitizeText(input.draftType, 80) || '政務與選民服務文稿';
  const topic = sanitizeText(input.topic, 300);
  const details = sanitizeText(input.details, 800);

  if (topic.length < 2) {
    throw new Error('請輸入至少 2 個字的主題、會勘事項或致詞場合。');
  }

  const ai = getGeminiClient();
  const todayStr = new Date().toISOString().slice(0, 10);
  const isSolemn =
    topic.includes('告別式') ||
    topic.includes('追思') ||
    topic.includes('慰問') ||
    topic.includes('喪') ||
    details.includes('追思') ||
    details.includes('告別式');

  const prompt = [
    `今天日期：${todayStr}`,
    `發文／致詞身分：${roleLabel}（${officeName}）`,
    `文稿類型：${draftType}`,
    `核心主題／事件：${topic}`,
    details ? `補充時間地點、單位、對象或數據細節：${details}` : '',
    '',
    '請撰寫一份「可直接發布、唸讀或正式發文使用」的台灣繁體中文專業文稿：',
    '- 用語道地親切又具公信力，完全符合台灣立委、議員、里長、鄰長實務服務場景。',
    '- 若為 LINE 公告或貼文，請排版清楚易讀（適合長輩與里民在手機快速閱讀）；若為質詢／提案／會勘通知，請分點條列「現況問題、具體訴求、權責單位與期望完成期程」；若為致詞稿，請標註【停頓】與稱謂順序。',
    isSolemn
      ? '- 【重要禮節】本內容涉及追思／喪家慰問，全文保持莊嚴、真摯、溫暖克制，切勿出現輕佻或喜慶用語。'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const { response, modelUsed } = await callGeminiWithRetry(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    tools: [{ googleSearch: {} }],
    systemInstruction:
      '你是深耕台灣地方政治與基層行政 20 年的資深國會暨服務處主任，精通立法委員提案質詢、縣市議員會勘協調、里長里政廣播公告及鄰長家戶關懷文案。請直接產出實用、得體、無廢話的繁體中文專業文稿。',
  });

  const content = (response.text ?? '').trim();
  if (!content) {
    throw new Error('AI 未能產生文稿內容，請稍後重試。');
  }

  return {
    draftType,
    content,
    modelUsed,
    generatedAt: new Date().toISOString(),
  };
}


