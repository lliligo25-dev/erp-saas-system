/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ExternalFreePhotoResult {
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

export interface ComposedBlessingArticle {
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

const ZH_TO_COMMONS_QUERY_MAP: Array<[string, string]> = [
  ['櫻花', 'cherry blossom sakura spring'],
  ['荷花', 'lotus flower pond morning'],
  ['蓮花', 'lotus blossom water lily'],
  ['牡丹', 'peony flower bloom'],
  ['玫瑰', 'rose flower bouquet'],
  ['向日葵', 'sunflower field sunlight'],
  ['蘭花', 'orchid flower'],
  ['梅花', 'plum blossom winter'],
  ['桂花', 'osmanthus flower autumn'],
  ['花', 'flower garden bloom sunlight'],
  ['日出', 'sunrise ocean mountain golden'],
  ['夕陽', 'sunset golden hour landscape'],
  ['海邊', 'ocean coastline waves peaceful'],
  ['海洋', 'calm sea sunrise horizon'],
  ['山', 'misty mountain landscape Taiwan'],
  ['雲海', 'sea of clouds sunrise mountain'],
  ['竹林', 'bamboo forest sunlight'],
  ['楓葉', 'autumn maple leaves foliage'],
  ['森林', 'peaceful forest morning light'],
  ['瀑布', 'waterfall nature forest'],
  ['咖啡', 'coffee cup morning cafe'],
  ['茶', 'chinese tea teapot oolong'],
  ['燈籠', 'chinese red lantern festival'],
  ['春節', 'chinese new year red lantern'],
  ['過年', 'lunar new year lantern'],
  ['元宵', 'lantern festival night glow'],
  ['中秋', 'full moon lake night reflection'],
  ['月亮', 'full moon sky night'],
  ['端午', 'zongzi bamboo leaves dragon boat'],
  ['冬至', 'tangyuan warm soup lantern'],
  ['聖誕', 'christmas lights pine tree snow'],
  ['跨年', 'fireworks night celebration'],
  ['煙火', 'fireworks night sky'],
  ['生日', 'birthday flowers cake candle'],
  ['蛋糕', 'cake celebration coffee'],
  ['結婚', 'wedding bouquet white roses'],
  ['新婚', 'wedding flowers celebration'],
  ['母親', 'carnation bouquet flowers gift'],
  ['父親', 'mountain sunrise tea calm'],
  ['貓', 'cute cat sunlight portrait'],
  ['狗', 'happy dog park sunlight'],
  ['寵物', 'cute puppy kitten'],
  ['蝴蝶', 'butterfly flower garden'],
  ['鳥', 'bird cherry blossom branch'],
  ['早安', 'morning sunrise flower tea'],
  ['晚安', 'starry night calm lake'],
  ['平安', 'peaceful nature sunrise'],
  ['健康', 'green forest morning sunlight'],
  ['退休', 'peaceful mountain lake sunrise'],
  ['喬遷', 'sunlit living room flowers'],
  ['開幕', 'floral arrangement celebration'],
];

function buildCommonsSearchQuery(rawQuery: string): string {
  const cleaned = rawQuery.trim();
  if (!cleaned) return 'sunrise flower nature photography';

  const mappedTerms: string[] = [];
  for (const [zh, en] of ZH_TO_COMMONS_QUERY_MAP) {
    if (cleaned.includes(zh)) {
      mappedTerms.push(en);
    }
  }
  if (mappedTerms.length > 0) {
    return `${mappedTerms.slice(0, 2).join(' ')} filetype:bitmap`;
  }
  return `${cleaned} filetype:bitmap`;
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAllowedCommonsImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'upload.wikimedia.org';
  } catch {
    return false;
  }
}

export async function searchFreeCommonsPhotos(
  rawQuery: string,
  limit = 12
): Promise<{
  ok: boolean;
  query: string;
  translatedQuery: string;
  items: ExternalFreePhotoResult[];
  note: string;
}> {
  const query = rawQuery.trim() || '晨光花卉';
  const translatedQuery = buildCommonsSearchQuery(query);
  const safeLimit = Math.max(4, Math.min(18, limit));

  const endpoint = new URL('https://commons.wikimedia.org/w/api.php');
  endpoint.searchParams.set('action', 'query');
  endpoint.searchParams.set('format', 'json');
  endpoint.searchParams.set('origin', '*');
  endpoint.searchParams.set('generator', 'search');
  endpoint.searchParams.set('gsrnamespace', '6');
  endpoint.searchParams.set('gsrsearch', translatedQuery);
  endpoint.searchParams.set('gsrlimit', String(safeLimit + 6));
  endpoint.searchParams.set('prop', 'imageinfo');
  endpoint.searchParams.set('iiprop', 'url|mime|size|extmetadata');
  endpoint.searchParams.set('iiurlwidth', '1200');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);

  try {
    const resp = await fetch(endpoint.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'WarmGreetingCardStudio/1.0 (https://commons.wikimedia.org)',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (!resp.ok) {
      return {
        ok: false,
        query,
        translatedQuery,
        items: [],
        note: '線上免費圖庫暫時忙碌，已優先顯示站內精選高清免版權攝影圖庫。',
      };
    }

    const data = (await resp.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              width?: number;
              height?: number;
              extmetadata?: Record<string, { value?: string }>;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data?.query?.pages || {});
    const items: ExternalFreePhotoResult[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const mime = String(info.mime || '').toLowerCase();
      if (mime !== 'image/jpeg' && mime !== 'image/png') continue;

      const thumbUrl = info.thumburl || info.url || '';
      const fullUrl = info.thumburl || info.url || '';
      if (!isAllowedCommonsImageUrl(thumbUrl) || !isAllowedCommonsImageUrl(fullUrl)) continue;

      const w = Number(info.width) || 0;
      const h = Number(info.height) || 0;
      if (w < 480 || h < 320) continue;

      const meta = info.extmetadata || {};
      const licenseShort = stripHtmlTags(meta.LicenseShortName?.value || 'CC / 公共領域');
      const artist = stripHtmlTags(meta.Artist?.value || 'Wikimedia Commons 攝影師').slice(0, 40);
      const rawTitle = String(page.title || '')
        .replace(/^File:/i, '')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/_/g, ' ')
        .trim();

      items.push({
        id: `WM-${page.pageid}`,
        title: rawTitle.slice(0, 48) || query,
        author: artist || '自由授權攝影',
        license: licenseShort || '免版權 / CC',
        thumbUrl,
        fullUrl,
        proxyThumbUrl: `/api/greeting-cards/photo-proxy?url=${encodeURIComponent(thumbUrl)}`,
        proxyFullUrl: `/api/greeting-cards/photo-proxy?url=${encodeURIComponent(fullUrl)}`,
        width: w,
        height: h,
        sourceLabel: 'Wikimedia 免費公眾圖庫',
      });

      if (items.length >= safeLimit) break;
    }

    return {
      ok: true,
      query,
      translatedQuery,
      items,
      note:
        items.length > 0
          ? `已自 Wikimedia 免費圖庫找到 ${items.length} 張可套用至圖卡之免版權照片`
          : '線上圖庫暫無精確匹配，建議參考下方精選高清免版權攝影庫。',
    };
  } catch {
    clearTimeout(timer);
    return {
      ok: false,
      query,
      translatedQuery,
      items: [],
      note: '目前網路連線限制外部圖庫檢索，已為您保留全部精選高清免版權攝影圖庫可即時套用。',
    };
  }
}

export function composeCustomBlessingArticles(input: {
  query: string;
  recipient?: string;
  tone?: string;
}): {
  query: string;
  recipient: string;
  tone: string;
  results: ComposedBlessingArticle[];
} {
  const query = (input.query || '').trim() || '日常平安問候';
  const recipient = (input.recipient || '').trim() || '親愛的親友';
  const tone = (input.tone || '').trim() || '溫暖誠摯';

  // Detect theme for authentic idioms & backdrop match
  let category = '客製祝賀詞';
  let backdropKey = 'morning_sunlight';
  let idioms = ['平安順心', '吉祥如意', '健康長樂', '事事圓滿'];
  let headlineShort = `${query}・平安吉祥`;
  let headlineCard = `${query}・願您好運常伴`;
  let headlineEssay = `獻給${recipient}的「${query}」暖心祝福`;
  let cardMessage = `${recipient}您好！在這個特別的日子裡，為您獻上關於「${query}」最真摯的祝福，願您平安健康、心情舒朗、事事順遂圓滿。`;
  let essayBody = `${recipient}，近來一切安好嗎？\n\n想起「${query}」，心裡湧起滿滿的溫暖與感謝。人生旅途中最珍貴的風景，從來不只是遠方的目標，更是沿途彼此牽掛、互相扶持的情誼。\n\n誠摯祝福您在接下來的每一天裡，都能保有從容的步伐與舒心的微笑，身體健康硬朗、生活順遂安康，所有美好的期待都如期綻放。`;

  if (/結婚|新婚|婚禮|百年好合|週年/.test(query)) {
    category = '喜慶祝賀';
    backdropKey = 'wedding_bouquet';
    idioms = ['百年好合', '永結同心', '佳偶天成', '琴瑟和鳴', '白首偕老'];
    headlineShort = '永結同心・百年好合';
    headlineCard = '新婚誌喜・幸福一生';
    headlineEssay = `恭賀${recipient}：執子之手，幸福長相守`;
    cardMessage = `欣聞${recipient}喜結良緣，滿心歡喜！祝福兩位互相珍惜、甜甜蜜蜜、琴瑟和鳴，攜手走過歲歲年年的美好人生。`;
    essayBody = `${recipient}：\n\n能見證你們步入人生嶄新且幸福的篇章，內心無比感動。婚姻是一場溫柔的長跑，願你們在平凡日常裡懂得彼此的付出，在柴米油鹽中依然保有初見時的悸動。\n\n謹祝新婚誌喜、百年好合、永浴愛河，未來的每一個春夏秋冬，都有彼此相伴、笑聲常滿家門！`;
  } else if (/開幕|開張|開店|創業|生意|商行/.test(query)) {
    category = '商業喜慶';
    backdropKey = 'coffee_morning';
    idioms = ['鴻圖大展', '駿業宏開', '客似雲來', '財源廣進', '門庭若市'];
    headlineShort = '駿業宏開・鴻圖大展';
    headlineCard = '開張大吉・客似雲來';
    headlineEssay = `敬賀${recipient}開幕大吉：匠心起航，業績長紅`;
    cardMessage = `恭賀${recipient}隆重開幕！您的用心與專業必將贏得滿滿好評，祝賀生意興隆、客似雲來、財源滾滾、業績蒸蒸日上！`;
    essayBody = `${recipient}：\n\n一路看著您從籌備到今日正式揭幕，每一個細節都傾注了心血與堅持，令人由衷佩服。\n\n在此獻上最熱烈的掌聲與祝賀，願貴店開幕大吉、賓客盈門、口碑遠播，事業如旭日東昇般步步高升，天天收穫滿滿成就與喜悅！`;
  } else if (/喬遷|搬家|新居|入厝/.test(query)) {
    category = '喜慶祝賀';
    backdropKey = 'bamboo_forest';
    idioms = ['喬遷之喜', '瑞靄華堂', '安居樂業', '福滿新居', '德門集慶'];
    headlineShort = '喬遷之喜・福滿華堂';
    headlineCard = '新居落成・幸福啟程';
    headlineEssay = `恭賀${recipient}喬遷新居：陽光入室，喜樂長駐`;
    cardMessage = `恭喜${recipient}喜遷新居！願這座溫暖的新家盛滿陽光與笑聲，全家平安健康、安居樂業、福氣財氣一起進門！`;
    essayBody = `${recipient}：\n\n恭喜搬進夢想中的新家！換一個全新的居住空間，就像替生活翻開嶄新亮麗的一頁。\n\n祝福您與家人在新居裡每天都睡得安穩、吃得開心，窗外有風景、屋內有溫情，平安順心、吉星高照，幸福滿溢每一個角落！`;
  } else if (/升遷|榮升|高升|榮調|金榜|畢業/.test(query)) {
    category = '喜慶祝賀';
    backdropKey = 'sunrise_sea';
    idioms = ['步步高升', '前程似錦', '大展鴻圖', '實至名歸', '鵬程萬里'];
    headlineShort = '實至名歸・步步高升';
    headlineCard = '榮升誌喜・前程似錦';
    headlineEssay = `恭賀${recipient}更上層樓：實力綻放，鵬程萬里`;
    cardMessage = `聽聞${recipient}喜獲榮升，真是實至名歸！您平日的努力大家都看在眼裡，祝福未來大展長才、順心順利、再創高峰！`;
    essayBody = `${recipient}：\n\n得知這份好消息，由衷替您感到驕傲與開心！每一次的突破都不是偶然，而是您長年踏實累積、用心付出的最美成果。\n\n謹祝您在新階段裡揮灑自如、貴人相助、步步高升，在成就事業的同時也別忘了保重身體，繼續閃耀屬於您的光芒！`;
  } else if (/退休|榮退|卸任/.test(query)) {
    category = '榮退感恩';
    backdropKey = 'autumn_maple';
    idioms = ['功成身退', '樂享天倫', '松柏長青', '悠然自得', '福壽安康'];
    headlineShort = '榮退誌喜・樂享人生';
    headlineCard = '功德圓滿・自在精采';
    headlineEssay = `敬祝${recipient}榮退快樂：卸下辛勞，展開第二人生`;
    cardMessage = `感謝${recipient}多年來的辛勤奉獻與溫暖提攜！祝福您退休後天天睡到自然醒，遊山玩水、品茶含飴弄孫，健康自在每一天！`;
    essayBody = `${recipient}：\n\n數十年如一日的堅守與付出，為後輩立下了最令人敬佩的典範。如今圓滿功成身退，正是好好犒賞自己的美好時刻。\n\n祝福您從今以後沒有鬧鐘的催促，只有清晨的陽光、好茶與好風景相伴；願您身體硬朗、笑口常開，把退休後的每一天都過成最精采的旅行！`;
  } else if (/生日|祝壽|壽誕|大壽/.test(query)) {
    category = '生日祝壽';
    backdropKey = 'birthday_floral';
    idioms = ['生日快樂', '福如東海', '壽比南山', '芳華常在', '歲歲安康'];
    headlineShort = '生日快樂・歲歲安康';
    headlineCard = '福壽綿長・笑口常開';
    headlineEssay = `祝福${recipient}生日快樂：願歲月溫柔，幸福相隨`;
    cardMessage = `祝${recipient}生日快樂！願您年年有今日、歲歲有今朝，身體健康平安、心想事成，每天都被愛與歡笑溫柔包圍！`;
    essayBody = `${recipient}：\n\n今天是屬於您的特別日子！感謝生命裡有您的陪伴與溫暖，讓平凡的日子多了許多值得珍藏的回憶。\n\n獻上滿滿的祝福與繁花，願新的一歲裡，所有的好運都悄悄奔向您，健康常伴、煩憂遠離，天天都擁有最燦爛舒心的笑容！`;
  } else if (/康復|探病|生病|平安|健康|保重/.test(query)) {
    category = '關懷打氣';
    backdropKey = 'weather_tea';
    idioms = ['早日康復', '平安無事', '身心康泰', '元氣滿滿', '吉人天相'];
    headlineShort = '安心休養・早日康復';
    headlineCard = '靜心調養・平安康健';
    headlineEssay = `給${recipient}的暖心祈福：慢慢休養，我們都在`;
    cardMessage = `${recipient}請安心休養，先別掛心其他瑣事。多喝溫水、按時休息，我們都真心為您祈福，祝您早日康復、恢復滿滿元氣！`;
    essayBody = `${recipient}：\n\n得知您近來身體微恙，心裡十分掛念。身體偶爾按下暫停鍵，是在提醒我們該好好停下來疼惜自己。\n\n請放寬心配合調養，不需要急著逞強；我們隨時都在您身旁替您加油打氣。願溫暖的陽光帶走所有不適，祝您一天比一天更有精神，早日康復平安！`;
  } else if (/春節|新年|過年|元宵|端午|中秋|重陽|冬至|節/.test(query)) {
    category = '傳統節慶';
    backdropKey = /中秋/.test(query) ? 'midautumn_moon' : 'spring_festival';
    idioms = ['佳節愉快', '闔家平安', '萬事如意', '福氣滿滿', '幸福團圓'];
    headlineShort = `${query}快樂・闔家安康`;
    headlineCard = `佳節傳情・祝福滿盈`;
    headlineEssay = `${query}致意${recipient}：歲月靜好，情誼長存`;
    cardMessage = `欣逢${query}，特致暖心圖卡向${recipient}問安！祝福您與家人佳節愉快、團圓美滿、平安順遂、一整年好運連連！`;
    essayBody = `${recipient}：\n\n每逢佳節倍思親，在這個充滿儀式感與溫暖氣息的「${query}」，特別想向您道一聲問候。\n\n感謝平日裡的照顧與往來，願這份真摯的祝福化作最柔暖的光，陪伴您與摯愛的家人度過一個歡喜團圓的佳節，往後的每一天都平安健康、萬事勝意！`;
  }

  return {
    query,
    recipient,
    tone,
    results: [
      {
        id: `COMP-SHORT-${Date.now().toString(36)}`,
        formatLabel: '四字／短句祝賀詞',
        category,
        occasion: query,
        headline: headlineShort,
        idioms,
        body: `【推薦吉語】${idioms.join(' · ')}\n${recipient}：謹賀「${query}」，祝福您${idioms.slice(0, 3).join('、')}！`,
        signatureHint: '誠摯敬賀',
        recommendedBackdropKey: backdropKey,
      },
      {
        id: `COMP-CARD-${Date.now().toString(36)}`,
        formatLabel: '圖卡暖心短文',
        category,
        occasion: query,
        headline: headlineCard,
        idioms: idioms.slice(0, 3),
        body: cardMessage,
        signatureHint: '摯友 敬祝',
        recommendedBackdropKey: backdropKey,
      },
      {
        id: `COMP-ESSAY-${Date.now().toString(36)}`,
        formatLabel: '完整關懷小品文章',
        category,
        occasion: query,
        headline: headlineEssay,
        idioms: idioms.slice(0, 4),
        body: essayBody,
        signatureHint: '暖心問候',
        recommendedBackdropKey: backdropKey,
      },
    ],
  };
}
