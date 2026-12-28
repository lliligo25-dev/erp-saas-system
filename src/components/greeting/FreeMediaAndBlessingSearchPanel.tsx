/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  BookOpenText,
  Copy,
  Download,
  Globe,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { GREETING_BACKDROPS, GreetingCardLayoutStyle } from './greetingCardCatalog';
import botanicalOrchardImg from '../../assets/images/pavilion_botanical_orchard_1797416610403.jpg';
import petSanctuaryImg from '../../assets/images/pavilion_pet_sanctuary_1797416611909.jpg';
import aquariumParkImg from '../../assets/images/pavilion_aquarium_park_1797416611733.jpg';
import streetBuskerImg from '../../assets/images/pavilion_street_busker_1797416610994.jpg';

type SearchScope = 'all' | 'photos' | 'articles' | 'blessings';
type BlessingDomainFilter =
  | '全部'
  | '平時早安晚安'
  | '傳統節慶'
  | '生日祝壽'
  | '婚嫁喬遷開幕'
  | '升遷退休畢業'
  | '健康康復感恩';

export interface CuratedFreePhotoAsset {
  id: string;
  title: string;
  tags: string[];
  mood: string;
  license: string;
  imageUrl: string;
  backdropKey?: string;
  fallbackGradient: string;
  sourceLabel: string;
}

export interface CuratedGreetingArticle {
  id: string;
  kind: '圖卡文章' | '祝賀詞';
  domain: Exclude<BlessingDomainFilter, '全部'>;
  occasion: string;
  recipientHint: string;
  headline: string;
  idioms: string[];
  body: string;
  signatureHint: string;
  recommendedBackdropKey: string;
  recommendedLayout: GreetingCardLayoutStyle;
  keywords: string[];
}

interface ExternalPhotoResult {
  id: string;
  title: string;
  author: string;
  license: string;
  thumbUrl: string;
  fullUrl: string;
  proxyThumbUrl: string;
  proxyFullUrl: string;
  width: number;
  height: number;
  sourceLabel: string;
}

interface ComposedBlessingItem {
  id: string;
  formatLabel: '四字／短句祝賀詞' | '圖卡暖心短文' | '完整關懷小品文章';
  category: string;
  occasion: string;
  headline: string;
  idioms: string[];
  body: string;
  signatureHint: string;
  recommendedBackdropKey: string;
}

export interface FreeMediaAndBlessingSearchPanelProps {
  onApplyPhotoToStudio: (payload: {
    imageUrl: string;
    title: string;
    backdropKey?: string;
  }) => void;
  onApplyArticleToStudio: (payload: {
    occasion: string;
    headline: string;
    message: string;
    signatureHint?: string;
    backdropKey?: string;
    layoutStyle?: GreetingCardLayoutStyle;
  }) => void;
  onNotify: (msg: string) => void;
}

const EXTRA_CURATED_PHOTOS: CuratedFreePhotoAsset[] = [
  {
    id: 'FREE-LOCAL-ORCHARD',
    title: '果園豐收橘林晨光',
    tags: ['果樹', '豐收', '大吉大利', '平安', '田園', '春節', '健康'],
    mood: '豐收圓滿・大吉大利',
    license: '站內免費商用授權',
    imageUrl: botanicalOrchardImg,
    fallbackGradient: 'linear-gradient(135deg, #2d4425 0%, #8c5a20 100%)',
    sourceLabel: '精選免版權實拍庫',
  },
  {
    id: 'FREE-LOCAL-PET',
    title: '陽光暖心萌寵陪伴',
    tags: ['寵物', '狗狗', '貓咪', '療癒', '生日', '週末', '開心'],
    mood: '暖心療癒・笑口常開',
    license: '站內免費商用授權',
    imageUrl: petSanctuaryImg,
    fallbackGradient: 'linear-gradient(135deg, #544132 0%, #8f6f52 100%)',
    sourceLabel: '精選免版權實拍庫',
  },
  {
    id: 'FREE-LOCAL-AQUA',
    title: '湛藍海洋療癒水族',
    tags: ['海洋', '水族', '年年有餘', '療癒', '靜心', '晚安', '祝福'],
    mood: '年年有餘・舒心自在',
    license: '站內免費商用授權',
    imageUrl: aquariumParkImg,
    fallbackGradient: 'linear-gradient(135deg, #102a43 0%, #1d4e6e 100%)',
    sourceLabel: '精選免版權實拍庫',
  },
  {
    id: 'FREE-LOCAL-MUSIC',
    title: '暖夜燈光音樂藝文',
    tags: ['音樂', '晚會', '感恩', '聚會', '跨年', '聖誕', '祝福'],
    mood: '溫馨相聚・美好夜晚',
    license: '站內免費商用授權',
    imageUrl: streetBuskerImg,
    fallbackGradient: 'linear-gradient(135deg, #331e24 0%, #6b412c 100%)',
    sourceLabel: '精選免版權實拍庫',
  },
];

const CURATED_FREE_PHOTOS: CuratedFreePhotoAsset[] = [
  ...GREETING_BACKDROPS.map((b) => ({
    id: `FREE-BD-${b.key}`,
    title: b.label,
    tags: [b.label, ...b.mood.split('・'), '早安', '節慶', '祝福', '免費圖卡'],
    mood: b.mood,
    license: '站內高清免版權',
    imageUrl: b.imageUrl,
    backdropKey: b.key,
    fallbackGradient: b.fallbackGradient,
    sourceLabel: '精選免版權實拍庫',
  })),
  ...EXTRA_CURATED_PHOTOS,
];

const CURATED_ARTICLES_AND_BLESSINGS: CuratedGreetingArticle[] = [
  // 平時早安晚安
  {
    id: 'ART-01',
    kind: '圖卡文章',
    domain: '平時早安晚安',
    occasion: '早安問候小品',
    recipientHint: '家人・長輩・老友',
    headline: '早安順心・把日子過成好風景',
    idioms: ['早安平安', '歲月靜好', '順心如意'],
    body: '清晨的第一道陽光，總是悄悄替我們擦亮心情。生活不必事事完美，只要心懷善意、平安健康，泡一杯熱茶、展露一個微笑，今天就是最值得珍惜的好日子。祝您早安愉快、一路順風！',
    signatureHint: '摯友 敬祝',
    recommendedBackdropKey: 'morning_sunlight',
    recommendedLayout: 'editorial',
    keywords: ['早安', '問候', '長輩圖', '平安', '茶', '荷花', '正能量', '小品'],
  },
  {
    id: 'ART-02',
    kind: '祝賀詞',
    domain: '平時早安晚安',
    occasion: '咖啡早安・週末愉快',
    recipientHint: '同事・朋友・同學',
    headline: '早安咖啡香・週末慢生活',
    idioms: ['週末愉快', '元氣滿滿', '舒心自在'],
    body: '送上一杯剛煮好的清晨咖啡香！辛苦忙碌了一週，今天別忘了把煩惱留在昨天，好好睡個懶覺、吃頓喜歡的早餐，讓身心充飽滿滿元氣。',
    signatureHint: '老朋友 問候',
    recommendedBackdropKey: 'coffee_morning',
    recommendedLayout: 'polaroid',
    keywords: ['早安', '咖啡', '週末', '愉快', '朋友', '放鬆'],
  },
  {
    id: 'ART-03',
    kind: '圖卡文章',
    domain: '平時早安晚安',
    occasion: '天冷降溫・暖心叮嚀',
    recipientHint: '父母・長輩・親友',
    headline: '氣溫驟降・別忘了添衣保暖',
    idioms: ['天冷加衣', '健康安泰', '暖心牽掛'],
    body: '風起天涼了，早晚溫差特別明顯。出門記得圍上圍巾、多帶件保暖外套，晚上泡杯熱薑茶或溫開水暖暖身子。距離也許很遠，但我的關心始終就在身邊，請一定要照顧好自己。',
    signatureHint: '永遠牽掛您的親友',
    recommendedBackdropKey: 'weather_tea',
    recommendedLayout: 'editorial',
    keywords: ['天冷', '加衣', '保暖', '寒流', '下雨', '健康', '長輩', '關懷'],
  },
  {
    id: 'ART-04',
    kind: '圖卡文章',
    domain: '平時早安晚安',
    occasion: '星夜晚安・靜心短文',
    recipientHint: '摯友・家人・伴侶',
    headline: '晚安好夢・放下疲憊安心入眠',
    idioms: ['晚安舒心', '一夜好眠', '平安喜樂'],
    body: '忙了一整天，辛苦了。夜晚最溫柔的禮物，就是允許自己把所有未完的擔憂暫時擱下。願星光替您守夜、微風撫平眉頭，今晚睡個香甜好覺，明天醒來滿血復活。',
    signatureHint: '晚安祝福',
    recommendedBackdropKey: 'evening_blessing',
    recommendedLayout: 'cinema_bar',
    keywords: ['晚安', '好夢', '舒壓', '星空', '休息', '睡前'],
  },
  // 傳統節慶
  {
    id: 'ART-05',
    kind: '祝賀詞',
    domain: '傳統節慶',
    occasion: '農曆春節・新年賀歲',
    recipientHint: '長輩・客戶・親朋好友',
    headline: '恭賀新禧・萬事勝意福滿門',
    idioms: ['恭賀新禧', '萬事如意', '闔家平安', '財源廣進', '福壽安康'],
    body: '爆竹聲聲辭舊歲，華燈初上迎新春。感謝過去一年裡您的照顧與相伴，謹祝您與闔府親友新春快樂、身體健康硬朗、事業鴻圖大展、吉星高照一整年！',
    signatureHint: '晚輩 敬賀',
    recommendedBackdropKey: 'spring_festival',
    recommendedLayout: 'classic_frame',
    keywords: ['春節', '過年', '新年', '賀歲', '紅包', '吉祥話', '拜年'],
  },
  {
    id: 'ART-06',
    kind: '圖卡文章',
    domain: '傳統節慶',
    occasion: '中秋佳節・賞月團圓文章',
    recipientHint: '遠方親友・家族群組・貴人',
    headline: '月圓人團圓・桂香寄相思',
    idioms: ['花好月圓', '中秋快樂', '團圓美滿', '平安順遂'],
    body: '清風送爽，桂花飄香，又到一年最溫柔的中秋夜。無論我們此刻身在何方，抬頭仰望的都是同一輪明亮皎潔的圓月。願月光帶去我最誠摯的問候，祝福您闔家歡聚、人月兩團圓、萬事皆圓滿！',
    signatureHint: '中秋敬祝',
    recommendedBackdropKey: 'midautumn_moon',
    recommendedLayout: 'classic_frame',
    keywords: ['中秋', '月亮', '團圓', '賞月', '月餅', '桂花', '節慶'],
  },
  {
    id: 'ART-07',
    kind: '祝賀詞',
    domain: '傳統節慶',
    occasion: '端午安康・元宵・冬至通用佳節',
    recipientHint: '親友・鄰里・長輩',
    headline: '佳節安康・歲歲平安添福壽',
    idioms: ['端午安康', '冬至福至', '元宵團圓', '吉祥平安'],
    body: '每逢傳統佳節，最想念的始終是親朋好友的笑顏。端上一份滿滿心意，祝福您佳節平安康泰、福氣滿滿、全家團圓和樂，四季皆有好光景相隨！',
    signatureHint: '闔家敬祝',
    recommendedBackdropKey: 'weather_tea',
    recommendedLayout: 'classic_frame',
    keywords: ['端午', '粽子', '元宵', '冬至', '湯圓', '重陽', '佳節'],
  },
  {
    id: 'ART-08',
    kind: '圖卡文章',
    domain: '傳統節慶',
    occasion: '母親節・父親節感恩深情文章',
    recipientHint: '媽媽・爸爸・家中長輩',
    headline: '感恩有您・歲月溫柔長相伴',
    idioms: ['健康長壽', '笑口常開', '感恩父母', '平安喜樂'],
    body: '平日總把感謝藏在心底，趁著這個特別的日子，想認真向您說一聲：謝謝您多年來無私的守護與付出，成為家裡最溫暖的避風港。願歲月放慢腳步，祝福您身體健康硬朗、無憂無慮、天天開心！',
    signatureHint: '永遠愛您的孩子',
    recommendedBackdropKey: 'birthday_floral',
    recommendedLayout: 'editorial',
    keywords: ['母親節', '父親節', '媽媽', '爸爸', '父母', '感恩', '康乃馨'],
  },
  // 生日祝壽
  {
    id: 'ART-09',
    kind: '祝賀詞',
    domain: '生日祝壽',
    occasion: '長輩祝壽・大壽賀詞',
    recipientHint: '父母・阿公阿嬤・敬愛長輩',
    headline: '福如東海・壽比南山松柏青',
    idioms: ['福如東海', '壽比南山', '松柏長青', '鶴算龜齡', '福壽雙全'],
    body: '欣逢壽誕佳辰，滿堂喜氣洋洋！敬祝您身體健朗如松柏常青、天天笑口常開、福壽綿長、子孫滿堂繞膝，歲歲平安喜樂、萬事順心如意！',
    signatureHint: '晚輩 叩賀',
    recommendedBackdropKey: 'autumn_maple',
    recommendedLayout: 'classic_frame',
    keywords: ['祝壽', '大壽', '生日', '長輩', '福如東海', '壽比南山', '長青'],
  },
  {
    id: 'ART-10',
    kind: '圖卡文章',
    domain: '生日祝壽',
    occasion: '好友・閨蜜・家人溫馨生日祝福',
    recipientHint: '好友・同學・伴侶・姊妹',
    headline: '生日快樂・願你永遠自在閃耀',
    idioms: ['生日快樂', '芳華常在', '心想事成', '歲歲安康'],
    body: '親愛的朋友，生日快樂！謝謝你在人生這段旅程裡一直溫暖同行。新的一歲，不求樣樣匆忙，只願你吃得香、睡得好、遇見的都是溫柔的人，心裡所想的美好都能如期實現！',
    signatureHint: '最懂你的好友',
    recommendedBackdropKey: 'birthday_floral',
    recommendedLayout: 'polaroid',
    keywords: ['生日', '快樂', '朋友', '閨蜜', '花束', '祝福'],
  },
  // 婚嫁喬遷開幕
  {
    id: 'ART-11',
    kind: '祝賀詞',
    domain: '婚嫁喬遷開幕',
    occasion: '結婚新婚誌喜・紅包賀詞大全',
    recipientHint: '新人・朋友婚禮・結婚週年',
    headline: '永結同心・百年好合琴瑟和鳴',
    idioms: ['百年好合', '永結同心', '佳偶天成', '琴瑟和鳴', '永浴愛河'],
    body: '欣聞兩位喜結連理，郎才女貌、天作之合！祝福新人婚後相知相惜、互敬互愛，把平凡的日子過成最甜美的詩篇，白首偕老、幸福美滿一生！',
    signatureHint: '親友 敬賀',
    recommendedBackdropKey: 'wedding_bouquet',
    recommendedLayout: 'classic_frame',
    keywords: ['結婚', '新婚', '婚禮', '紅包', '百年好合', '週年', '喜宴'],
  },
  {
    id: 'ART-12',
    kind: '祝賀詞',
    domain: '婚嫁喬遷開幕',
    occasion: '新居落成・喬遷入厝賀詞',
    recipientHint: '搬新家親友・同事・客戶',
    headline: '喬遷之喜・陽光滿屋福氣來',
    idioms: ['喬遷之喜', '瑞靄華堂', '安居樂業', '福滿新居', '德門集慶'],
    body: '恭賀喜遷新居、入厝大吉！願這座嶄新溫馨的家園盛滿溫暖陽光與歡聲笑語，全家平安健康、貴人常臨、吉星高照，越住越旺、越過越幸福！',
    signatureHint: '誠摯敬賀',
    recommendedBackdropKey: 'bamboo_forest',
    recommendedLayout: 'editorial',
    keywords: ['喬遷', '搬家', '入厝', '新居', '買房', '落成'],
  },
  {
    id: 'ART-13',
    kind: '祝賀詞',
    domain: '婚嫁喬遷開幕',
    occasion: '開幕開張・新店創業祝賀詞',
    recipientHint: '創業好友・老闆・合作夥伴',
    headline: '駿業宏開・客似雲來財源廣進',
    idioms: ['鴻圖大展', '駿業宏開', '客似雲來', '門庭若市', '生意興隆'],
    body: '恭賀貴店隆重開幕、開張大吉！您的用心品質與熱情服務一定會贏得口碑相傳，祝福貴客盈門、日進斗金、業績長紅、事業如旭日東昇般蒸蒸日上！',
    signatureHint: '敬賀開幕大吉',
    recommendedBackdropKey: 'coffee_morning',
    recommendedLayout: 'cinema_bar',
    keywords: ['開幕', '開張', '開店', '創業', '生意', '花籃', '商業'],
  },
  // 升遷退休畢業
  {
    id: 'ART-14',
    kind: '祝賀詞',
    domain: '升遷退休畢業',
    occasion: '升遷榮調・金榜題名祝賀',
    recipientHint: '主管・同事・親友子弟',
    headline: '實至名歸・步步高升鵬程萬里',
    idioms: ['步步高升', '實至名歸', '大展鴻圖', '金榜題名', '前程似錦'],
    body: '喜聞高升佳音，由衷為您喝采！多年來的努力與專業實力終於綻放耀眼光芒。謹祝您在新舞台上大展長才、貴人相扶、順心如意，再創人生嶄新高峰！',
    signatureHint: '敬賀榮升',
    recommendedBackdropKey: 'sunrise_sea',
    recommendedLayout: 'editorial',
    keywords: ['升遷', '高升', '榮升', '考試', '金榜', '畢業', '錄取', '勵志'],
  },
  {
    id: 'ART-15',
    kind: '圖卡文章',
    domain: '升遷退休畢業',
    occasion: '榮退祝賀・展開精采第二人生',
    recipientHint: '退休前輩・師長・長官',
    headline: '榮退誌喜・卸下辛勞樂享自在',
    idioms: ['功成身退', '樂享天倫', '悠然自得', '健康長樂'],
    body: '感謝您數十年來以熱忱與智慧照亮無數後輩，如今功德圓滿榮退，正是擁抱自由與風景的嶄新起點。祝福您往後無拘無束、遊山玩水、品茶賞花，把每一天都過得健康又精采！',
    signatureHint: '全體晚輩 敬祝',
    recommendedBackdropKey: 'autumn_maple',
    recommendedLayout: 'cinema_bar',
    keywords: ['退休', '榮退', '老師', '前輩', '長官', '感謝', '第二人生'],
  },
  // 健康康復感恩
  {
    id: 'ART-16',
    kind: '圖卡文章',
    domain: '健康康復感恩',
    occasion: '探病慰問・早日康復祈福文',
    recipientHint: '休養中親友・長輩・同事',
    headline: '安心靜養・早日康復恢復元氣',
    idioms: ['早日康復', '平安康泰', '吉人天相', '元氣滿滿'],
    body: '身體偶爾需要停下來喘口氣，請先放下所有工作與牽掛，安心配合調養、多喝溫水、好好睡覺。我們都在遠方為您誠心祈福，祝您一天比一天更有精神，早日重展燦爛笑容！',
    signatureHint: '關心您的好友',
    recommendedBackdropKey: 'cherry_blossom',
    recommendedLayout: 'editorial',
    keywords: ['康復', '探病', '生病', '住院', '休養', '祈福', '加油', '健康'],
  },
  {
    id: 'ART-17',
    kind: '圖卡文章',
    domain: '健康康復感恩',
    occasion: '感謝貴人・人生暖心小品文章',
    recipientHint: '貴人・恩師・長期幫助的朋友',
    headline: '感恩相遇・生命因您而更溫暖',
    idioms: ['銘感五內', '感恩有您', '福澤綿長', '順心平安'],
    body: '人生最難得的幸運，是在需要方向時遇見願意伸手相助的貴人。謝謝您一直以來的包容、指點與大力幫忙，這份溫暖點滴在心頭。誠摯祝福您與家人平安康健、善緣廣結、幸福長伴！',
    signatureHint: '由衷致謝',
    recommendedBackdropKey: 'sunrise_sea',
    recommendedLayout: 'classic_frame',
    keywords: ['感謝', '貴人', '老師', '謝謝', '感恩', '小品', '人生智慧'],
  },
];

const HOT_SEARCH_TAGS = [
  '早安平安',
  '櫻花',
  '天冷加衣',
  '生日祝壽',
  '農曆春節',
  '中秋團圓',
  '結婚新婚',
  '喬遷入厝',
  '開幕開張',
  '升遷榮退',
  '康復祈福',
  '感謝貴人',
  '咖啡週末',
  '海邊日出',
];

const DOMAIN_FILTERS: BlessingDomainFilter[] = [
  '全部',
  '平時早安晚安',
  '傳統節慶',
  '生日祝壽',
  '婚嫁喬遷開幕',
  '升遷退休畢業',
  '健康康復感恩',
];

export const FreeMediaAndBlessingSearchPanel: React.FC<FreeMediaAndBlessingSearchPanelProps> = ({
  onApplyPhotoToStudio,
  onApplyArticleToStudio,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [domainFilter, setDomainFilter] = useState<BlessingDomainFilter>('全部');

  // External Wikimedia free photos state
  const [externalPhotos, setExternalPhotos] = useState<ExternalPhotoResult[]>([]);
  const [externalSearching, setExternalSearching] = useState<boolean>(false);
  const [externalNote, setExternalNote] = useState<string>('');

  // Custom composed blessing articles state
  const [recipientInput, setRecipientInput] = useState<string>('');
  const [composedResults, setComposedResults] = useState<ComposedBlessingItem[]>([]);
  const [composing, setComposing] = useState<boolean>(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchedLocalPhotos = useMemo(() => {
    if (!normalizedQuery) return CURATED_FREE_PHOTOS;
    return CURATED_FREE_PHOTOS.filter((item) => {
      const hay = `${item.title} ${item.mood} ${item.tags.join(' ')}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  const matchedArticles = useMemo(() => {
    return CURATED_ARTICLES_AND_BLESSINGS.filter((item) => {
      if (scope === 'articles' && item.kind !== '圖卡文章') return false;
      if (scope === 'blessings' && item.kind !== '祝賀詞') return false;
      if (domainFilter !== '全部' && item.domain !== domainFilter) return false;
      if (!normalizedQuery) return true;
      const hay = `${item.occasion} ${item.headline} ${item.body} ${item.idioms.join(
        ' '
      )} ${item.keywords.join(' ')} ${item.recipientHint} ${item.domain}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [normalizedQuery, scope, domainFilter]);

  const handleSearchOnlineFreePhotos = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim() || '櫻花 日出 咖啡';
    setExternalSearching(true);
    setExternalNote('');
    try {
      const resp = await fetch(
        `/api/greeting-cards/search-free-photos?q=${encodeURIComponent(q)}&limit=9`,
        { cache: 'no-store' }
      );
      const data = (await resp.json()) as {
        ok?: boolean;
        items?: ExternalPhotoResult[];
        note?: string;
      };
      setExternalPhotos(Array.isArray(data.items) ? data.items : []);
      setExternalNote(
        data.note || '已完成網路免費公眾圖庫檢索，點擊任意照片即可直接套入圖卡製作台。'
      );
    } catch {
      setExternalPhotos([]);
      setExternalNote('網路圖庫暫時無法連線，您仍可直接使用下方全部精選高清免版權攝影庫。');
    } finally {
      setExternalSearching(false);
    }
  };

  const handleComposeCustomArticles = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim() || '平時平安關懷問候';
    setComposing(true);
    try {
      const resp = await fetch('/api/greeting-cards/compose-blessings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          recipient: recipientInput.trim() || '親愛的親友',
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        results?: ComposedBlessingItem[];
      };
      if (data?.ok && Array.isArray(data.results)) {
        setComposedResults(data.results);
        onNotify(`已針對「${q}」即時編寫 3 種長度的專屬祝賀詞與關懷文章！`);
      }
    } catch {
      onNotify('編寫客製祝賀詞時發生暫時錯誤，請稍後再試。');
    } finally {
      setComposing(false);
    }
  };

  const handleUnifiedSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (scope === 'all' || scope === 'photos') {
      handleSearchOnlineFreePhotos(q);
    }
    if (scope === 'all' || scope === 'articles' || scope === 'blessings') {
      handleComposeCustomArticles(q);
    }
  };

  const handleCopyText = async (title: string, body: string, idioms?: string[]) => {
    const idiomLine = idioms && idioms.length > 0 ? `\n推薦吉語：${idioms.join(' · ')}` : '';
    const text = `【${title}】\n${body}${idiomLine}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('已複製文章與祝賀詞全文，可直接貼上到 LINE 或社群分享！');
    } catch {
      onNotify('請手動選取並複製文字內容。');
    }
  };

  const handleLineSendText = (title: string, body: string) => {
    const text = `【${title}】\n${body}`;
    const link = document.createElement('a');
    link.href = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify('已開啟 LINE 傳送這篇祝賀詞給親朋好友。');
  };

  const handleDownloadDirectPhoto = (url: string, title: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_')}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify(`正在下載免費原圖「${title}」。`);
  };

  return (
    <div className="space-y-8">
      {/* Unified Search Header */}
      <section className="bg-[#14161B] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#FAF7F0]">
              免費照片・圖片・圖卡文章與祝賀詞全方位搜尋館
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              一次檢索免版權高清攝影、Wikimedia 全球免費公眾圖庫、暖心關懷圖卡文章與各場合祝賀詞，點擊即可一鍵套入圖卡製作台
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#1B1D24] border border-white/10 rounded-lg overflow-x-auto shrink-0">
            {(
              [
                { id: 'all', label: '全部綜合搜尋' },
                { id: 'photos', label: '免費照片圖片' },
                { id: 'articles', label: '圖卡暖心文章' },
                { id: 'blessings', label: '萬用祝賀詞' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scope === s.id
                    ? 'bg-[#FAF7F0] text-[#111215] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input Row */}
        <form
          onSubmit={handleUnifiedSearchSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3"
        >
          <div className="lg:col-span-6 relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="輸入關鍵字：櫻花、日出、早安、生日祝壽、結婚、喬遷、開幕、中秋、康復、感謝..."
              className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
            />
          </div>

          <div className="lg:col-span-3">
            <input
              type="text"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              placeholder="選填稱呼：王大哥、親愛的媽媽..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={externalSearching || composing}
              className="flex-1 min-h-[44px] px-4 py-2 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-sm font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {externalSearching || composing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>搜尋全庫與編寫</span>
            </button>
          </div>
        </form>

        {/* Quick Topic Shortcuts */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-zinc-500 shrink-0">熱門搜尋：</span>
          {HOT_SEARCH_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setSearchQuery(tag);
                if (scope === 'photos') {
                  handleSearchOnlineFreePhotos(tag);
                }
              }}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                searchQuery === tag
                  ? 'bg-[#E5B85B] text-[#111215] border-[#E5B85B] font-semibold'
                  : 'bg-[#1B1D24] hover:bg-[#252833] text-zinc-300 border-white/10'
              }`}
            >
              {tag}
            </button>
          ))}
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setComposedResults([]);
                setExternalPhotos([]);
                setExternalNote('');
              }}
              className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 ml-1 cursor-pointer"
            >
              清除關鍵字
            </button>
          )}
        </div>
      </section>

      {/* SECTION A: FREE PHOTOS & IMAGES SEARCH */}
      {(scope === 'all' || scope === 'photos') && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#FAF7F0] flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#E5B85B]" />
                <span>免費照片與圖片圖庫（免版權・可直接套入圖卡）</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                站內精選高清免版權攝影 {matchedLocalPhotos.length} 張
                {externalPhotos.length > 0 ? ` · 網路公眾圖庫即時找到 ${externalPhotos.length} 張` : ''}
              </p>
            </div>

            <button
              type="button"
              disabled={externalSearching}
              onClick={() => handleSearchOnlineFreePhotos()}
              className="px-4 py-2 bg-[#1C2029] hover:bg-[#262B37] border border-[#E5B85B]/45 text-[#F4D084] text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {externalSearching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>搜尋網路 Wikimedia 免費公眾照片</span>
            </button>
          </div>

          {externalNote && (
            <div className="text-xs text-zinc-300 bg-[#14161B] border border-white/10 rounded-xl px-4 py-2.5">
              {externalNote}
            </div>
          )}

          {/* Online Wikimedia Free Photos Grid */}
          {externalPhotos.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#E5B85B]">
                網路免費公眾圖庫搜尋結果（點擊即可套用到圖卡製作台）
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {externalPhotos.map((photo) => (
                  <article
                    key={photo.id}
                    className="bg-[#14161B] border border-[#E5B85B]/30 rounded-2xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#1B1D24] overflow-hidden">
                      <img
                        src={photo.proxyThumbUrl}
                        alt={photo.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-[#FAF7F0] truncate">
                          {photo.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {photo.license} · {photo.author} · {photo.width}×{photo.height}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onApplyPhotoToStudio({
                              imageUrl: photo.proxyFullUrl,
                              title: photo.title,
                            })
                          }
                          className="flex-1 py-2 px-3 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          套用到圖卡背景
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadDirectPhoto(photo.proxyFullUrl, photo.title)}
                          className="p-2 bg-[#1E222B] hover:bg-[#2A2F3B] text-zinc-200 rounded-lg transition-colors cursor-pointer"
                          aria-label={`下載 ${photo.title}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Local Curated High-Res Free Photos Grid */}
          {matchedLocalPhotos.length === 0 ? (
            <div className="p-6 bg-[#14161B] border border-white/10 rounded-2xl text-center space-y-2">
              <p className="text-sm text-zinc-300">
                站內精選庫中尚未有完全符合「{searchQuery}」的關鍵字照片。
              </p>
              <button
                type="button"
                onClick={() => handleSearchOnlineFreePhotos()}
                className="px-4 py-2 bg-[#E5B85B] text-[#111215] text-xs font-semibold rounded-lg cursor-pointer"
              >
                改用網路免費公眾圖庫搜尋「{searchQuery}」
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {matchedLocalPhotos.map((photo) => (
                <article
                  key={photo.id}
                  className="bg-[#14161B] border border-white/10 hover:border-white/25 rounded-2xl overflow-hidden flex flex-col transition-colors"
                >
                  <div
                    className="aspect-[4/3] w-full overflow-hidden"
                    style={{ background: photo.fallbackGradient }}
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[#FAF7F0] truncate">
                        {photo.title}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {photo.mood} · {photo.license}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onApplyPhotoToStudio({
                            imageUrl: photo.imageUrl,
                            title: photo.title,
                            backdropKey: photo.backdropKey,
                          })
                        }
                        className="flex-1 py-2 px-3 bg-[#1E222B] hover:bg-[#E5B85B] text-[#FAF7F0] hover:text-[#111215] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        套用到圖卡
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadDirectPhoto(photo.imageUrl, photo.title)}
                        className="p-2 bg-[#1B1D24] hover:bg-[#272B36] text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                        aria-label={`下載 ${photo.title}`}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION B: CUSTOM COMPOSED BLESSING ARTICLES (IF GENERATED) */}
      {composedResults.length > 0 && (scope === 'all' || scope === 'articles' || scope === 'blessings') && (
        <section className="space-y-4 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#FAF7F0] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#E5B85B]" />
              <span>為「{searchQuery || '平時問候'}」即時客製編寫的祝賀詞與圖卡文章</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {composedResults.map((item) => (
              <article
                key={item.id}
                className="bg-[#191713] border border-[#E5B85B]/45 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="text-xs text-[#E5B85B] font-semibold">
                    {item.formatLabel} · {item.category}
                  </div>
                  <h4 className="text-base font-bold text-[#FAF7F0]">{item.headline}</h4>
                  <div className="text-xs text-zinc-400">
                    推薦吉語：{item.idioms.join(' · ')}
                  </div>
                  <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-line">
                    {item.body}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      onApplyArticleToStudio({
                        occasion: item.occasion,
                        headline: item.headline,
                        message: item.body.replace(/\n+/g, ' '),
                        signatureHint: item.signatureHint,
                        backdropKey: item.recommendedBackdropKey,
                      })
                    }
                    className="flex-1 py-2 px-3 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    一鍵套入圖卡
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyText(item.headline, item.body, item.idioms)}
                    className="py-2 px-3 bg-[#22252E] hover:bg-[#2D313D] text-zinc-100 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>複製</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLineSendText(item.headline, item.body)}
                    className="py-2 px-3 bg-[#123624] hover:bg-[#194A32] text-emerald-100 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>LINE</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* SECTION C: CURATED GREETING ARTICLES & BLESSING QUOTES DIRECTORY */}
      {(scope === 'all' || scope === 'articles' || scope === 'blessings') && (
        <section className="space-y-5 pt-4 border-t border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#FAF7F0] flex items-center gap-2">
                <BookOpenText className="w-5 h-5 text-[#E5B85B]" />
                <span>免費圖卡文章與各場合萬用祝賀詞大全</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                共檢索到 {matchedArticles.length} 篇精選文章與祝賀詞（可按對象、場合即時套用到照片圖卡）
              </p>
            </div>

            <button
              type="button"
              disabled={composing}
              onClick={() => handleComposeCustomArticles()}
              className="px-4 py-2 bg-[#1C2029] hover:bg-[#262B37] border border-[#E5B85B]/45 text-[#F4D084] text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {composing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>依目前關鍵字即時編寫專屬祝賀詞與文章</span>
            </button>
          </div>

          {/* Domain Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#14161B] border border-white/10 rounded-lg overflow-x-auto">
            {DOMAIN_FILTERS.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setDomainFilter(dom)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  domainFilter === dom
                    ? 'bg-[#E5B85B] text-[#111215] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>

          {matchedArticles.length === 0 ? (
            <div className="p-8 bg-[#14161B] border border-white/10 rounded-2xl text-center space-y-3">
              <p className="text-sm text-zinc-300">
                精選庫中尚未有完全符合「{searchQuery}」的現成條目。
              </p>
              <button
                type="button"
                onClick={() => handleComposeCustomArticles()}
                className="px-4 py-2 bg-[#E5B85B] text-[#111215] text-xs font-semibold rounded-lg cursor-pointer"
              >
                立即為「{searchQuery}」編寫 3 款專屬文章與祝賀詞
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {matchedArticles.map((art) => (
                <article
                  key={art.id}
                  className="bg-[#14161B] border border-white/10 hover:border-white/25 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="text-[#E5B85B] font-semibold">{art.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span>{art.domain}</span>
                      <span aria-hidden="true">·</span>
                      <span>對象：{art.recipientHint}</span>
                    </div>
                    <h4 className="text-base font-bold text-[#FAF7F0]">{art.headline}</h4>
                    <div className="text-xs text-zinc-400">
                      精選祝賀吉語：{art.idioms.join(' · ')}
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">{art.body}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() =>
                        onApplyArticleToStudio({
                          occasion: art.occasion,
                          headline: art.headline,
                          message: art.body,
                          signatureHint: art.signatureHint,
                          backdropKey: art.recommendedBackdropKey,
                          layoutStyle: art.recommendedLayout,
                        })
                      }
                      className="flex-1 py-2 px-3 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      一鍵套入圖卡製作
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyText(art.headline, art.body, art.idioms)}
                      className="py-2 px-3 bg-[#1E222B] hover:bg-[#292F3B] text-zinc-100 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>複製全文</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLineSendText(art.headline, art.body)}
                      className="py-2 px-3 bg-[#123624] hover:bg-[#194A32] text-emerald-100 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>LINE 傳送</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
