/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CivicRoleId =
  | 'legislator'
  | 'councilor'
  | 'village_chief'
  | 'neighborhood_chief';

export interface CivicRoleMeta {
  id: CivicRoleId;
  title: string;
  shortLabel: string;
  defaultOfficeName: string;
  defaultDistrict: string;
  focusSummary: string;
  defaultAgencies: string[];
  aiDraftTypes: string[];
}

export const CIVIC_ROLE_META: Record<CivicRoleId, CivicRoleMeta> = {
  legislator: {
    id: 'legislator',
    title: '立法委員服務處',
    shortLabel: '立法委員',
    defaultOfficeName: '立法委員 聯合服務處',
    defaultDistrict: '中央部會協調・地方重大建設選區',
    focusSummary: '中央法規提案、跨部會協調會勘、地方大型建設經費爭取、重大選民陳情與國會新聞稿。',
    defaultAgencies: ['交通部', '經濟部', '衛福部', '內政部', '教育部', '勞動部', '台電公司', '台水公司'],
    aiDraftTypes: [
      '立法院質詢與政策提案說明稿',
      '中央部會協調會／大型建設會勘通知稿',
      '政績宣傳新聞稿與 FB／LINE 圖文文案',
      '婚喪喜慶／宮廟慶典致詞講稿',
      '選民陳情結案回覆與感謝函',
    ],
  },
  councilor: {
    id: 'councilor',
    title: '縣市議員服務處',
    shortLabel: '縣市議員',
    defaultOfficeName: '市議員 選民服務處',
    defaultDistrict: '市政監督・區里建設會勘選區',
    focusSummary: '市政總質詢、道路路燈水溝會勘、校園與公園改善建議、社團宮廟紅白帖跑攤與選服結案追蹤。',
    defaultAgencies: ['工務局', '交通局', '警察局', '社會局', '環保局', '教育局', '都發局', '區公所'],
    aiDraftTypes: [
      '議會市政質詢與地方建設建議書',
      '跨局處現場會勘通報與會議紀錄',
      '紅白帖／社團年會／宮廟慶典致詞稿',
      '選服成果政績貼文（FB／LINE 群組）',
      '弱勢補助轉介與民眾回覆函',
    ],
  },
  village_chief: {
    id: 'village_chief',
    title: '里辦公處（里長）',
    shortLabel: '里長',
    defaultOfficeName: '幸福里 辦公處',
    defaultDistrict: '第一線里政服務・防災與社區營造',
    focusSummary: '里鄰廣播與 LINE 群組公告、路燈水溝修繕通報、登革熱噴藥與防災應變、重陽敬老與獨居長輩關懷。',
    defaultAgencies: ['區公所', '清潔隊', '工務養護隊', '派出所', '衛生所', '消防分隊', '台電搶修', '台水搶修'],
    aiDraftTypes: [
      '里鄰廣播口播稿與里民 LINE 公告',
      '里內修繕／清溝／路燈報修公文建議',
      '里民大會／敬老共餐／社區活動致詞稿',
      '防災應變／停水停電／登革熱消毒通知',
      '紅白場慰問與里民祝賀詞',
    ],
  },
  neighborhood_chief: {
    id: 'neighborhood_chief',
    title: '鄰長基層服務站',
    shortLabel: '鄰長',
    defaultOfficeName: '第 8 鄰 鄰長服務站',
    defaultDistrict: '家戶政令宣導・鄰里互助關懷',
    focusSummary: '家戶政令傳達、鄰內獨居長輩日常巡視、巷弄環境路燈即時回報里長、里鄰活動動員與物資發放登記。',
    defaultAgencies: ['里辦公處', '區公所民政課', '清潔隊', '社區巡守隊', '當地派出所', '衛生所'],
    aiDraftTypes: [
      '鄰里群組溫馨通知（政令／物資／活動）',
      '向里長／區公所回報巷弄修繕事項清單',
      '鄰內長輩生日祝賀／喪家慰問短訊',
      '社區活動／疫苗健檢邀約廣播詞',
      '緊急停水停電／颱風提醒訊息',
    ],
  },
};

export type CaseStatus = 'new' | 'dispatched' | 'in_progress' | 'resolved';
export type CasePriority = 'urgent' | 'high' | 'normal';

export interface ConstituentServiceCase {
  id: string;
  caseNo: string;
  category: string;
  title: string;
  constituentName: string;
  phone: string;
  location: string;
  agency: string;
  priority: CasePriority;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  progressNote: string;
}

export type CivicEventType = 'wedding' | 'funeral' | 'temple' | 'community';
export type CivicAttendMode = 'self' | 'staff' | 'flower' | 'banner' | 'pending';

export interface CivicRunEvent {
  id: string;
  date: string;
  timeSlot: string;
  type: CivicEventType;
  hostFamily: string;
  venue: string;
  relationNote: string;
  attendMode: CivicAttendMode;
  giftNote: string;
  done: boolean;
}

export interface CareResidentRecord {
  id: string;
  name: string;
  neighborNo: string;
  address: string;
  contactPhone: string;
  careTag: string;
  lastVisitDate: string;
  lastAidNote: string;
  urgentFlag: boolean;
}

export interface BroadcastTemplate {
  id: string;
  category: string;
  title: string;
  script: string;
}

export const SERVICE_CATEGORIES = [
  '路燈與道路修繕',
  '水溝清淤與積水',
  '交通號誌與停車會勘',
  '弱勢急難與社福補助',
  '醫療轉介與長照資源',
  '噪音環保與環境清潔',
  '法律調解與消費糾紛',
  '校園公園與公共建設',
  '其他選民陳情',
];

export const DEFAULT_SERVICE_CASES: ConstituentServiceCase[] = [
  {
    id: 'cs-1',
    caseNo: 'SV-2026-001',
    category: '路燈與道路修繕',
    title: '中正路 128 巷口 3 盞路燈故障不亮，影響長輩夜間通行',
    constituentName: '陳阿嬤（第 6 鄰）',
    phone: '0912-345-678',
    location: '中正路 128 巷口電桿編號 #4521',
    agency: '工務養護隊',
    priority: 'urgent',
    status: 'dispatched',
    createdAt: '2026-12-14',
    updatedAt: '2026-12-15',
    progressNote: '已通報養護隊建單，預計 24 小時內派修並回報拍照存證。',
  },
  {
    id: 'cs-2',
    caseNo: 'SV-2026-002',
    category: '交通號誌與停車會勘',
    title: '國小後門十字路口增設行人庇護標線與減速標誌會勘',
    constituentName: '家長會長 林先生',
    phone: '0928-112-233',
    location: '仁愛國小後門與和平街交叉口',
    agency: '交通局',
    priority: 'high',
    status: 'in_progress',
    createdAt: '2026-12-12',
    updatedAt: '2026-12-15',
    progressNote: '已排定本週五上午 10:00 邀集交通局、警察局與里長現場聯合會勘。',
  },
  {
    id: 'cs-3',
    caseNo: 'SV-2026-003',
    category: '弱勢急難與社福補助',
    title: '單親家庭突遭職災住院，協助申請急難救助金與愛心物資',
    constituentName: '張女士（第 3 鄰）',
    phone: '0933-887-665',
    location: '民生街 45 號 3 樓',
    agency: '社會局',
    priority: 'urgent',
    status: 'new',
    createdAt: '2026-12-15',
    updatedAt: '2026-12-15',
    progressNote: '鄰長剛通報，需協助備齊診斷證明並轉介區公所急難救助與民間善款。',
  },
];

export const DEFAULT_CIVIC_EVENTS: CivicRunEvent[] = [
  {
    id: 'ev-1',
    date: '2026-12-16',
    timeSlot: '08:30',
    type: 'funeral',
    hostFamily: '故 黃府老先生 追思告別式',
    venue: '市立殯儀館 至德廳',
    relationNote: '本里資深義工家屬・公奠預計 09:00',
    attendMode: 'self',
    giftNote: '已訂追思蘭花一對・電子輓聯已上傳',
    done: false,
  },
  {
    id: 'ev-2',
    date: '2026-12-16',
    timeSlot: '12:00',
    type: 'wedding',
    hostFamily: '王府、李府 聯姻歸寧喜宴',
    venue: '金典婚宴會館 3 樓龍鳳廳',
    relationNote: '社區巡守隊副隊長長子新婚',
    attendMode: 'self',
    giftNote: '禮金已備妥・祝賀中堂「百年好合」',
    done: false,
  },
  {
    id: 'ev-3',
    date: '2026-12-16',
    timeSlot: '18:30',
    type: 'temple',
    hostFamily: '福德宮平安福宴暨敬老聯歡',
    venue: '福德宮廟埕廣場',
    relationNote: '預計席開 40 桌，19:00 受邀上台致詞',
    attendMode: 'self',
    giftNote: '致贈祝賀花籃與礦泉水 10 箱',
    done: false,
  },
  {
    id: 'ev-4',
    date: '2026-12-17',
    timeSlot: '10:00',
    type: 'community',
    hostFamily: '銀髮樂齡共餐與免費血壓健檢',
    venue: '里民活動中心 1 樓',
    relationNote: '衛生所配合宣導長照與流感疫苗',
    attendMode: 'staff',
    giftNote: '主任代表出席並協助發放宣導品',
    done: false,
  },
];

export const DEFAULT_CARE_RESIDENTS: CareResidentRecord[] = [
  {
    id: 'cr-1',
    name: '李阿公（84歲）',
    neighborNo: '第 2 鄰',
    address: '和平路 62 巷 8 號 1 樓',
    contactPhone: '02-2345-6789（女兒：0911-222-333）',
    careTag: '獨居長輩・高血壓',
    lastVisitDate: '2026-12-13',
    lastAidNote: '已送冬季保暖被與白米 1 包，血壓正常，寒流來襲需再電訪提醒保暖。',
    urgentFlag: true,
  },
  {
    id: 'cr-2',
    name: '吳奶奶（79歲）',
    neighborNo: '第 5 鄰',
    address: '復興街 19 號 2 樓',
    contactPhone: '0955-123-456',
    careTag: '行動不便・長照送餐',
    lastVisitDate: '2026-12-14',
    lastAidNote: '已協助聯繫長照居服員調整復健接送時間，精神狀況良好。',
    urgentFlag: false,
  },
  {
    id: 'cr-3',
    name: '周先生一家',
    neighborNo: '第 8 鄰',
    address: '成功路 210 巷 15 號 4 樓',
    contactPhone: '0966-789-012',
    careTag: '中低收入戶・育有二幼童',
    lastVisitDate: '2026-12-10',
    lastAidNote: '已發放愛心物資箱與學童助學金申請表，下週追蹤核定進度。',
    urgentFlag: false,
  },
];

export const BROADCAST_TEMPLATES: BroadcastTemplate[] = [
  {
    id: 'bc-1',
    category: '環境衛生',
    title: '登革熱孳生源清除與環境噴藥消毒通知',
    script:
      '各位親愛的里民鄉親大家好！本里將於【明天上午 08:30 至 11:30】進行全里水溝與巷弄環境消毒噴藥作業。請大家配合將室外晾曬衣物、餐具、寵物與盆栽移入室內，並落實「巡、倒、清、刷」清除積水容器。感謝各位鄰長與鄉親的配合，祝大家健康平安！',
  },
  {
    id: 'bc-2',
    category: '防災應變',
    title: '颱風豪雨防災提醒與沙包領取通知',
    script:
      '【緊急防災提醒】氣象署已發布豪雨／颱風警報，提醒各位鄉親務必提前固定陽台盆栽與招牌、檢查門窗並備妥飲水與手電筒。如有防汛沙包需求，請攜帶證件至【里辦公處／區公所】領取；若發現積水、路樹傾倒或停電，請立即撥打服務專線或通知各鄰鄰長，我們第一時間派員處理！',
  },
  {
    id: 'bc-3',
    category: '敬老社福',
    title: '重陽敬老禮金／愛心物資發放領取公告',
    script:
      '各位長輩與鄉親好！本里【敬老禮金／愛心物資】將於【本週六上午 09:00 至 12:00】在【里民活動中心】發放。請符合資格之長輩攜帶身分證及印章親自領取（若由家屬代領請一併攜帶代領人證件）。行動不便長輩請通知鄰長，由我們親自送到府上！',
  },
  {
    id: 'bc-4',
    category: '健康醫療',
    title: '免費長輩健檢與流感／長者疫苗接種站通知',
    script:
      '各位鄉親早安！本里特別邀請衛生所醫療團隊，於【本週日上午 08:30 至 11:30】在【里民活動中心】設站提供免費血壓血糖檢測及公費流感／新冠疫苗接種。請記得攜帶健保卡，現場備有小禮物，歡迎左鄰右舍相揪來顧健康！',
  },
  {
    id: 'bc-5',
    category: '停水停電',
    title: '臨時施工停水／停電及交通改道提醒',
    script:
      '【生活提醒】因自來水公司／台電進行管線汰換工程，本里【○○路至○○巷】將於【○月○日 09:00 至 16:00】暫時停水／停電，請住戶提前儲水並拔除精密電器插頭。我們已要求施工單位加速完工並維持單線通行，不便之處敬請見諒！',
  },
  {
    id: 'bc-6',
    category: '寒流關懷',
    title: '寒流低溫特報・提醒長輩保暖與防一氧化碳中毒',
    script:
      '各位鄉親晚安，氣溫驟降請大家務必注意保暖！特別提醒家中長輩清晨起床先在床邊暖身再下床、注意心血管保健；使用瓦斯熱水器務必保持陽台通風，慎防一氧化碳中毒。請各鄰鄰長協助多關心鄰內獨居長輩，有需要保暖物資請隨時聯繫服務處！',
  },
];
