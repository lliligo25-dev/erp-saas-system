/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TutorialLessonId =
  | 'tri_engine'
  | 'quality_1080p'
  | 'cohost'
  | 'qrcode_mall'
  | 'boardroom_ai';

export type TutorialCategoryKey =
  | 'tri_engine'
  | 'quality_1080p'
  | 'cohost'
  | 'qrcode_mall'
  | 'boardroom_ai'
  | 'compliance';

export interface TutorialCategoryMeta {
  id: TutorialCategoryKey;
  label: string;
}

export const TUTORIAL_CATEGORIES: TutorialCategoryMeta[] = [
  { id: 'tri_engine', label: '三引擎開播與防護' },
  { id: 'quality_1080p', label: '1080p 畫質與簡報' },
  { id: 'cohost', label: '上台連麥與控場' },
  { id: 'qrcode_mall', label: 'QR 導購與百貨合規' },
  { id: 'boardroom_ai', label: '高管會議與 AI 紀要' },
  { id: 'compliance', label: '總部培訓與政策' },
];

export interface TutorialStepSpec {
  id: string;
  stepLabel: string;
  title: string;
  durationSec: number;
  narration: string;
  caption: string;
  actionHint: string;
  /** Target pointer coordinates in percent (0-100) on the 16:9 stage */
  pointerX: number;
  pointerY: number;
  sceneKey: string;
}

export interface TutorialLessonSpec {
  id: TutorialLessonId;
  numberLabel: string;
  title: string;
  subtitle: string;
  totalDurationLabel: string;
  audience: string;
  steps: TutorialStepSpec[];
}

export const BUILTIN_TUTORIAL_LESSONS: TutorialLessonSpec[] = [
  {
    id: 'tri_engine',
    numberLabel: '第 1 課',
    title: '三引擎開播與防爆帳流量保護',
    subtitle: '掌握 P2P 零成本直連、Cloudflare 與 LiveKit 雲端 SFU 切換與公開正式主機設定',
    totalDurationLabel: '1 分 15 秒',
    audience: '光匣主播 · 百貨專櫃 · 企業主持人',
    steps: [
      {
        id: 'tri-1',
        stepLabel: '步驟 1 / 4',
        title: '切換公開正式主機，避免他人掃碼 403',
        durationSec: 12,
        narration:
          '第一步，進入光匣直播大廳後，若網址是開發預覽網域，請先點選公開正式主機。這樣手機掃描您的 QR Code 時，就能免登入直接進入直播間，不會出現 403 權限阻擋。',
        caption: '先切換「公開正式主機」，確保他人手機免帳號掃碼即刻入座。',
        actionHint: '點選大廳上方的「公開正式主機（不 403）」',
        pointerX: 66,
        pointerY: 28,
        sceneKey: 'tri_host_domain',
      },
      {
        id: 'tri-2',
        stepLabel: '步驟 2 / 4',
        title: '依人數與方案選擇三引擎傳輸模式',
        durationSec: 15,
        narration:
          '第二步，選擇最適合的影音傳輸引擎。200 元月租方案預設使用內建 P2P 直連，零流量成本；升級 500 元專業版後，可開啟 Cloudflare 或 LiveKit 雲端 SFU，支援數十人同時收看依然順暢。',
        caption: '200 元月租走 P2P 零成本；500 元三引擎專業版解鎖 Cloudflare 與 LiveKit SFU。',
        actionHint: '在開播設定選擇「自動最佳引擎」或指定 Cloudflare / LiveKit',
        pointerX: 52,
        pointerY: 54,
        sceneKey: 'tri_engine_pick',
      },
      {
        id: 'tri-3',
        stepLabel: '步驟 3 / 4',
        title: '自動 100GB 月流量安全閥保護',
        durationSec: 14,
        narration:
          '第三步，不用擔心流量超標爆帳。專業版內含每月 100 GB 雲端 SFU 額度，後端即時累計用量；一旦達上限會自動降級回免費 P2P 引擎繼續直播，絕不中斷也不產生額外欠費。',
        caption: '達 100GB 額度上限時系統自動無縫回切 P2P，徹底杜絕意外雲端帳單。',
        actionHint: '檢視訂閱卡片上的「本月 SFU 流量儀表」與加購按鈕',
        pointerX: 74,
        pointerY: 62,
        sceneKey: 'tri_quota_guard',
      },
      {
        id: 'tri-4',
        stepLabel: '步驟 4 / 4',
        title: '填寫房名並一鍵啟動直播間',
        durationSec: 12,
        narration:
          '最後輸入您的直播標題與主播暱稱，點選立即開播，系統會自動建立獨立加密房號，並即刻開啟 1080p 攝影機畫面與專屬分享連結。',
        caption: '點擊「立即開啟直播間」，獨立房號不會洩漏至外部大廳。',
        actionHint: '點擊底部「立即開播」進入攝影棚主控畫面',
        pointerX: 50,
        pointerY: 82,
        sceneKey: 'tri_go_live',
      },
    ],
  },
  {
    id: 'quality_1080p',
    numberLabel: '第 2 課',
    title: '桌機 1080p 超清畫質熱切換與銳利簡報',
    subtitle: '解決回傳畫面模糊，開播或開會途中免斷線隨時切換四段高碼率與簡報細節模式',
    totalDurationLabel: '1 分 05 秒',
    audience: '桌機直播主 · 企業高管簡報者',
    steps: [
      {
        id: 'q-1',
        stepLabel: '步驟 1 / 4',
        title: '桌機端自動預設 1080p 超清高碼率',
        durationSec: 12,
        narration:
          '使用桌機開啟直播或高管會議時，系統已自動關閉會把遠端畫面壓模糊的動態降畫質機制，並預設採用 1920 乘 1080、每秒 30 格、4.2 Mbps 高碼率回傳。',
        caption: '桌機端自動啟用 1080p · 30fps · 4.2 Mbps，鎖定解析度優先不降清。',
        actionHint: '建立會議或開播前可確認畫質選項已設為「1080p 超清」',
        pointerX: 34,
        pointerY: 50,
        sceneKey: 'q_default_1080p',
      },
      {
        id: 'q-2',
        stepLabel: '步驟 2 / 4',
        title: '直播與會議中「不斷線」即時熱切換畫質',
        durationSec: 14,
        narration:
          '如果正在展示細小商品紋理或財務報表，直接點選底部工具列的畫質切換鈕，即可即時升檔至 1080p 加強 6 Mbps；若遇對方網路較弱，也可一鍵切回 720p，全程完全不斷線。',
        caption: '直播／會議中點擊底部畫質切換鈕，同步套用至 P2P、Cloudflare 與 LiveKit。',
        actionHint: '在底部控制列點選「1080p+ 6M」或「超清 1080p」',
        pointerX: 60,
        pointerY: 82,
        sceneKey: 'q_hot_switch',
      },
      {
        id: 'q-3',
        stepLabel: '步驟 3 / 4',
        title: '開啟 1080p 細節優先螢幕簡報共享',
        durationSec: 14,
        narration:
          '分享投影片、Excel 或報價單時，點選共享螢幕。系統會自動切換成細節文字銳利編碼，將碼率提升至 5.5 到 6 Mbps，讓所有高管與觀眾看清楚每一個數字與小字。',
        caption: '簡報共享自動啟用細節銳利編碼與 6 Mbps 高碼率，報表文字清晰不糊。',
        actionHint: '點擊工具列「簡報共享」並選擇要展示的視窗或分頁',
        pointerX: 43,
        pointerY: 82,
        sceneKey: 'q_screen_share',
      },
      {
        id: 'q-4',
        stepLabel: '步驟 4 / 4',
        title: '即時確認上方實際輸出解析度',
        durationSec: 11,
        narration:
          '畫面頂端狀態列每三秒自動回報實際鏡頭輸出解析度與目前使用引擎，讓您一眼確認畫面正以 1920 乘 1080 真高畫質傳送給所有觀眾。',
        caption: '上方狀態列即時顯示實際解析度（例如 1920×1080 · 30fps），畫質一目了然。',
        actionHint: '查看畫面頂端右側的即時解析度讀數',
        pointerX: 76,
        pointerY: 18,
        sceneKey: 'q_live_meter',
      },
    ],
  },
  {
    id: 'cohost',
    numberLabel: '第 3 課',
    title: '雙向視訊上台連麥與鏡頭控場',
    subtitle: '手把手演練觀眾舉手申請上台、主播核准雙向視訊通話、切換後鏡頭實拍商品',
    totalDurationLabel: '1 分 00 秒',
    audience: '直播主 · 1 對 1 視訊顧問 · 家庭關懷',
    steps: [
      {
        id: 'co-1',
        stepLabel: '步驟 1 / 4',
        title: '觀眾免安裝一鍵點選「申請視訊連麥」',
        durationSec: 12,
        narration:
          '觀眾透過瀏覽器進入直播間後，不需要下載任何 App，只要點選下方「視訊連麥」或「語音連麥」，主播端就會立刻收到清晰的舉手通知。',
        caption: '觀眾掃碼進入即可點選「申請視訊連麥」，零門檻開啟雙向面對面溝通。',
        actionHint: '觀眾端點擊底部「視訊連麥」按鈕',
        pointerX: 36,
        pointerY: 79,
        sceneKey: 'co_viewer_request',
      },
      {
        id: 'co-2',
        stepLabel: '步驟 2 / 4',
        title: '主播端一鍵核准上台（或開啟自動接通）',
        durationSec: 13,
        narration:
          '主播在右側互動抽屜看到連麥佇列後，按下「同意上麥」，對方畫面就會在 1 秒內躍上雙向分割舞台；若為熟客或家庭守護，也可在開播前勾選自動同意上麥。',
        caption: '主播點選「同意上麥」，雙向低延遲視訊畫面即刻並排呈現。',
        actionHint: '在右側連麥清單點選綠色「同意上麥」按鈕',
        pointerX: 78,
        pointerY: 42,
        sceneKey: 'co_host_approve',
      },
      {
        id: 'co-3',
        stepLabel: '步驟 3 / 4',
        title: '前後鏡頭即時熱切換實拍細節',
        durationSec: 13,
        narration:
          '帶貨或視訊看貨時，隨時點選「翻轉鏡頭」，即可從主播自拍前鏡頭無縫切換至後鏡頭近距離特寫商品，所有連線中的觀眾都不會斷線黑畫面。',
        caption: '「翻轉鏡頭」支援不斷線熱切換，從自拍立即轉為商品近距離實拍。',
        actionHint: '點擊底部工具列「切換前後鏡頭」圖示',
        pointerX: 52,
        pointerY: 82,
        sceneKey: 'co_flip_cam',
      },
      {
        id: 'co-4',
        stepLabel: '步驟 4 / 4',
        title: '秩序控場：單鍵請下台與全場靜音',
        durationSec: 11,
        narration:
          '通話完成或需要換下一位貴賓上台時，主播只要點選該位嘉賓旁的「請下台」，即可優雅切回觀眾模式，保持直播節奏流暢有秩序。',
        caption: '主播擁有完整麥序權限，可隨時單鍵「請下台」迎接下一位來賓。',
        actionHint: '點選在麥嘉賓卡片旁的「請下台」按鈕',
        pointerX: 78,
        pointerY: 64,
        sceneKey: 'co_remove_guest',
      },
    ],
  },
  {
    id: 'qrcode_mall',
    numberLabel: '第 4 課',
    title: 'QR Code 分享導購與雲端星光百貨簽約培訓',
    subtitle: '分辨光匣獨立自主開播與百貨三關合規督導，善用 QR Code 與購物袋即時記帳分潤',
    totalDurationLabel: '1 分 10 秒',
    audience: '光匣獨立會員 · 雲端星光百貨專櫃主理人',
    steps: [
      {
        id: 'qr-1',
        stepLabel: '步驟 1 / 4',
        title: '一鍵展開專屬 QR Code 與 LINE 分享連結',
        durationSec: 13,
        narration:
          '開播後點選右上方「分享 QR Code」，可將專屬條碼投放到螢幕、列印成桌面立牌，或直接複製連結貼到 LINE 群組。光匣獨立會員房號完全私密，只透過您的分享進入。',
        caption: '光匣獨立房號不公開於大廳，純靠專屬 QR Code 與分享連結私域引流。',
        actionHint: '點選頂部「分享邀請 / QR Code」展開專屬二維碼',
        pointerX: 76,
        pointerY: 22,
        sceneKey: 'qr_share_card',
      },
      {
        id: 'qr-2',
        stepLabel: '步驟 2 / 4',
        title: '直播間內掛載推薦商品，觀眾邊看邊喊單',
        durationSec: 14,
        narration:
          '在商品抽屜上架當場主推商品後，觀眾只要點擊右下角購物袋就能直接下單，系統同步顯示成交跑馬燈，並自動計算櫃長分潤、推薦獎金與業績報表。',
        caption: '觀眾邊看視訊邊點購物袋下單，成交即時入帳並自動拆分分潤獎金。',
        actionHint: '開啟右側「商品櫥窗」釘選主推商品卡片',
        pointerX: 74,
        pointerY: 56,
        sceneKey: 'qr_cart_order',
      },
      {
        id: 'qr-3',
        stepLabel: '步驟 3 / 4',
        title: '雲端星光百貨專櫃：三關簽約與培訓認證',
        durationSec: 14,
        narration:
          '若想進駐「雲端星光百貨」公開樓層獲取全館導流，需依序完成三關認證：第一關線上簽署專櫃合規合約，第二關通過 80 分教育培訓測驗，第三關經總部審核核准即可正式上架。',
        caption: '百貨專櫃採三關把關：電子簽約 → 80 分培訓認證 → 總部核准開播。',
        actionHint: '在百貨專櫃卡片點選「簽約與教育培訓認證」完成第 1、2 關',
        pointerX: 46,
        pointerY: 52,
        sceneKey: 'qr_mall_3gates',
      },
      {
        id: 'qr-4',
        stepLabel: '步驟 4 / 4',
        title: '總部靜默巡房督導與合規守護',
        durationSec: 12,
        narration:
          '總部督導人員可在「合約培訓與督導台」隨時核准新專櫃、檢視開播狀態，必要時可靜默巡房、發送合規黃牌提醒或強制下播，維護整個雲端百貨的品牌信譽。',
        caption: '總部具備即時督導權限（靜默巡房／黃牌提醒／強制下播），保障商譽。',
        actionHint: '總部人員切換至「合約培訓與總部督導台」管理專櫃與續約',
        pointerX: 68,
        pointerY: 30,
        sceneKey: 'qr_hq_supervise',
      },
    ],
  },
  {
    id: 'boardroom_ai',
    numberLabel: '第 5 課',
    title: '企業高管 AI 會議室：分組討論與逐字稿派辦',
    subtitle: '勝過傳統視訊軟體：數十位主管同場簡報、一鍵分組召回、即時中文逐字稿直寫 ERP 代辦',
    totalDurationLabel: '1 分 20 秒',
    audience: '董事長 · 總經理 · 各部門高階主管',
    steps: [
      {
        id: 'br-1',
        stepLabel: '步驟 1 / 4',
        title: '建立高管加密會議室並鎖定浮水印防護',
        durationSec: 13,
        narration:
          '進入企業高管 AI 會議室大廳，輸入例會名稱與主持人部門職稱，勾選「防翻拍動態浮水印」與「會議室密碼鎖定」，並選擇 Cloudflare 或 LiveKit 三引擎即可一鍵召開高階會議。',
        caption: '內建防翻拍浮水印與密碼鎖定，保護企業財務與策略機密不外洩。',
        actionHint: '設定會議標題、1080p 畫質與安全浮水印後點「開啟高管會議室」',
        pointerX: 35,
        pointerY: 66,
        sceneKey: 'br_create_room',
      },
      {
        id: 'br-2',
        stepLabel: '步驟 2 / 4',
        title: '一鍵建立部門分組討論室與全體廣播召回',
        durationSec: 15,
        narration:
          '大型例會需要小組激盪時，主持人開啟右側「分組討論」面板，自由建立行銷組、財務組或技術組，將對應主管分配入房；討論完畢按下「全體召回主會場」，所有主管立即回到大會。',
        caption: '各部門分組獨立音視訊隔離，主持人可跨組發送廣播或一鍵全體召回。',
        actionHint: '點選右側「分組討論」標籤建立小組並操作「全體召回」',
        pointerX: 76,
        pointerY: 46,
        sceneKey: 'br_breakout',
      },
      {
        id: 'br-3',
        stepLabel: '步驟 3 / 4',
        title: '開啟即時中文語音逐字稿與重點標記',
        durationSec: 14,
        narration:
          '會議過程中點選「開始即時逐字稿」，系統會自動把每位高管的發言轉成繁體中文文字記錄，並標註部門、職稱與時間戳記，也可以手動補記關鍵決議事項。',
        caption: '即時繁體中文語音辨識自動歸戶發言人職稱與時間戳，免專人打字。',
        actionHint: '點選右側「AI 逐字稿」並開啟「即時語音辨識」',
        pointerX: 74,
        pointerY: 36,
        sceneKey: 'br_transcript',
      },
      {
        id: 'br-4',
        stepLabel: '步驟 4 / 4',
        title: 'Gemini AI 生成決議紀要並一鍵寫入 ERP 代辦',
        durationSec: 15,
        narration:
          '會後按下「Gemini AI 生成決議紀要」，系統會自動整理核心結論、風險提醒與各部門行動清單；點選「派發至 ERP 代辦」，決議事項立即同步進入 ERP 系統追蹤執行，真正實現開完會就落地。',
        caption: '這是超越 Zoom／Teams 的關鍵：AI 決議一鍵寫入 ERP 代辦清單閉環追蹤。',
        actionHint: '點選「AI 生成決議紀要」→「同步派發至 ERP 代辦清單」',
        pointerX: 74,
        pointerY: 74,
        sceneKey: 'br_ai_erp',
      },
    ],
  },
];
