/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import morningSunlightImg from '../../assets/images/greeting_morning_sunlight_1797668134372.jpg';
import springFestivalImg from '../../assets/images/greeting_spring_festival_1797668134438.jpg';
import midAutumnMoonImg from '../../assets/images/greeting_midautumn_moon_1797668135782.jpg';
import birthdayFloralImg from '../../assets/images/greeting_birthday_floral_1797668135898.jpg';
import weatherTeaImg from '../../assets/images/greeting_weather_tea_1797668137837.jpg';
import eveningBlessingImg from '../../assets/images/greeting_evening_blessing_1797668138824.jpg';
import cherryBlossomImg from '../../assets/images/free_photo_cherry_blossom_1797681787191.jpg';
import sunriseSeaImg from '../../assets/images/free_photo_sunrise_sea_1797681787582.jpg';
import bambooForestImg from '../../assets/images/free_photo_bamboo_forest_1797681789295.jpg';
import weddingBouquetImg from '../../assets/images/free_photo_wedding_bouquet_1797681789032.jpg';
import autumnMapleImg from '../../assets/images/free_photo_autumn_maple_1797681790066.jpg';
import coffeeMorningImg from '../../assets/images/free_photo_coffee_morning_1797681791169.jpg';

export type GreetingCategory = '平時日常' | '傳統節慶' | '親友溫馨' | '關懷打氣';
export type GreetingCardLayoutStyle = 'editorial' | 'classic_frame' | 'cinema_bar' | 'polaroid';
export type GreetingCardAspectRatio = '4:3' | '1:1' | '3:4';
export type GreetingCardFontStyle = 'serif' | 'calligraphy' | 'sans';

export interface GreetingBackdropItem {
  key: string;
  label: string;
  mood: string;
  imageUrl: string;
  fallbackGradient: string;
  recommendedTextColor: string;
  recommendedScrim: number;
}

export interface GreetingTemplatePreset {
  id: string;
  category: GreetingCategory;
  occasion: string;
  backdropKey: string;
  layoutStyle: GreetingCardLayoutStyle;
  fontStyle: GreetingCardFontStyle;
  headline: string;
  message: string;
  signatureHint: string;
  textColor: string;
  scrimStrength: number;
}

export interface UpcomingFestivalReminder {
  id: string;
  title: string;
  timingLabel: string;
  suggestion: string;
  presetId: string;
}

export const GREETING_BACKDROPS: GreetingBackdropItem[] = [
  {
    key: 'morning_sunlight',
    label: '晨光荷韻茶席',
    mood: '早安問候・平安順心',
    imageUrl: morningSunlightImg,
    fallbackGradient: 'linear-gradient(135deg, #4b3828 0%, #8a6443 55%, #2f3b31 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 48,
  },
  {
    key: 'spring_festival',
    label: '紅燈映梅賀歲',
    mood: '農曆春節・元宵喜慶',
    imageUrl: springFestivalImg,
    fallbackGradient: 'linear-gradient(135deg, #4f1218 0%, #8c2329 55%, #261419 100%)',
    recommendedTextColor: '#FEF3C7',
    recommendedScrim: 54,
  },
  {
    key: 'midautumn_moon',
    label: '秋月桂香湖影',
    mood: '中秋團圓・重陽敬老',
    imageUrl: midAutumnMoonImg,
    fallbackGradient: 'linear-gradient(135deg, #172434 0%, #2b3f54 55%, #3b2d1b 100%)',
    recommendedTextColor: '#FFFBEB',
    recommendedScrim: 46,
  },
  {
    key: 'birthday_floral',
    label: '晨曦牡丹花束',
    mood: '生日快樂・母親節感恩',
    imageUrl: birthdayFloralImg,
    fallbackGradient: 'linear-gradient(135deg, #594442 0%, #8f6e6b 55%, #3d473d 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 52,
  },
  {
    key: 'weather_tea',
    label: '山嵐烏龍暖茶',
    mood: '天冷加衣・週末健康關懷',
    imageUrl: weatherTeaImg,
    fallbackGradient: 'linear-gradient(135deg, #3c2e21 0%, #6b4e34 55%, #2a3b2e 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 50,
  },
  {
    key: 'evening_blessing',
    label: '星海暮色微光',
    mood: '晚安好夢・冬至跨年',
    imageUrl: eveningBlessingImg,
    fallbackGradient: 'linear-gradient(135deg, #101c30 0%, #243652 55%, #4a3728 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 40,
  },
  {
    key: 'cherry_blossom',
    label: '春山櫻花步道',
    mood: '春暖花開・賞櫻早安',
    imageUrl: cherryBlossomImg,
    fallbackGradient: 'linear-gradient(135deg, #5c3a47 0%, #9b6b7a 55%, #2f4338 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 46,
  },
  {
    key: 'sunrise_sea',
    label: '海崖金色日出',
    mood: '正向勵志・升遷啟程',
    imageUrl: sunriseSeaImg,
    fallbackGradient: 'linear-gradient(135deg, #1a3347 0%, #7d5336 55%, #222e3d 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 46,
  },
  {
    key: 'bamboo_forest',
    label: '晨光翠綠竹林',
    mood: '步步高升・喬遷健康',
    imageUrl: bambooForestImg,
    fallbackGradient: 'linear-gradient(135deg, #1b3626 0%, #3d6346 55%, #1c2920 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 50,
  },
  {
    key: 'wedding_bouquet',
    label: '香檳玫瑰婚禮花束',
    mood: '新婚誌喜・結婚週年',
    imageUrl: weddingBouquetImg,
    fallbackGradient: 'linear-gradient(135deg, #594b3d 0%, #8c7864 55%, #383028 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 52,
  },
  {
    key: 'autumn_maple',
    label: '秋楓映湖倒影',
    mood: '重陽敬老・榮退感恩',
    imageUrl: autumnMapleImg,
    fallbackGradient: 'linear-gradient(135deg, #4f2218 0%, #8a4326 55%, #252b30 100%)',
    recommendedTextColor: '#FEF3C7',
    recommendedScrim: 48,
  },
  {
    key: 'coffee_morning',
    label: '窗邊晨曦手沖咖啡',
    mood: '早安咖啡・開幕週末',
    imageUrl: coffeeMorningImg,
    fallbackGradient: 'linear-gradient(135deg, #3b2a1e 0%, #73543b 55%, #26221e 100%)',
    recommendedTextColor: '#FFFDF7',
    recommendedScrim: 50,
  },
];

export const GREETING_TEMPLATE_PRESETS: GreetingTemplatePreset[] = [
  // 平時日常
  {
    id: 'daily_morning',
    category: '平時日常',
    occasion: '早安平安',
    backdropKey: 'morning_sunlight',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '早安平安・順心如意',
    message: '晨光微暖，沏一壺好茶。願您今天心情舒朗、諸事順遂，健康與微笑常伴左右。',
    signatureHint: '摯友 敬祝',
    textColor: '#FFFDF7',
    scrimStrength: 48,
  },
  {
    id: 'daily_weather_cold',
    category: '平時日常',
    occasion: '天冷加衣',
    backdropKey: 'weather_tea',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '氣溫轉涼・記得添衣',
    message: '早晚溫差變大，出門別忘了多帶件外套、多喝溫開水。照顧好身體，就是給家人最好的安心。',
    signatureHint: '永遠牽掛您的親友',
    textColor: '#FFFDF7',
    scrimStrength: 52,
  },
  {
    id: 'daily_weekend',
    category: '平時日常',
    occasion: '週末愉快',
    backdropKey: 'morning_sunlight',
    layoutStyle: 'polaroid',
    fontStyle: 'sans',
    headline: '週末愉快・慢享生活',
    message: '忙碌了一整週，今天請放慢腳步，好好休息、吃頓好料，陪摯愛聊聊天，充飽電再出發！',
    signatureHint: '老朋友 問候',
    textColor: '#1E293B',
    scrimStrength: 20,
  },
  {
    id: 'daily_goodnight',
    category: '平時日常',
    occasion: '晚安好夢',
    backdropKey: 'evening_blessing',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '晚安舒心・一夜好眠',
    message: '卸下今日的辛勞，讓夜色與星光溫柔守護。願您今夜安穩好夢，明早醒來神采奕奕。',
    signatureHint: '晚安祝福',
    textColor: '#FFFDF7',
    scrimStrength: 38,
  },
  // 傳統節慶
  {
    id: 'fest_cny',
    category: '傳統節慶',
    occasion: '新春賀歲',
    backdropKey: 'spring_festival',
    layoutStyle: 'classic_frame',
    fontStyle: 'calligraphy',
    headline: '恭賀新禧・萬事勝意',
    message: '歲序更迭，華燈迎春。感謝過去一年的相伴與照拂，謹祝闔府平安健康、鴻圖大展、福滿門庭。',
    signatureHint: '敬賀新春',
    textColor: '#FEF3C7',
    scrimStrength: 55,
  },
  {
    id: 'fest_lantern',
    category: '傳統節慶',
    occasion: '元宵佳節',
    backdropKey: 'spring_festival',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '元宵團圓・花好月圓',
    message: '燈火映團圓，湯圓添福氣。祝福您與家人甜甜蜜蜜、幸福圓滿，一整年順心平安。',
    signatureHint: '闔家敬祝',
    textColor: '#FEF3C7',
    scrimStrength: 52,
  },
  {
    id: 'fest_dragonboat',
    category: '傳統節慶',
    occasion: '端午安康',
    backdropKey: 'weather_tea',
    layoutStyle: 'classic_frame',
    fontStyle: 'calligraphy',
    headline: '端午安康・粽葉飄香',
    message: '粽香傳情，艾草祈福。在仲夏佳節裡獻上最誠摯的問候，願您身心康泰、吉祥如意。',
    signatureHint: '端午敬祝',
    textColor: '#FFFDF7',
    scrimStrength: 54,
  },
  {
    id: 'fest_midautumn',
    category: '傳統節慶',
    occasion: '中秋團圓',
    backdropKey: 'midautumn_moon',
    layoutStyle: 'classic_frame',
    fontStyle: 'serif',
    headline: '月圓人團圓・中秋快樂',
    message: '明月千里寄相思，桂花飄香慶團圓。不論相隔多遠，我的祝福始終如滿月般明亮溫暖。',
    signatureHint: '中秋敬祝',
    textColor: '#FFFBEB',
    scrimStrength: 46,
  },
  {
    id: 'fest_wintersolstice',
    category: '傳統節慶',
    occasion: '冬至團圓',
    backdropKey: 'evening_blessing',
    layoutStyle: 'cinema_bar',
    fontStyle: 'serif',
    headline: '冬至福至・平安團圓',
    message: '寒冬裡的一碗熱湯圓，藏著滿滿牽掛。願您冬至安康、歲歲添福，好運與溫暖如期而至。',
    signatureHint: '暖心祝福',
    textColor: '#FFFDF7',
    scrimStrength: 42,
  },
  // 親友溫馨
  {
    id: 'warm_birthday',
    category: '親友溫馨',
    occasion: '生日快樂',
    backdropKey: 'birthday_floral',
    layoutStyle: 'polaroid',
    fontStyle: 'serif',
    headline: '生日快樂・芳華常在',
    message: '獻上一束晨曦繁花，願您歲歲安康、天天笑口常開，未來的每個日子都被溫柔與幸福包圍。',
    signatureHint: '摯友 敬賀',
    textColor: '#1E293B',
    scrimStrength: 20,
  },
  {
    id: 'warm_mothers_day',
    category: '親友溫馨',
    occasion: '母親節感恩',
    backdropKey: 'birthday_floral',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '母親節快樂・感恩有您',
    message: '謝謝您一路以來的包容、守護與無私付出。願歲月溫柔待您，健康喜樂、平安順心每一天。',
    signatureHint: '永遠愛您的孩子',
    textColor: '#FFFDF7',
    scrimStrength: 54,
  },
  {
    id: 'warm_fathers_day',
    category: '親友溫馨',
    occasion: '父親節致敬',
    backdropKey: 'weather_tea',
    layoutStyle: 'cinema_bar',
    fontStyle: 'serif',
    headline: '父親節快樂・您辛苦了',
    message: '您如高山般沉穩的肩膀，始終是家裡最安心的依靠。祝福您身體硬朗、開懷舒心、平安喜樂。',
    signatureHint: '敬愛您的家人',
    textColor: '#FFFDF7',
    scrimStrength: 46,
  },
  {
    id: 'warm_newyear',
    category: '親友溫馨',
    occasion: '聖誕跨年',
    backdropKey: 'evening_blessing',
    layoutStyle: 'classic_frame',
    fontStyle: 'serif',
    headline: '歲末感恩・新年平安',
    message: '感謝這一年裡有您的同行與鼓勵。迎接嶄新的一年，願星光引路、平安順遂、心想事成。',
    signatureHint: '跨年敬祝',
    textColor: '#FEF3C7',
    scrimStrength: 44,
  },
  // 關懷打氣
  {
    id: 'care_recovery',
    category: '關懷打氣',
    occasion: '康復平安',
    backdropKey: 'morning_sunlight',
    layoutStyle: 'editorial',
    fontStyle: 'serif',
    headline: '安心休養・早日康復',
    message: '別急著操心雜事，現在最重要的是好好休息、補充營養。我們都在這裡為您祈福，祝您早日恢復元氣！',
    signatureHint: '關心您的好友',
    textColor: '#FFFDF7',
    scrimStrength: 52,
  },
  {
    id: 'care_thanks',
    category: '關懷打氣',
    occasion: '感謝貴人',
    backdropKey: 'weather_tea',
    layoutStyle: 'classic_frame',
    fontStyle: 'serif',
    headline: '由衷感謝・銘記於心',
    message: '承蒙您的熱心協助與提攜，讓事情得以圓滿順利。特致此卡聊表謝忱，敬祝您順心平安、福澤綿長。',
    signatureHint: '誠摯致謝',
    textColor: '#FFFDF7',
    scrimStrength: 54,
  },
  {
    id: 'care_cheer',
    category: '關懷打氣',
    occasion: '加油打氣',
    backdropKey: 'evening_blessing',
    layoutStyle: 'cinema_bar',
    fontStyle: 'sans',
    headline: '一切都會更好・為您加油',
    message: '辛苦努力的每一步都在累積光芒。請相信自己的力量，不管遇到什麼挑戰，記得背後永遠有我們支持您。',
    signatureHint: '永遠挺您的朋友',
    textColor: '#FFFDF7',
    scrimStrength: 40,
  },
];

export const UPCOMING_FESTIVAL_REMINDERS: UpcomingFestivalReminder[] = [
  {
    id: 'REM-WINTER',
    title: '冬至團圓問候',
    timingLabel: '近期重點節氣',
    suggestion: '適合傳送給家人長輩與重要客戶，叮嚀添衣保暖與吃湯圓添福。',
    presetId: 'fest_wintersolstice',
  },
  {
    id: 'REM-NEWYEAR',
    title: '聖誕與跨年感恩卡',
    timingLabel: '歲末必發祝福',
    suggestion: '回顧一年情誼，向貴人、老友與合作夥伴致謝迎新年。',
    presetId: 'warm_newyear',
  },
  {
    id: 'REM-CNY',
    title: '農曆新春賀歲專卡',
    timingLabel: '年度大節預備',
    suggestion: '預先套用紅燈映梅金框賀卡，一鍵替每位長輩客製專屬稱呼。',
    presetId: 'fest_cny',
  },
  {
    id: 'REM-MORNING',
    title: '平時早安與氣溫叮嚀',
    timingLabel: '每週暖心維繫',
    suggestion: '寒流或週末早晨送上一張高質感實拍茶席圖卡，不落俗套更顯用心。',
    presetId: 'daily_weather_cold',
  },
];

export function getBackdropByKey(key: string): GreetingBackdropItem {
  return GREETING_BACKDROPS.find((b) => b.key === key) || GREETING_BACKDROPS[0];
}

export function getCanvasDimensions(ratio: GreetingCardAspectRatio): { width: number; height: number } {
  if (ratio === '1:1') return { width: 1080, height: 1080 };
  if (ratio === '3:4') return { width: 1080, height: 1440 };
  return { width: 1200, height: 900 };
}

function getFontFamilyStack(style: GreetingCardFontStyle): string {
  if (style === 'calligraphy') {
    return '"DFKai-SB", "BiauKai", "Kaiti TC", "STKaiti", "Noto Serif TC", Georgia, serif';
  }
  if (style === 'sans') {
    return '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
  }
  return '"Noto Serif TC", "Songti TC", "PMingLiU", Georgia, serif';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom: number,
  offsetYPercent: number
) {
  const iw = img.naturalWidth || img.width || 1200;
  const ih = img.naturalHeight || img.height || 900;
  const scale = Math.max(dw / iw, dh / ih) * Math.max(1, zoom);
  const sw = iw * scale;
  const sh = ih * scale;
  const cx = dx + (dw - sw) / 2;
  const cy = dy + (dh - sh) / 2 + ((offsetYPercent / 100) * dh * 0.25);

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(img, cx, cy, sw, sh);
  ctx.restore();
}

export interface GreetingCardRenderConfig {
  aspectRatio: GreetingCardAspectRatio;
  layoutStyle: GreetingCardLayoutStyle;
  fontStyle: GreetingCardFontStyle;
  salutation: string;
  headline: string;
  message: string;
  signature: string;
  occasion: string;
  showDateStamp: boolean;
  textColor: string;
  scrimStrength: number;
  photoZoom: number;
  photoOffsetY: number;
  fontScale: number;
}

export function formatTaiwanDateStamp(date = new Date()): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${y} 年 ${m} 月 ${d} 日 · 星期${weekdays[date.getDay()]}`;
}

export function renderGreetingCardToCanvas(
  canvas: HTMLCanvasElement,
  config: GreetingCardRenderConfig,
  imageEl: HTMLImageElement | null
): void {
  const { width, height } = getCanvasDimensions(config.aspectRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontStack = getFontFamilyStack(config.fontStyle);
  const scaleFactor = Math.max(0.82, Math.min(1.28, config.fontScale || 1));
  const dateStamp = formatTaiwanDateStamp();

  ctx.clearRect(0, 0, width, height);

  if (config.layoutStyle === 'polaroid') {
    // Warm museum paper gallery postcard
    ctx.fillStyle = '#F7F3EA';
    ctx.fillRect(0, 0, width, height);

    const padX = Math.round(width * 0.055);
    const padTop = Math.round(height * 0.055);
    const photoH = Math.round(height * (config.aspectRatio === '3:4' ? 0.57 : 0.56));
    const photoW = width - padX * 2;

    ctx.fillStyle = '#26231F';
    ctx.fillRect(padX, padTop, photoW, photoH);
    if (imageEl) {
      drawCoverImage(ctx, imageEl, padX, padTop, photoW, photoH, config.photoZoom, config.photoOffsetY);
    }

    // Subtle hairline around photograph
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, photoW, photoH);

    // Optional soft dark scrim + occasion watermark on top-left corner of photo
    const textStartY = padTop + photoH + Math.round(height * 0.055);
    const contentW = photoW;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#78716C';
    ctx.font = `600 ${Math.round(24 * scaleFactor)}px ${fontStack}`;
    const kickerParts = [config.salutation.trim(), config.occasion.trim()].filter(Boolean);
    if (kickerParts.length > 0) {
      ctx.fillText(kickerParts.join('  ·  '), padX, textStartY);
    }

    ctx.fillStyle = '#1C1917';
    ctx.font = `700 ${Math.round(52 * scaleFactor)}px ${fontStack}`;
    const headlineY = textStartY + Math.round(62 * scaleFactor);
    ctx.fillText(config.headline.trim() || '平安順心', padX, headlineY, contentW);

    ctx.fillStyle = '#3F3A36';
    ctx.font = `500 ${Math.round(30 * scaleFactor)}px ${fontStack}`;
    const lines = wrapTextLines(ctx, config.message.trim(), contentW).slice(0, 4);
    let cursorY = headlineY + Math.round(50 * scaleFactor);
    for (const line of lines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += Math.round(44 * scaleFactor);
    }

    // Bottom footer row: date stamp + signature
    const footerY = height - Math.round(height * 0.055);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, footerY - 40);
    ctx.lineTo(width - padX, footerY - 40);
    ctx.stroke();

    ctx.fillStyle = '#78716C';
    ctx.font = `500 ${Math.round(22 * scaleFactor)}px ${fontStack}`;
    ctx.textAlign = 'left';
    if (config.showDateStamp) {
      ctx.fillText(dateStamp, padX, footerY);
    }

    ctx.fillStyle = '#1C1917';
    ctx.font = `600 ${Math.round(26 * scaleFactor)}px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(config.signature.trim(), width - padX, footerY);
    return;
  }

  if (config.layoutStyle === 'cinema_bar') {
    // Upper 68% pure photography, lower 32% deep charcoal editorial caption band
    const photoH = Math.round(height * 0.65);
    ctx.fillStyle = '#141519';
    ctx.fillRect(0, 0, width, height);

    if (imageEl) {
      drawCoverImage(ctx, imageEl, 0, 0, width, photoH, config.photoZoom, config.photoOffsetY);
    }

    // Gentle transition gradient from photo to dark band
    const fadeGrad = ctx.createLinearGradient(0, photoH - 120, 0, photoH);
    fadeGrad.addColorStop(0, 'rgba(20, 21, 25, 0)');
    fadeGrad.addColorStop(1, 'rgba(20, 21, 25, 1)');
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, photoH - 120, width, 120);

    const padX = Math.round(width * 0.07);
    const maxW = width - padX * 2;
    const textColor = config.textColor === '#1E293B' ? '#FFFDF7' : config.textColor || '#FFFDF7';

    // Thin warm gold divider line
    ctx.strokeStyle = 'rgba(245, 196, 105, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, photoH + 14);
    ctx.lineTo(width - padX, photoH + 14);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(245, 196, 105, 0.92)';
    ctx.font = `600 ${Math.round(25 * scaleFactor)}px ${fontStack}`;
    const metaTop = [config.salutation.trim(), config.occasion.trim()].filter(Boolean).join('  ·  ');
    ctx.fillText(metaTop, padX, photoH + Math.round(58 * scaleFactor));

    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(54 * scaleFactor)}px ${fontStack}`;
    const headY = photoH + Math.round(126 * scaleFactor);
    ctx.fillText(config.headline.trim() || '平安順心', padX, headY, maxW);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.font = `400 ${Math.round(30 * scaleFactor)}px ${fontStack}`;
    const lines = wrapTextLines(ctx, config.message.trim(), maxW).slice(0, 3);
    let cy = headY + Math.round(52 * scaleFactor);
    for (const line of lines) {
      ctx.fillText(line, padX, cy);
      cy += Math.round(44 * scaleFactor);
    }

    const footY = height - Math.round(height * 0.045);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = `400 ${Math.round(22 * scaleFactor)}px ${fontStack}`;
    ctx.textAlign = 'left';
    if (config.showDateStamp) {
      ctx.fillText(dateStamp, padX, footY);
    }

    ctx.fillStyle = '#F5C469';
    ctx.font = `600 ${Math.round(27 * scaleFactor)}px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(config.signature.trim(), width - padX, footY);
    return;
  }

  // Full-bleed photography layouts ('editorial' & 'classic_frame')
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, width, height);

  if (imageEl) {
    drawCoverImage(ctx, imageEl, 0, 0, width, height, config.photoZoom, config.photoOffsetY);
  }

  const scrimAlpha = Math.max(0.15, Math.min(0.84, (config.scrimStrength || 48) / 100));

  if (config.layoutStyle === 'classic_frame') {
    // Rich radial + vertical scrim for centered auspicious framing
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, `rgba(12, 10, 10, ${scrimAlpha * 0.65})`);
    grad.addColorStop(0.45, `rgba(12, 10, 10, ${scrimAlpha * 0.42})`);
    grad.addColorStop(1, `rgba(12, 10, 10, ${Math.min(0.88, scrimAlpha * 1.15)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Double warm gold editorial hairline frame
    const outerM = Math.round(Math.min(width, height) * 0.045);
    const innerM = outerM + 12;
    ctx.strokeStyle = 'rgba(245, 208, 128, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(outerM, outerM, width - outerM * 2, height - outerM * 2);

    ctx.strokeStyle = 'rgba(245, 208, 128, 0.38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(innerM, innerM, width - innerM * 2, height - innerM * 2);

    const textColor = config.textColor === '#1E293B' ? '#FEF3C7' : config.textColor || '#FEF3C7';
    const centerX = width / 2;
    const maxW = width - innerM * 2 - 80;

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    // Top salutation + occasion
    ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
    ctx.font = `600 ${Math.round(28 * scaleFactor)}px ${fontStack}`;
    const topLine = [config.salutation.trim(), config.occasion.trim()].filter(Boolean).join('  ·  ');
    ctx.fillText(topLine, centerX, innerM + Math.round(78 * scaleFactor), maxW);

    // Lower-middle headline & heartfelt message
    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(66 * scaleFactor)}px ${fontStack}`;
    const headY = Math.round(height * 0.56);
    ctx.fillText(config.headline.trim() || '平安順心', centerX, headY, maxW);

    // Subtle divider bar
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(245, 208, 128, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - 64, headY + 28);
    ctx.lineTo(centerX + 64, headY + 28);
    ctx.stroke();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#FFFDF7';
    ctx.font = `500 ${Math.round(33 * scaleFactor)}px ${fontStack}`;
    const lines = wrapTextLines(ctx, config.message.trim(), maxW).slice(0, 4);
    let cy = headY + Math.round(78 * scaleFactor);
    for (const line of lines) {
      ctx.fillText(line, centerX, cy);
      cy += Math.round(49 * scaleFactor);
    }

    // Bottom signature & date
    const bottomY = height - innerM - Math.round(44 * scaleFactor);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.9)';
    ctx.font = `600 ${Math.round(28 * scaleFactor)}px ${fontStack}`;
    const footerLine = [
      config.signature.trim(),
      config.showDateStamp ? dateStamp : '',
    ]
      .filter(Boolean)
      .join('   ·   ');
    ctx.fillText(footerLine, centerX, bottomY, maxW);
    ctx.shadowBlur = 0;
    return;
  }

  // Default: 'editorial' (雜誌光影全幅)
  const scrimGrad = ctx.createLinearGradient(0, 0, 0, height);
  scrimGrad.addColorStop(0, `rgba(10, 12, 16, ${scrimAlpha * 0.45})`);
  scrimGrad.addColorStop(0.38, `rgba(10, 12, 16, ${scrimAlpha * 0.14})`);
  scrimGrad.addColorStop(0.68, `rgba(10, 12, 16, ${scrimAlpha * 0.72})`);
  scrimGrad.addColorStop(1, `rgba(10, 12, 16, ${Math.min(0.9, scrimAlpha * 1.25)})`);
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(0, 0, width, height);

  const padX = Math.round(width * 0.075);
  const maxW = width - padX * 2;
  const textColor = config.textColor === '#1E293B' ? '#FFFDF7' : config.textColor || '#FFFDF7';

  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 2;

  // Top quiet editorial line
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 253, 247, 0.9)';
  ctx.font = `600 ${Math.round(26 * scaleFactor)}px ${fontStack}`;
  const topLeft = [config.salutation.trim(), config.occasion.trim()].filter(Boolean).join('  ·  ');
  ctx.fillText(topLeft, padX, Math.round(height * 0.095), maxW);

  if (config.showDateStamp) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 253, 247, 0.8)';
    ctx.font = `400 ${Math.round(22 * scaleFactor)}px ${fontStack}`;
    ctx.fillText(dateStamp, width - padX, Math.round(height * 0.095));
  }

  // Bottom-anchored editorial typography block
  ctx.textAlign = 'left';
  ctx.font = `500 ${Math.round(33 * scaleFactor)}px ${fontStack}`;
  const messageLines = wrapTextLines(ctx, config.message.trim(), maxW).slice(0, 4);
  const lineH = Math.round(48 * scaleFactor);
  const sigY = height - Math.round(height * 0.07);
  const msgBottomY = sigY - Math.round(58 * scaleFactor);
  const msgTopY = msgBottomY - Math.max(0, messageLines.length - 1) * lineH;
  const headlineY = msgTopY - Math.round(56 * scaleFactor);

  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.round(64 * scaleFactor)}px ${fontStack}`;
  ctx.fillText(config.headline.trim() || '平安順心', padX, headlineY, maxW);

  ctx.fillStyle = 'rgba(255, 253, 247, 0.94)';
  ctx.font = `500 ${Math.round(32 * scaleFactor)}px ${fontStack}`;
  let cy = msgTopY;
  for (const line of messageLines) {
    ctx.fillText(line, padX, cy);
    cy += lineH;
  }

  // Clean hairline & signature
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 253, 247, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, sigY - 36);
  ctx.lineTo(width - padX, sigY - 36);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 10;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FDE68A';
  ctx.font = `600 ${Math.round(28 * scaleFactor)}px ${fontStack}`;
  ctx.fillText(config.signature.trim(), width - padX, sigY);
  ctx.shadowBlur = 0;
}
