/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CeremonyCategoryId = 'wedding' | 'memorial' | 'celebration' | 'conference';

export interface RundownCueItem {
  id: string;
  timeSlot: string;
  title: string;
  durationMin: number;
  cueNote: string;
  mcScript: string;
  done: boolean;
}

export interface VipSpeakerItem {
  id: string;
  title: string;
  name: string;
  speechMin: number;
  announced: boolean;
}

export interface CeremonyPreset {
  id: CeremonyCategoryId;
  label: string;
  shortLabel: string;
  defaultEventTitle: string;
  defaultVenue: string;
  defaultHost: string;
  toneDescription: string;
  accentTextClass: string;
  accentBgClass: string;
  stageBackdropClass: string;
  cues: RundownCueItem[];
  vips: VipSpeakerItem[];
}

export const CEREMONY_PRESETS: Record<CeremonyCategoryId, CeremonyPreset> = {
  wedding: {
    id: 'wedding',
    label: '婚禮喜宴・文定迎娶',
    shortLabel: '婚禮喜宴',
    defaultEventTitle: '林府・陳府 百年好合囍宴',
    defaultVenue: '星光國際大飯店 3F 翡翠廳',
    defaultHost: '專業婚禮主持人',
    toneDescription: '溫馨喜慶・典雅大方',
    accentTextClass: 'text-rose-300',
    accentBgClass: 'bg-rose-600 hover:bg-rose-500 text-white',
    stageBackdropClass: 'from-[#2A0E16] via-[#1B0D14] to-[#120A0E]',
    cues: [
      {
        id: 'wed-1',
        timeSlot: '12:00',
        title: '迎賓入席與溫馨開場提醒',
        durationMin: 10,
        cueNote: '燈光微暗，播放婚紗成長 MV，請音控準備進場音樂',
        mcScript:
          '各位敬愛的長輩、親朋好友大家午安！歡迎蒞臨今天最幸福的婚禮現場，請各位貴賓入座，把最熱烈的掌聲準備好，我們的幸福典禮即將正式揭開序幕！',
        done: false,
      },
      {
        id: 'wed-2',
        timeSlot: '12:15',
        title: '花童、雙方主婚人與新人第一次進場（交手儀式）',
        durationMin: 12,
        cueNote: '按下「婚禮進場鐘聲」→ 追光燈鎖定紅毯入口，放慢語速',
        mcScript:
          '請全場貴賓將目光轉向幸福大門！首先歡迎男方主婚人與女方主婚人進場。接著，讓我們用最深情的掌聲，迎接今天最耀眼的男主角與美麗的新娘緩緩步入紅毯，完成溫馨感人的交手儀式！',
        done: false,
      },
      {
        id: 'wed-3',
        timeSlot: '12:30',
        title: '雙方主婚人暨貴賓致詞・舉杯同慶',
        durationMin: 8,
        cueNote: '請服務人員斟滿香檳酒杯，引導全場起立舉杯',
        mcScript:
          '感謝雙方主婚人滿滿的祝福，現在請全場所有親朋好友一起舉起您手中的酒杯，讓我們齊聲祝福新人：永浴愛河、白頭偕老、早生貴子，乾杯！',
        done: false,
      },
      {
        id: 'wed-4',
        timeSlot: '13:10',
        title: '二次進場・幸福捧花與全場互動遊戲',
        durationMin: 15,
        cueNote: '發放二進小禮物，準備抽捧花名單與掌聲音效',
        mcScript:
          '各位貴賓，我們的新人換上第二套華麗禮服再次登場囉！接下來是最令人期待的幸福捧花傳承時刻，請獲邀的好姊妹們來到舞台中央，一起把這份好運帶回家！',
        done: false,
      },
      {
        id: 'wed-5',
        timeSlot: '13:35',
        title: '逐桌敬酒與送客合影',
        durationMin: 25,
        cueNote: '提醒攝影師跟拍敬酒動線，14:00 引導新人至廳外送客背板',
        mcScript:
          '現在新人與雙方主婚人將前往各桌向各位長輩與好友致意敬酒，感謝您百忙之中抽空前來見證這段美好良緣，也祝大家用餐愉快、闔家平安！',
        done: false,
      },
    ],
    vips: [
      { id: 'wv-1', title: '男方主婚人', name: '林老先生・林夫人', speechMin: 3, announced: false },
      { id: 'wv-2', title: '女方主婚人', name: '陳老先生・陳夫人', speechMin: 3, announced: false },
      { id: 'wv-3', title: '證婚貴賓', name: '王總經理', speechMin: 3, announced: false },
    ],
  },
  memorial: {
    id: 'memorial',
    label: '追思告別式・莊嚴奠禮',
    shortLabel: '追思告別式',
    defaultEventTitle: '故 陳公諱德明老先生 追思告別奠禮',
    defaultVenue: '市立懷愛館 景行廳',
    defaultHost: '禮儀司儀',
    toneDescription: '莊嚴肅穆・沉穩安詳（無跳動特效）',
    accentTextClass: 'text-slate-200',
    accentBgClass: 'bg-slate-600 hover:bg-slate-500 text-white',
    stageBackdropClass: 'from-[#14171D] via-[#101318] to-[#0A0C10]',
    cues: [
      {
        id: 'mem-1',
        timeSlot: '08:30',
        title: '肅靜就位・奏哀樂・奠禮開始',
        durationMin: 8,
        cueNote: '按下「追思肅靜磬音」，請全場關閉手機鈴聲、保持莊嚴',
        mcScript:
          '各位親族家屬、與會長官貴賓，請全場肅靜。今天我們懷著無比敬重與追思的心情，齊聚一堂送老先生走完人生圓滿的一程。現在，故陳公老先生追思告別奠禮正式開始。',
        done: false,
      },
      {
        id: 'mem-2',
        timeSlot: '08:40',
        title: '家奠禮（孝眷依序上香、獻花、行三鞠躬禮）',
        durationMin: 18,
        cueNote: '依孝男、孝女、內外孫順序引導就位，語速平緩沉穩',
        mcScript:
          '現在進行家奠禮。請孝男、孝媳就位，上香、獻花、獻果。一鞠躬，再鞠躬，三鞠躬；家屬答禮。禮成，請回座。',
        done: false,
      },
      {
        id: 'mem-3',
        timeSlot: '09:00',
        title: '生平事略追思與追思影片播放',
        durationMin: 10,
        cueNote: '燈光柔和調暗，由司儀朗讀生平事略並播放追思回顧',
        mcScript:
          '老先生一生勤懇踏實、待人寬厚，留給子女最珍貴的家風與溫暖回憶。接下來，讓我們一同透過生平事略，緬懷老先生慈祥的身影。',
        done: false,
      },
      {
        id: 'mem-4',
        timeSlot: '09:15',
        title: '公奠禮（機關團體・親朋好友唱名致敬）',
        durationMin: 25,
        cueNote: '依右側「貴賓／團體唱名表」逐一唱名上香獻花',
        mcScript:
          '現在進行公奠禮。謹代表家屬感謝各界長官、社團代表與親友撥冗前來捻香致意。請第一梯次公奠代表就位，上香、獻花，向老先生行三鞠躬禮。家屬答禮。',
        done: false,
      },
      {
        id: 'mem-5',
        timeSlot: '09:45',
        title: '瞻仰遺容・啟靈發引・家屬致謝',
        durationMin: 15,
        cueNote: '輕按「追思肅靜磬音」，引導親友依序致意後禮成',
        mcScript:
          '功德圓滿，現在進行瞻仰遺容與啟靈儀式。謹代表全體家屬，再次向今天蒞臨致哀的各位長官與親朋好友致上最深的謝意，祝各位平安順心。奠禮禮成。',
        done: false,
      },
    ],
    vips: [
      { id: 'mv-1', title: '公奠團體代表', name: '同業公會全體理監事', speechMin: 2, announced: false },
      { id: 'mv-2', title: '公司同仁代表', name: '總經理暨全體同仁', speechMin: 2, announced: false },
      { id: 'mv-3', title: '親友代表', name: '張府暨全體世交好友', speechMin: 2, announced: false },
    ],
  },
  celebration: {
    id: 'celebration',
    label: '壽宴・彌月・喬遷喜慶',
    shortLabel: '壽宴喜慶',
    defaultEventTitle: '黃老夫人八秩晉八嵩壽 福壽康寧壽宴',
    defaultVenue: '福華軒宴會廳 2F 如意廳',
    defaultHost: '喜慶司儀',
    toneDescription: '福祿喜氣・闔家歡樂',
    accentTextClass: 'text-amber-300',
    accentBgClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    stageBackdropClass: 'from-[#2A1A0B] via-[#1C1209] to-[#120C07]',
    cues: [
      {
        id: 'cel-1',
        timeSlot: '18:00',
        title: '迎壽星入席・全場熱烈歡呼',
        durationMin: 8,
        cueNote: '按下「敲鑼開場」與「熱烈掌聲」，請子女攙扶壽星緩緩入座主桌',
        mcScript:
          '各位敬愛的親朋好友大家晚安！今天是咱們最敬愛的壽星八秩大壽的大喜之日，讓我們用最熱情的掌聲，歡迎神采奕奕的壽星與全體家族閃亮登場！',
        done: false,
      },
      {
        id: 'cel-2',
        timeSlot: '18:15',
        title: '子女獻壽桃・點蠟燭齊唱生日快樂歌',
        durationMin: 12,
        cueNote: '推上壽桃與蛋糕，引導全場大合唱祝壽歌',
        mcScript:
          '福如東海長流水、壽比南山不老松！現在請子孫們獻上大壽桃，全場親友一起打拍子，把最響亮的生日快樂歌獻給我們的壽星！',
        done: false,
      },
      {
        id: 'cel-3',
        timeSlot: '18:35',
        title: '家族三代同堂大合照與舉杯開席',
        durationMin: 15,
        cueNote: '攝影師就位，拍完家族合照後宣布正式上菜',
        mcScript:
          '感謝所有親友遠道而來沾沾長輩的福氣，現在請大家舉杯同祝壽星身體健康、呷百二！也請大家慢慢享用今晚豐盛的佳餚！',
        done: false,
      },
    ],
    vips: [
      { id: 'cv-1', title: '今日壽星', name: '黃老夫人', speechMin: 3, announced: false },
      { id: 'cv-2', title: '家屬代表', name: '長子 黃先生', speechMin: 3, announced: false },
    ],
  },
  conference: {
    id: 'conference',
    label: '會員大會・開幕剪綵・交接典禮',
    shortLabel: '大會典禮',
    defaultEventTitle: '2026 年度全國會員代表大會暨理監事交接典禮',
    defaultVenue: '國際會議中心 1F 大會堂',
    defaultHost: '大會司儀',
    toneDescription: '專業俐落・氣勢恢宏',
    accentTextClass: 'text-sky-300',
    accentBgClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    stageBackdropClass: 'from-[#0D1C33] via-[#0B1526] to-[#080E1A]',
    cues: [
      {
        id: 'conf-1',
        timeSlot: '09:30',
        title: '大會開始・主席宣布開會並介紹貴賓',
        durationMin: 10,
        cueNote: '按下「頒獎號角」，確認出席人數已達法定開會人數',
        mcScript:
          '各位長官、貴賓、全體會員代表大家早安！現在出席人數已達法定開會人數，大會正式開始。首先謹代表主辦單位歡迎所有蒞臨指導的貴賓！',
        done: false,
      },
      {
        id: 'conf-2',
        timeSlot: '09:45',
        title: '長官與貴賓致詞',
        durationMin: 15,
        cueNote: '依右側貴賓順序唱名，超過時間前 30 秒輕按倒數提醒',
        mcScript:
          '接下來恭請我們最敬重的貴賓上台致詞勉勵，讓我們用熱烈的掌聲歡迎！',
        done: false,
      },
      {
        id: 'conf-3',
        timeSlot: '10:05',
        title: '印信交接・開幕剪綵與年度績優表揚頒獎',
        durationMin: 20,
        cueNote: '禮儀人員遞上印信／金剪刀，搭配「頒獎號角」與「熱烈掌聲」',
        mcScript:
          '現在進行最隆重的交接與頒獎表揚儀式！請監交人、卸任理事長與新任理事長就位，讓我們共同見證榮耀傳承的歷史時刻！',
        done: false,
      },
      {
        id: 'conf-4',
        timeSlot: '10:30',
        title: '提案討論・全體大合照與禮成',
        durationMin: 25,
        cueNote: '引導全體貴賓移步舞台中央拍攝大會團體紀念照',
        mcScript:
          '感謝全體會員代表的熱烈參與，今天各項議程均圓滿完成。現在請所有貴賓移步舞台前方大合照，預祝各位事業駿業宏開，大會禮成！',
        done: false,
      },
    ],
    vips: [
      { id: 'fv-1', title: '大會主席', name: '陳理事長', speechMin: 5, announced: false },
      { id: 'fv-2', title: '監交貴賓', name: '林榮譽顧問', speechMin: 3, announced: false },
      { id: 'fv-3', title: '特邀貴賓', name: '周執行長', speechMin: 4, announced: false },
    ],
  },
};

export interface GalaPrizeItem {
  id: string;
  tierName: string;
  prizeTitle: string;
  qty: number;
  sponsor: string;
  winners: string[];
}

export interface GalaTeamScore {
  id: string;
  name: string;
  colorClass: string;
  score: number;
}

export const DEFAULT_GALA_PRIZES: GalaPrizeItem[] = [
  {
    id: 'pr-1',
    tierName: '加碼現金獎',
    prizeTitle: '董事長現場加碼紅包 NT$ 6,000',
    qty: 3,
    sponsor: '董事長',
    winners: [],
  },
  {
    id: 'pr-2',
    tierName: '貳獎',
    prizeTitle: '高階智慧型手機 / 平板好禮',
    qty: 2,
    sponsor: '總經理',
    winners: [],
  },
  {
    id: 'pr-3',
    tierName: '頭獎',
    prizeTitle: '雙人豪華郵輪旅遊大獎',
    qty: 1,
    sponsor: '大會主辦單位',
    winners: [],
  },
];

export const DEFAULT_GALA_TEAMS: GalaTeamScore[] = [
  { id: 'tm-1', name: '金龍隊', colorClass: 'border-amber-400/70 text-amber-300', score: 0 },
  { id: 'tm-2', name: '紅火隊', colorClass: 'border-rose-400/70 text-rose-300', score: 0 },
  { id: 'tm-3', name: '藍鯨隊', colorClass: 'border-sky-400/70 text-sky-300', score: 0 },
  { id: 'tm-4', name: '翡翠隊', colorClass: 'border-emerald-400/70 text-emerald-300', score: 0 },
];

export const DEFAULT_GALA_RUNDOWN: RundownCueItem[] = [
  {
    id: 'gala-1',
    timeSlot: '18:30',
    title: '震撼開場倒數・主持人雙口熱場',
    durationMin: 10,
    cueNote: '按下「敲鑼開場」→「全場歡呼」，帶動現場尖叫聲分貝',
    mcScript:
      '現場所有最熱情、最有活力的好朋友大家晚安！今晚沒有煩惱、只有尖叫與大獎！雙手借給我，一起用最狂熱的掌聲揭開今年度最盛大的璀璨晚會！',
    done: false,
  },
  {
    id: 'gala-2',
    timeSlot: '18:50',
    title: '第一輪幸運摸彩（紅包暖場抽獎）',
    durationMin: 12,
    cueNote: '打開下方抽獎機，按「鼓聲懸念」→ 揭曉名單 →「中獎慶祝」',
    mcScript:
      '緊接著第一波好運就要降臨囉！請把您手上的摸彩券握緊，倒數三、二、一，讓我們看看第一位把大紅包抱回家的超級幸運兒是誰！',
    done: false,
  },
  {
    id: 'gala-3',
    timeSlot: '19:20',
    title: '分組舞台互動遊戲・團隊搶分大賽',
    durationMin: 20,
    cueNote: '搭配「團隊計分板」即時加分，勝隊頒發團隊獎金',
    mcScript:
      '現在進入最刺激的團隊PK賽！請各隊派出最強代表來到舞台中央，每一題答對立刻加 10 分，現場親友團尖叫聲越大，主持人再加碼送分喔！',
    done: false,
  },
  {
    id: 'gala-4',
    timeSlot: '20:00',
    title: '卡拉OK大歡唱＆頭獎壓軸揭曉',
    durationMin: 30,
    cueNote: '可切換「卡拉OK點歌系統」讓貴賓點歌合唱，再回晚會抽出頭獎',
    mcScript:
      '歡樂的歌聲響徹全場！壓軸大獎即將在全場見證下抽出，祝大家滿載而歸、明年更上一層樓！',
    done: false,
  },
];

export type KaraokeCategory =
  | '全部'
  | '台語經典'
  | '國語金曲'
  | '婚宴喜慶'
  | '晚會合唱'
  | '懷舊老歌'
  | '日粵經典';

export interface KaraokeSongItem {
  code: string;
  title: string;
  artist: string;
  category: Exclude<KaraokeCategory, '全部'>;
  durationSec: number;
  youtubeUrl?: string;
  lyrics: string[];
}

export const KARAOKE_SONGBOOK: KaraokeSongItem[] = [
  {
    code: '10001',
    title: '愛拚才會贏',
    artist: '葉啟田',
    category: '台語經典',
    durationSec: 218,
    lyrics: [
      '一時失志不免怨嘆，一時落魄不免膽寒',
      '那通失去希望，每日醉茫茫，無魂有體親像稻草人',
      '人生可比是海上的波浪，有時起有時落',
      '好運歹運，總嘛要照起工來行',
      '三分天註定，七分靠打拚，愛拚才會贏！',
    ],
  },
  {
    code: '10002',
    title: '家後',
    artist: '江蕙',
    category: '台語經典',
    durationSec: 256,
    lyrics: [
      '有一日咱若老，找無人甲咱友孝',
      '我會陪你，坐惦椅寮，聽你講少年的時陣你有外敖',
      '吃好吃醜無計較，怨天怨地嘛袂曉',
      '你的手，我會甲你牽條條，因為我是你的家後',
      '阮將青春嫁置恁兜，阮對少年跟你跟甲老',
    ],
  },
  {
    code: '10003',
    title: '舞女',
    artist: '陳小雲',
    category: '台語經典',
    durationSec: 224,
    lyrics: [
      '打扮著妖嬌模樣，陪人客搖來搖去',
      '紅紅的霓虹燈，閃閃熾熾，引我心傷悲',
      '啊～誰人會凍了解，做舞女的悲哀',
      '暗暗流著目屎，也是格甲笑咳咳',
      '來來來來跳舞，腳步若顛倒退，不管伊是誰',
    ],
  },
  {
    code: '10004',
    title: '酒後的心聲',
    artist: '江蕙',
    category: '台語經典',
    durationSec: 262,
    lyrics: [
      '山盟海誓，咱兩人有咒詛',
      '為怎樣你，偏偏來變卦',
      '我想袂曉，你哪會這無情',
      '啊～我無醉我無醉無醉，請你嘸免同情我',
      '酒若入喉，痛入心肝，傷心的傷心的我',
    ],
  },
  {
    code: '10005',
    title: '世界第一等',
    artist: '劉德華 / 伍佰',
    category: '晚會合唱',
    durationSec: 245,
    lyrics: [
      '人生的風景，親像大海的風湧',
      '有時猛有時平，親愛朋友你著小心',
      '人生的環境，乞食嘛會出頭天',
      '莫怨天莫尤人，命順命歹攏是一生',
      '一杯酒兩角銀，三不五時嘛來湊陣，若要講博感情，我是世界第一等！',
    ],
  },
  {
    code: '10006',
    title: '堅持',
    artist: '翁立友',
    category: '台語經典',
    durationSec: 248,
    lyrics: [
      '頭前的路不知多長多呢苦，看不著，走著一步算一步',
      '雨水那落，已經沾濕我的衫褲，這陣風只是乎我更加堅強',
      '成功的背後，嘛不知有多少苦楚，阮選擇的路，一定堅持到成功',
      '堅定的心伴阮向前走，請你會記著阮的名',
    ],
  },
  {
    code: '20001',
    title: '月亮代表我的心',
    artist: '鄧麗君',
    category: '懷舊老歌',
    durationSec: 212,
    lyrics: [
      '你問我愛你有多深，我愛你有幾分',
      '我的情也真，我的愛也真，月亮代表我的心',
      '輕輕的一個吻，已經打動我的心',
      '深深的一段情，叫我思念到如今',
      '你去想一想，你去看一看，月亮代表我的心',
    ],
  },
  {
    code: '20002',
    title: '甜蜜蜜',
    artist: '鄧麗君',
    category: '婚宴喜慶',
    durationSec: 209,
    lyrics: [
      '甜蜜蜜，你笑得甜蜜蜜，好像花兒開在春風裡',
      '開在春風裡，在哪裡，在哪裡見過你',
      '你的笑容這樣熟悉，我一時想不起',
      '啊～在夢裡，夢裡夢裡見過你，甜蜜笑得多甜蜜',
      '是你，是你，夢見的就是你！',
    ],
  },
  {
    code: '20003',
    title: '朋友',
    artist: '周華健',
    category: '晚會合唱',
    durationSec: 308,
    lyrics: [
      '這些年一個人，風也過雨也走',
      '有過淚有過錯，還記得堅持什麼',
      '真愛過才會懂，會寂寞會回首',
      '朋友一生一起走，那些日子不再有',
      '一句話一輩子，一生情一杯酒，朋友不曾孤單過！',
    ],
  },
  {
    code: '20004',
    title: '你是我的眼',
    artist: '蕭煌奇',
    category: '國語金曲',
    durationSec: 318,
    lyrics: [
      '如果我能看得見，就能輕易地分辨白天黑夜',
      '就能準確地在人群中牽住你的手',
      '你是我的眼，帶我領略四季的變換',
      '你是我的眼，帶我穿越擁擠的人潮',
      '因為你是我的眼，讓我看見這世界就在我眼前',
    ],
  },
  {
    code: '20005',
    title: '十年',
    artist: '陳奕迅',
    category: '國語金曲',
    durationSec: 205,
    lyrics: [
      '如果那兩個字沒有顫抖，我不會發現我難受',
      '怎麼說出口，也不過是分手',
      '十年之前，我不認識你，你不屬於我',
      '我們還是一樣，陪在一個陌生人左右',
      '十年之後，我們是朋友，還可以問候',
    ],
  },
  {
    code: '20006',
    title: '小幸運',
    artist: '田馥甄',
    category: '國語金曲',
    durationSec: 265,
    lyrics: [
      '我聽見雨滴落在青青草地，我聽見遠方下課鐘聲響起',
      '可是我沒有聽見你的聲音，認真呼喚我姓名',
      '原來你是我最想留住的幸運，原來我們和愛情曾經靠得那麼近',
      '與你相遇好幸運，可我也失去為你淚流滿面的權利',
    ],
  },
  {
    code: '30001',
    title: '今天妳要嫁給我',
    artist: '陶喆 & 蔡依林',
    category: '婚宴喜慶',
    durationSec: 271,
    lyrics: [
      '春暖的花開帶走冬天的感傷，微風吹來浪漫的氣息',
      '每一首情歌忽然充滿意義，我就在此刻突然見到妳',
      '聽我說，手牽手，跟我一起走，創造幸福的生活',
      '昨天已來不及，明天就會可惜，今天嫁給我好嗎！',
    ],
  },
  {
    code: '30002',
    title: '小酒窩',
    artist: '林俊傑 & 蔡卓妍',
    category: '婚宴喜慶',
    durationSec: 218,
    lyrics: [
      '我還在尋找，一個依靠和一個擁抱',
      '誰替我祈禱，替我煩惱，為我生氣為我鬧',
      '小酒窩長睫毛，是你最美的記號',
      '我每天睡不著，想念你的微笑，你不知道你對我多麼重要',
      '終於找到心有靈犀的美好，一輩子暖暖的好',
    ],
  },
  {
    code: '30003',
    title: '最重要的決定',
    artist: '范瑋琪',
    category: '婚宴喜慶',
    durationSec: 256,
    lyrics: [
      '我常在想應該再也找不到，任何人像你對我那麼好',
      '好到我的家人也被照料，我的朋友還為你撐腰',
      '你是我最重要的決定，我願意每天在你身邊蘇醒',
      '就連吵架也很過癮不會冷冰，因為真愛沒有輸贏只有親密',
    ],
  },
  {
    code: '40001',
    title: '派對動物',
    artist: '五月天',
    category: '晚會合唱',
    durationSec: 282,
    lyrics: [
      'Let us go party party all night, oh oh oh oh!',
      '不管你是誰，不管你在哪裡，把雙手全部舉起來',
      '我們天生就是派對動物，今晚讓快樂全場沸騰',
      '越夜越美麗，掌聲與尖叫不要停！',
    ],
  },
  {
    code: '40002',
    title: '三天三夜',
    artist: '張惠妹',
    category: '晚會合唱',
    durationSec: 270,
    lyrics: [
      '一點都不會累，我已經跳了三天三夜',
      '我現在的心情喝汽水也會醉，完全都不會累',
      '三天三夜的三更半夜，跳舞不要停歇',
      '全場一起嗨起來，舉起雙手跳動全場！',
    ],
  },
  {
    code: '40003',
    title: '乾杯',
    artist: '五月天',
    category: '晚會合唱',
    durationSec: 289,
    lyrics: [
      '會不會有一天，時間真的能倒退',
      '退回你的我的，回不去的悠悠的歲月',
      '舉起這一杯，敬我們一路相伴的好夥伴',
      '終究會有一天，我們都變成昨天的少年，乾杯！',
    ],
  },
  {
    code: '50001',
    title: '上海灘',
    artist: '葉麗儀',
    category: '日粵經典',
    durationSec: 196,
    lyrics: [
      '浪奔浪流，萬里滔滔江水永不休',
      '淘盡了世間事，混作滔滔一片潮流',
      '是喜是愁，浪裡分不清歡笑悲憂',
      '成功失敗，浪裡看不出有未有',
      '愛你恨你問君知否，似大江一發不收',
    ],
  },
  {
    code: '50002',
    title: '海闊天空',
    artist: 'Beyond',
    category: '日粵經典',
    durationSec: 325,
    lyrics: [
      '今天我寒夜裡看雪飄過，懷著冷卻了的心窩漂遠方',
      '風雨裡追趕，霧裡分不清影蹤，天空海闊你與我可會變',
      '原諒我這一生不羈放縱愛自由',
      '也會怕有一天會跌倒，背棄了理想誰人都可以',
      '那會怕有一天只你共我！',
    ],
  },
  {
    code: '50003',
    title: '北國之春（榕樹下原曲）',
    artist: '千昌夫',
    category: '日粵經典',
    durationSec: 235,
    lyrics: [
      '白樺青空南風，こぶし咲くあの丘北國の',
      '啊～北國之春，路邊榕樹下是我懷念的地方',
      '晴朗的天空，涼爽的風，還有你溫暖的笑容',
      '故鄉的歌聲輕輕響起，陪伴今夜相聚時光',
    ],
  },
  {
    code: '50004',
    title: '夜來香',
    artist: '鄧麗君 / 李香蘭',
    category: '懷舊老歌',
    durationSec: 208,
    lyrics: [
      '那南風吹來清涼，那夜鶯啼聲輕唱',
      '月下的花兒都入夢，只有那夜來香吐露著芬芳',
      '我愛這夜色茫茫，也愛這夜鶯歌唱',
      '更愛那花一般的夢，擁抱著夜來香，吻著夜來香',
    ],
  },
  {
    code: '50005',
    title: '恰似你的溫柔',
    artist: '蔡琴',
    category: '懷舊老歌',
    durationSec: 264,
    lyrics: [
      '某年某月的某一天，就像一張破碎的臉',
      '難以開口道再見，就讓一切走遠',
      '這不是一件容易的事，我們卻都沒有哭泣',
      '讓它淡淡地來，讓它好好地去',
      '到如今年復一年，我不能停止懷念，懷念你懷念從前',
    ],
  },
  {
    code: '50006',
    title: '望春風',
    artist: '台灣經典民謠',
    category: '懷舊老歌',
    durationSec: 192,
    lyrics: [
      '獨夜無伴守燈下，清風對面吹',
      '十七八歲未出嫁，看著少年家',
      '果然標緻面肉白，誰家人子弟',
      '想要問伊驚歹勢，心內彈琵琶',
    ],
  },
];

export function extractYouTubeVideoId(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}
