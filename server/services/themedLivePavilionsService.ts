/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared Backend Persistence Service for the 5 Themed Live Pavilions:
 * 1. Community Sports Live Pavilion (球賽冠名贊助＋親友加油)
 * 2. Street Busker Live Pavilion (街頭藝人線上打賞＋點歌互動)
 * 3. Botanical Adoption Live Garden (植物果樹契作・盆栽代養・收成宅配)
 * 4. Pet Welfare Adoption Live Sanctuary (合法公益認養・飼料贊助・VIP 視訊探視)
 * 5. Aquarium Adoption Live Park (珊瑚復育・錦鯉代養・水母生態守護)
 */

import fs from 'fs';
import path from 'path';

export type PavilionId = 'sports' | 'busker' | 'botanical' | 'pet' | 'aquarium';

export interface SportsMatchState {
  matchTitle: string;
  sportType: string;
  venue: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  periodLabel: string;
  roomId: string;
}

export interface SportsSponsorItem {
  id: string;
  brandName: string;
  tier: '賽事冠名' | '場邊看板' | '茶點應援';
  slogan: string;
  amount: number;
  createdAt: string;
}

export interface SportsCheerItem {
  id: string;
  supporterName: string;
  teamSide: 'home' | 'away';
  teamName: string;
  amount: number;
  message: string;
  createdAt: string;
}

export interface BuskerStageState {
  artistName: string;
  artType: string;
  location: string;
  statusNote: string;
  roomId: string;
}

export interface BuskerRequestItem {
  id: string;
  patronName: string;
  isOnSiteQr: boolean;
  requestTitle: string;
  dedication: string;
  tipAmount: number;
  status: 'queued' | 'performing' | 'done';
  createdAt: string;
}

export interface LivingAdoptionTarget {
  id: string;
  pavilion: 'botanical' | 'pet' | 'aquarium';
  name: string;
  subtitle: string;
  location: string;
  planLabel: string;
  monthlyOrUnitFee: number;
  progressPercent: number;
  progressCaption: string;
  specLines: string[];
  roomId: string;
  adopterCount: number;
  supportTotal: number;
}

export interface PavilionAdoptionRecord {
  id: string;
  pavilion: 'botanical' | 'pet' | 'aquarium';
  targetId: string;
  targetName: string;
  actionType: string;
  memberName: string;
  phone: string;
  amount: number;
  plaqueOrNote: string;
  deliveryOrVisitInfo: string;
  createdAt: string;
}

export interface ThemedPavilionsState {
  sportsMatch: SportsMatchState;
  sportsSponsors: SportsSponsorItem[];
  sportsCheers: SportsCheerItem[];
  buskerStage: BuskerStageState;
  buskerRequests: BuskerRequestItem[];
  adoptionTargets: LivingAdoptionTarget[];
  adoptionRecords: PavilionAdoptionRecord[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'themed_live_pavilions.json');

function buildDefaultState(): ThemedPavilionsState {
  const now = new Date().toISOString();
  return {
    sportsMatch: {
      matchTitle: '幸福社區秋季友誼聯賽・長青與青壯組交流賽',
      sportType: '羽球／社區棒壘球／長青木球',
      venue: '市立河濱綜合運動公園 A 場地',
      homeTeam: '幸福里飛鷹隊',
      awayTeam: '仁愛校隊聯軍',
      homeScore: 18,
      awayScore: 16,
      periodLabel: '第 2 局 決勝階段',
      roomId: 'PAV-SPORTS-8801',
    },
    sportsSponsors: [
      {
        id: 'sp-1',
        brandName: '老街古早味茶行',
        tier: '賽事冠名',
        slogan: '在地好茶力挺社區球賽・現場出示會員享買一送一',
        amount: 12000,
        createdAt: now,
      },
      {
        id: 'sp-2',
        brandName: '健安骨科物理治療所',
        tier: '場邊看板',
        slogan: '守護長青木球與校隊選手運動健康',
        amount: 5000,
        createdAt: now,
      },
    ],
    sportsCheers: [
      {
        id: 'ch-1',
        supporterName: '王媽媽（親友團）',
        teamSide: 'home',
        teamName: '幸福里飛鷹隊',
        amount: 500,
        message: '阿明加油！全里鄉親都在線上看你們打球！',
        createdAt: now,
      },
      {
        id: 'ch-2',
        supporterName: '林學長',
        teamSide: 'away',
        teamName: '仁愛校隊聯軍',
        amount: 300,
        message: '學弟妹守備超穩，賽後請大家喝飲料！',
        createdAt: now,
      },
    ],
    buskerStage: {
      artistName: '阿哲吉他 & 薩克斯風二重奏',
      artType: '駐唱・薩克斯風・經典金曲點唱',
      location: '淡水金色水岸 2 號廣場',
      statusNote: '現場路人掃碼與線上會員同步點歌打賞中，每首皆現場即興獻唱！',
      roomId: 'PAV-BUSKER-8802',
    },
    buskerRequests: [
      {
        id: 'br-1',
        patronName: '河岸散步的陳小姐',
        isOnSiteQr: true,
        requestTitle: '月亮代表我的心（薩克斯風獨奏版）',
        dedication: '送給今晚一起來散步的爸媽，結婚 35 週年快樂！',
        tipAmount: 300,
        status: 'performing',
        createdAt: now,
      },
      {
        id: 'br-2',
        patronName: '線上會員・張先生',
        isOnSiteQr: false,
        requestTitle: '望春風＋雨夜花組曲',
        dedication: '在家陪阿公看直播聽老歌，超有現場氣氛！',
        tipAmount: 500,
        status: 'queued',
        createdAt: now,
      },
    ],
    adoptionTargets: [
      // Botanical Garden
      {
        id: 'bot-1',
        pavilion: 'botanical',
        name: '玉井 25 年老欉愛文芒果樹 #A-12',
        subtitle: '果樹年度契作・專屬掛牌・熟成產地直送宅配',
        location: '台南玉井向陽果園 2 號坡',
        planLabel: '果樹契作（保底 20 斤宅配）',
        monthlyOrUnitFee: 3600,
        progressPercent: 72,
        progressCaption: '套袋熟成期・預計 6 月中旬開採宅配',
        specLines: ['每日 09:00 / 16:00 陽光巡園直播', '專屬認養木牌掛樹留念', '熟成鮮採免運低溫宅配到府'],
        roomId: 'PAV-BOTANICAL-8803',
        adopterCount: 14,
        supportTotal: 50400,
      },
      {
        id: 'bot-2',
        pavilion: 'botanical',
        name: '職人真柏小品盆栽・溫室代養區 #B-08',
        subtitle: '盆栽職人代養・定期修剪直播教學・隨時預約帶回',
        location: '彰化田尾雲端溫室植物園',
        planLabel: '溫室代養方案（季繳）',
        monthlyOrUnitFee: 1200,
        progressPercent: 85,
        progressCaption: '樹勢健康翠綠・本月已完成換土整枝',
        specLines: ['自動溫濕度控管＋職人澆水紀錄', '每週直播展示修剪與葉面保養', '可隨時預約園區現場賞樹或宅配到家'],
        roomId: 'PAV-BOTANICAL-8803',
        adopterCount: 9,
        supportTotal: 10800,
      },
      {
        id: 'bot-3',
        pavilion: 'botanical',
        name: '東勢高山甜蜜茂谷柑果樹 #C-05',
        subtitle: '無毒友善農法・冬季鮮甜收成禮盒宅配',
        location: '台中東勢山城友善果園',
        planLabel: '冬季收成契作（15 斤禮盒）',
        monthlyOrUnitFee: 2800,
        progressPercent: 90,
        progressCaption: '轉色甜度達 13 度・即將開採分裝',
        specLines: ['產銷履歷與草生栽培實況透明', '春節前鮮採直送親友送禮首選', '支援企業／里鄰團購共同認養'],
        roomId: 'PAV-BOTANICAL-8803',
        adopterCount: 18,
        supportTotal: 50400,
      },
      // Pet Welfare Sanctuary
      {
        id: 'pet-1',
        pavilion: 'pet',
        name: '豆豆（3 歲赤柴・親人溫馴）',
        subtitle: '合法動保協會中途・已完成晶片植入、絕育與年度疫苗',
        location: '新北陽光公益動保園區（合法立案）',
        planLabel: '公益認養媒合／月度飼料助養',
        monthlyOrUnitFee: 500,
        progressPercent: 78,
        progressCaption: '本月愛心鮮食與保健存糧已達 78%',
        specLines: ['合規動保團體媒合・免費預約互動家訪', '愛心飼料贊助全程開立公益收據與直播餵食', 'VIP 助養人享專屬 1 對 1 視訊探視時段'],
        roomId: 'PAV-PET-8804',
        adopterCount: 22,
        supportTotal: 14500,
      },
      {
        id: 'pet-2',
        pavilion: 'pet',
        name: '橘子奶奶（6 歲溫柔橘貓・愛曬太陽）',
        subtitle: '合法貓咪中途之家・已絕育除蟲・適合安靜家庭陪伴',
        location: '桃園暖心貓咪公益庇護園',
        planLabel: '公益認養媒合／罐頭醫療贊助',
        monthlyOrUnitFee: 300,
        progressPercent: 64,
        progressCaption: '本月腎臟保健主食罐募集進度 64%',
        specLines: ['獸醫健檢報告公開透明', '每日下午陽光草皮與貓跳台實況直播', '可線上預約 VIP 視訊探視與現場互動'],
        roomId: 'PAV-PET-8804',
        adopterCount: 16,
        supportTotal: 8400,
      },
      // Aquarium Adoption Park
      {
        id: 'aq-1',
        pavilion: 'aquarium',
        name: '墾丁軸孔珊瑚復育株・礁盤編號 #CORAL-19',
        subtitle: '海洋生態復育認養・每月水下攝影量測成長公分數',
        location: '南台灣海洋生態復育水族園區',
        planLabel: '珊瑚生態復育守護（年度）',
        monthlyOrUnitFee: 1500,
        progressPercent: 68,
        progressCaption: '水溫 25.4°C · 鹽度 34.5 ppt · 珊瑚蟲伸展良好',
        specLines: ['專屬生態復育證書與海底編號掛牌', '24 小時高清珊瑚礁治癒鏡頭直播', '定期海生館專員導覽與水質回報'],
        roomId: 'PAV-AQUARIUM-8805',
        adopterCount: 31,
        supportTotal: 46500,
      },
      {
        id: 'aq-2',
        pavilion: 'aquarium',
        name: '昭和三色錦鯉 & 海月水母治癒生態池 #KOI-07',
        subtitle: '雲端水族代養・自動循環水質監控・線上餵食互動直播',
        location: '宜蘭湧泉生態水族園區',
        planLabel: '錦鯉代養／水母缸守護（月繳）',
        monthlyOrUnitFee: 600,
        progressPercent: 82,
        progressCaption: '水溫 22.8°C · pH 7.4 · 每日 11:00 / 17:00 餵食秀',
        specLines: ['線上認養專屬錦鯉命名與水下攝影紀錄', '上班族與長輩最愛的療癒水母背景直播', 'VIP 認養會員可預約指定鏡頭近距離觀賞'],
        roomId: 'PAV-AQUARIUM-8805',
        adopterCount: 19,
        supportTotal: 15600,
      },
    ],
    adoptionRecords: [
      {
        id: 'ad-1',
        pavilion: 'botanical',
        targetId: 'bot-1',
        targetName: '玉井 25 年老欉愛文芒果樹 #A-12',
        actionType: '果樹契作＋收成宅配',
        memberName: '陳志明',
        phone: '0912-***-678',
        amount: 3600,
        plaqueOrNote: '掛牌字樣：「陳家平安果樹」',
        deliveryOrVisitInfo: '熟成後宅配至台北市大安區',
        createdAt: now,
      },
      {
        id: 'ad-2',
        pavilion: 'pet',
        targetId: 'pet-1',
        targetName: '豆豆（3 歲赤柴・親人溫馴）',
        actionType: '愛心飼料贊助＋VIP 視訊探視',
        memberName: '林佩君',
        phone: '0928-***-233',
        amount: 1000,
        plaqueOrNote: '幫豆豆加菜雞肉鮮食餐！',
        deliveryOrVisitInfo: '預約本週六 15:00 VIP 視訊探視',
        createdAt: now,
      },
      {
        id: 'ad-3',
        pavilion: 'aquarium',
        targetId: 'aq-1',
        targetName: '墾丁軸孔珊瑚復育株・礁盤編號 #CORAL-19',
        actionType: '珊瑚復育認養守護',
        memberName: '吳佳樺',
        phone: '0933-***-889',
        amount: 1500,
        plaqueOrNote: '守護台灣美麗海洋生態',
        deliveryOrVisitInfo: '電子復育證書＋水下鏡頭月報',
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
}

let stateCache: ThemedPavilionsState | null = null;

function ensureLoaded(): ThemedPavilionsState {
  if (stateCache) return stateCache;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as ThemedPavilionsState;
      if (parsed && parsed.sportsMatch && parsed.buskerStage && Array.isArray(parsed.adoptionTargets)) {
        stateCache = parsed;
        return stateCache;
      }
    }
  } catch {
    // fallback to default state
  }
  stateCache = buildDefaultState();
  persist();
  return stateCache;
}

function persist(): void {
  if (!stateCache) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(stateCache, null, 2), 'utf8');
  } catch {
    // ignore disk errors
  }
}

export function getThemedPavilionsState(): ThemedPavilionsState {
  return ensureLoaded();
}

export function updateSportsMatch(patch: Partial<SportsMatchState>): ThemedPavilionsState {
  const st = ensureLoaded();
  st.sportsMatch = {
    ...st.sportsMatch,
    matchTitle:
      typeof patch.matchTitle === 'string' ? patch.matchTitle.slice(0, 80) : st.sportsMatch.matchTitle,
    sportType:
      typeof patch.sportType === 'string' ? patch.sportType.slice(0, 60) : st.sportsMatch.sportType,
    venue: typeof patch.venue === 'string' ? patch.venue.slice(0, 80) : st.sportsMatch.venue,
    homeTeam:
      typeof patch.homeTeam === 'string' ? patch.homeTeam.slice(0, 40) : st.sportsMatch.homeTeam,
    awayTeam:
      typeof patch.awayTeam === 'string' ? patch.awayTeam.slice(0, 40) : st.sportsMatch.awayTeam,
    homeScore:
      typeof patch.homeScore === 'number' && Number.isFinite(patch.homeScore)
        ? Math.max(0, Math.min(999, Math.round(patch.homeScore)))
        : st.sportsMatch.homeScore,
    awayScore:
      typeof patch.awayScore === 'number' && Number.isFinite(patch.awayScore)
        ? Math.max(0, Math.min(999, Math.round(patch.awayScore)))
        : st.sportsMatch.awayScore,
    periodLabel:
      typeof patch.periodLabel === 'string'
        ? patch.periodLabel.slice(0, 40)
        : st.sportsMatch.periodLabel,
  };
  st.updatedAt = new Date().toISOString();
  persist();
  return st;
}

export function addSportsSponsor(input: {
  brandName: string;
  tier: SportsSponsorItem['tier'];
  slogan: string;
  amount: number;
}): ThemedPavilionsState {
  const st = ensureLoaded();
  const item: SportsSponsorItem = {
    id: `sp-${Date.now()}`,
    brandName: String(input.brandName || '').trim().slice(0, 50) || '在地愛心商家',
    tier: input.tier || '賽事冠名',
    slogan: String(input.slogan || '').trim().slice(0, 120) || '熱血支持在地社區運動賽事！',
    amount: Math.max(0, Math.round(Number(input.amount) || 0)),
    createdAt: new Date().toISOString(),
  };
  st.sportsSponsors = [item, ...st.sportsSponsors].slice(0, 60);
  st.updatedAt = item.createdAt;
  persist();
  return st;
}

export function addSportsCheer(input: {
  supporterName: string;
  teamSide: 'home' | 'away';
  amount: number;
  message: string;
}): ThemedPavilionsState {
  const st = ensureLoaded();
  const side: 'home' | 'away' = input.teamSide === 'away' ? 'away' : 'home';
  const item: SportsCheerItem = {
    id: `ch-${Date.now()}`,
    supporterName: String(input.supporterName || '').trim().slice(0, 40) || '熱血親友團',
    teamSide: side,
    teamName: side === 'home' ? st.sportsMatch.homeTeam : st.sportsMatch.awayTeam,
    amount: Math.max(0, Math.round(Number(input.amount) || 0)),
    message: String(input.message || '').trim().slice(0, 160) || '加油加油，打出精彩好球！',
    createdAt: new Date().toISOString(),
  };
  st.sportsCheers = [item, ...st.sportsCheers].slice(0, 120);
  st.updatedAt = item.createdAt;
  persist();
  return st;
}

export function updateBuskerStage(patch: Partial<BuskerStageState>): ThemedPavilionsState {
  const st = ensureLoaded();
  st.buskerStage = {
    ...st.buskerStage,
    artistName:
      typeof patch.artistName === 'string'
        ? patch.artistName.slice(0, 60)
        : st.buskerStage.artistName,
    artType:
      typeof patch.artType === 'string' ? patch.artType.slice(0, 60) : st.buskerStage.artType,
    location:
      typeof patch.location === 'string' ? patch.location.slice(0, 80) : st.buskerStage.location,
    statusNote:
      typeof patch.statusNote === 'string'
        ? patch.statusNote.slice(0, 160)
        : st.buskerStage.statusNote,
  };
  st.updatedAt = new Date().toISOString();
  persist();
  return st;
}

export function addBuskerRequest(input: {
  patronName: string;
  isOnSiteQr: boolean;
  requestTitle: string;
  dedication: string;
  tipAmount: number;
}): ThemedPavilionsState {
  const st = ensureLoaded();
  const item: BuskerRequestItem = {
    id: `br-${Date.now()}`,
    patronName: String(input.patronName || '').trim().slice(0, 40) || '現場掃碼聽眾',
    isOnSiteQr: Boolean(input.isOnSiteQr),
    requestTitle: String(input.requestTitle || '').trim().slice(0, 80) || '現場即興演出',
    dedication: String(input.dedication || '').trim().slice(0, 160),
    tipAmount: Math.max(0, Math.round(Number(input.tipAmount) || 0)),
    status: 'queued',
    createdAt: new Date().toISOString(),
  };
  st.buskerRequests = [item, ...st.buskerRequests].slice(0, 120);
  st.updatedAt = item.createdAt;
  persist();
  return st;
}

export function updateBuskerRequestStatus(
  id: string,
  status: BuskerRequestItem['status']
): ThemedPavilionsState {
  const st = ensureLoaded();
  st.buskerRequests = st.buskerRequests.map((r) => (r.id === id ? { ...r, status } : r));
  st.updatedAt = new Date().toISOString();
  persist();
  return st;
}

export function addAdoptionRecord(input: {
  pavilion: 'botanical' | 'pet' | 'aquarium';
  targetId: string;
  actionType: string;
  memberName: string;
  phone: string;
  amount: number;
  plaqueOrNote: string;
  deliveryOrVisitInfo: string;
}): ThemedPavilionsState {
  const st = ensureLoaded();
  const target = st.adoptionTargets.find((t) => t.id === input.targetId);
  const amount = Math.max(0, Math.round(Number(input.amount) || 0));
  const record: PavilionAdoptionRecord = {
    id: `ad-${Date.now()}`,
    pavilion: input.pavilion,
    targetId: input.targetId,
    targetName: target?.name || '主題園區認養專案',
    actionType: String(input.actionType || '線上直播認養').trim().slice(0, 50),
    memberName: String(input.memberName || '').trim().slice(0, 40) || '愛心會員',
    phone: String(input.phone || '').trim().slice(0, 30),
    amount,
    plaqueOrNote: String(input.plaqueOrNote || '').trim().slice(0, 160),
    deliveryOrVisitInfo: String(input.deliveryOrVisitInfo || '').trim().slice(0, 160),
    createdAt: new Date().toISOString(),
  };
  st.adoptionRecords = [record, ...st.adoptionRecords].slice(0, 160);
  if (target) {
    target.adopterCount += 1;
    target.supportTotal += amount;
    target.progressPercent = Math.min(100, target.progressPercent + (amount > 0 ? 3 : 1));
  }
  st.updatedAt = record.createdAt;
  persist();
  return st;
}
