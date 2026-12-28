/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { ExecutiveActionItem } from './executiveBoardroomStore.ts';
import { formatGeminiApiError } from './aiResearchDocsService.ts';

export interface TranscriptInputLine {
  speakerName: string;
  speakerTitle?: string;
  roomName?: string;
  text: string;
  createdAt?: string;
}

export interface GeneratedExecutiveMinutes {
  executiveSummary: string;
  keyDecisions: string[];
  breakoutHighlights: Array<{ groupName: string; summary: string }>;
  actionItems: ExecutiveActionItem[];
  risksAndFollowups: string[];
  modelUsed: string;
}

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('伺服器尚未設定 GEMINI_API_KEY，請至 Settings > Secrets 設定後即可啟用 AI 會議紀要。');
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

function sanitizeLine(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export async function generateExecutiveMeetingMinutes(input: {
  meetingTitle: string;
  agenda: string[];
  participants: string[];
  transcript: TranscriptInputLine[];
  todayDateIso?: string;
}): Promise<GeneratedExecutiveMinutes> {
  const cleanTitle = sanitizeLine(input.meetingTitle, 80) || '高管例會';
  const cleanAgenda = (input.agenda || [])
    .map((a) => sanitizeLine(a, 100))
    .filter(Boolean)
    .slice(0, 10);
  const cleanParticipants = (input.participants || [])
    .map((p) => sanitizeLine(p, 48))
    .filter(Boolean)
    .slice(0, 60);
  const cleanTranscript = (input.transcript || [])
    .map((line) => ({
      speakerName: sanitizeLine(line.speakerName, 32) || '與會主管',
      speakerTitle: sanitizeLine(line.speakerTitle, 32),
      roomName: sanitizeLine(line.roomName, 40) || '主會議室',
      text: sanitizeLine(line.text, 500),
      createdAt: sanitizeLine(line.createdAt, 32),
    }))
    .filter((line) => line.text.length > 0)
    .slice(-220);

  if (cleanTranscript.length === 0) {
    throw new Error('目前尚未收到會議發言或逐字稿內容，請先開啟語音轉錄或輸入至少一筆會議發言再生成 AI 紀要。');
  }

  const ai = getGeminiClient();
  const todayStr = (input.todayDateIso || new Date().toISOString()).slice(0, 10);

  const formattedTranscript = cleanTranscript
    .map((line, idx) => {
      const rolePart = line.speakerTitle ? `（${line.speakerTitle}）` : '';
      return `[${idx + 1}] 【${line.roomName}】${line.speakerName}${rolePart}：${line.text}`;
    })
    .join('\n');

  const prompt = [
    `會議名稱：${cleanTitle}`,
    `會議日期：${todayStr}`,
    cleanParticipants.length > 0 ? `與會主管：${cleanParticipants.join('、')}` : '',
    cleanAgenda.length > 0 ? `原訂議程：\n- ${cleanAgenda.join('\n- ')}` : '',
    `\n完整發言與各分組討論逐字稿：\n${formattedTranscript}`,
  ]
    .filter(Boolean)
    .join('\n');

  let response;
  try {
    response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          '你是一位專為台灣企業董事會與高階主管服務的資深秘書長。請使用精準、專業的繁體中文（台灣商務用語），忠實根據提供的會議逐字稿與各分組討論內容，產出結構化高管會議紀要與可直接派工至企業 ERP 代辦系統 (TODO_T) 的具體行動清單。請勿杜撰逐字稿未提及的金額或承諾；若逐字稿有分組討論室（例如 A 組、B 組），請務必在 breakoutHighlights 中逐組彙整重點；行動待辦的 dueDate 請使用 YYYY-MM-DD 格式（若未明說則以會議日期加 7 天推算）。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: '2 到 4 句高管決策摘要，直指核心結論與營運重點。',
            },
            keyDecisions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '本次會議正式達成的決議事項清單。',
            },
            breakoutHighlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  groupName: { type: Type.STRING, description: '分組名稱或主會議室' },
                  summary: { type: Type.STRING, description: '該組討論重點與建議結論' },
                },
                required: ['groupName', 'summary'],
              },
              description: '各分組討論室重點彙整（若無分組可整理主會議室議題分類）。',
            },
            actionItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: '具體可執行的待辦任務標題（15-35字內）' },
                  ownerName: { type: Type.STRING, description: '負責主管姓名或職稱' },
                  department: { type: Type.STRING, description: '負責部門' },
                  priority: { type: Type.STRING, description: '優先級：高、中、低' },
                  dueDate: { type: Type.STRING, description: '預計完成日 YYYY-MM-DD' },
                  detail: { type: Type.STRING, description: '驗收標準或執行細節說明' },
                },
                required: ['title', 'ownerName', 'department', 'priority', 'dueDate', 'detail'],
              },
              description: '可直接匯入 ERP 代辦事項 (TODO_T) 的具體行動清單。',
            },
            risksAndFollowups: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '待確認風險、跨部門卡點或下次例會追蹤項目。',
            },
          },
          required: [
            'executiveSummary',
            'keyDecisions',
            'breakoutHighlights',
            'actionItems',
            'risksAndFollowups',
          ],
        },
      },
    });
  } catch (err) {
    throw formatGeminiApiError(err);
  }

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini AI 未回傳有效會議紀要內容，請稍後重試。');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new Error('AI 會議紀要格式解析失敗，請再試一次。');
  }

  const rawActions = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
  const actionItems: ExecutiveActionItem[] = rawActions
    .slice(0, 15)
    .map((item: any) => {
      const rawPrio = String(item?.priority || '中');
      const priority: '高' | '中' | '低' = rawPrio.includes('高')
        ? '高'
        : rawPrio.includes('低')
        ? '低'
        : '中';
      return {
        id: `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        title: sanitizeLine(item?.title, 80) || '待辦執行項目',
        ownerName: sanitizeLine(item?.ownerName, 32) || '待指派主管',
        department: sanitizeLine(item?.department, 32) || '總經理室',
        priority,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.dueDate || '').trim())
          ? String(item.dueDate).trim()
          : todayStr,
        detail: sanitizeLine(item?.detail, 260),
        dispatchedToErp: false,
      };
    });

  const rawHighlights = Array.isArray(parsed.breakoutHighlights) ? parsed.breakoutHighlights : [];
  const breakoutHighlights = rawHighlights
    .slice(0, 10)
    .map((h: any) => ({
      groupName: sanitizeLine(h?.groupName, 48) || '主會議室',
      summary: sanitizeLine(h?.summary, 320),
    }))
    .filter((h) => h.summary.length > 0);

  return {
    executiveSummary: sanitizeLine(parsed.executiveSummary, 600),
    keyDecisions: Array.isArray(parsed.keyDecisions)
      ? parsed.keyDecisions.map((d) => sanitizeLine(d, 220)).filter(Boolean).slice(0, 12)
      : [],
    breakoutHighlights,
    actionItems,
    risksAndFollowups: Array.isArray(parsed.risksAndFollowups)
      ? parsed.risksAndFollowups.map((r) => sanitizeLine(r, 220)).filter(Boolean).slice(0, 10)
      : [],
    modelUsed: MODEL_NAME,
  };
}
