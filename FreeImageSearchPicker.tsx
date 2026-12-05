/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BREAKFAST_FREE_PHOTO_GALLERY } from '../services/breakfastPosPhotos';

interface FreeImageResult {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  source: 'builtin' | 'unsplash' | 'wikimedia';
  keywords: string;
}

/** Curated royalty-free high-resolution food photography URLs (Unsplash License) */
const CURATED_FREE_FOOD_IMAGES: FreeImageResult[] = [
  {
    id: 'un-danbing-1',
    title: '台式酥脆煎蛋餅',
    url: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '蛋餅 煎餅 起司蛋餅 培根蛋餅 玉米蛋餅 蔥抓餅 捲餅 早餐 omelette crepe wrap',
  },
  {
    id: 'un-danbing-2',
    title: '法式歐姆蛋捲',
    url: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '蛋餅 歐姆蛋 荷包蛋 起司蛋 培根蛋 煎蛋 早餐 egg omelet',
  },
  {
    id: 'un-toast-1',
    title: '總匯烤吐司三明治',
    url: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '吐司 三明治 總匯吐司 肉蛋吐司 火腿蛋吐司 鮪魚吐司 豬排吐司 toast sandwich',
  },
  {
    id: 'un-toast-2',
    title: '厚片吐司／法式吐司',
    url: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '厚片 吐司 花生厚片 巧克力厚片 奶酥厚片 法式吐司 果醬吐司 french toast',
  },
  {
    id: 'un-toast-3',
    title: '酪梨滑蛋酸種吐司',
    url: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '吐司 早午餐 蛋吐司 蔬菜吐司 輕食 套餐 brunch toast egg',
  },
  {
    id: 'un-burger-1',
    title: '經典牛肉起司漢堡',
    url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '漢堡 牛肉堡 起司堡 豬肉堡 培根堡 滿福堡 burger cheeseburger',
  },
  {
    id: 'un-burger-2',
    title: '酥脆卡啦雞腿堡',
    url: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '漢堡 卡啦雞腿堡 雞排堡 勁辣雞腿堡 嫩雞堡 炸雞堡 chicken burger',
  },
  {
    id: 'un-burger-3',
    title: '滿福蛋堡／瑪芬堡',
    url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '漢堡 滿福堡 豬肉蛋堡 培根蛋堡 潛艇堡 burger muffin',
  },
  {
    id: 'un-noodle-1',
    title: '黑胡椒／蘑菇鐵板麵',
    url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '鐵板麵 炒麵 黑胡椒麵 蘑菇麵 義大利麵 宮保雞丁麵 麵 noodles pasta',
  },
  {
    id: 'un-noodle-2',
    title: '番茄肉醬義大利麵',
    url: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '鐵板麵 義大利麵 肉醬麵 蘑菇麵 麵 pasta spaghetti',
  },
  {
    id: 'un-fries-1',
    title: '金黃酥脆薯條／薯餅',
    url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '薯條 薯餅 炸物 點心 脆薯 點心炸物 fries hashbrown',
  },
  {
    id: 'un-nuggets-1',
    title: '香酥麥克雞塊／炸雞',
    url: 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '雞塊 麥克雞塊 雞球 熱狗 炸物 點心 點心炸物 nuggets fried chicken',
  },
  {
    id: 'un-combo-1',
    title: '豐盛早午餐大拼盤套餐',
    url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '套餐 超值套餐 早午餐 拼盤 培根 荷包蛋 蘿蔔糕 combo breakfast platter',
  },
  {
    id: 'un-pancake-1',
    title: '蜂蜜鬆餅／美式煎餅',
    url: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '鬆餅 煎餅 甜點 點心 套餐 早午餐 pancake waffle',
  },
  {
    id: 'un-croissant-1',
    title: '奶油可頌／貝果',
    url: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '可頌 貝果 麵包 吐司 丹麥 潛艇堡 croissant bagel bread',
  },
  {
    id: 'un-milktea-1',
    title: '經典冰奶茶／鮮奶茶',
    url: 'https://images.unsplash.com/photo-1558857563-b371033873b8?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1558857563-b371033873b8?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '奶茶 大冰奶 鮮奶茶 紅茶拿鐵 鴛鴦奶茶 飲品 飲料 milk tea boba',
  },
  {
    id: 'un-blacktea-1',
    title: '古早味冰紅茶／檸檬茶',
    url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '紅茶 冰紅茶 綠茶 冬瓜茶 檸檬紅茶 飲品 飲料 iced tea',
  },
  {
    id: 'un-coffee-1',
    title: '冰美式／拿鐵咖啡',
    url: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '咖啡 美式咖啡 拿鐵 冰拿鐵 卡布奇諾 飲品 飲料 coffee latte',
  },
  {
    id: 'un-soymilk-1',
    title: '香濃豆漿／鮮奶飲品',
    url: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '豆漿 鮮奶 牛奶 豆漿紅茶 飲品 飲料 soy milk',
  },
  {
    id: 'un-salad-1',
    title: '鮮蔬凱撒沙拉',
    url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
    thumbUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=360&q=75',
    source: 'unsplash',
    keywords: '沙拉 蔬菜 輕食 蔬食 套餐 salad healthy',
  },
];

const QUICK_SEARCH_TAGS = [
  '蛋餅',
  '吐司',
  '漢堡',
  '鐵板麵',
  '薯餅炸物',
  '套餐',
  '奶茶',
  '紅茶',
  '咖啡',
  '豆漿',
  '鬆餅',
  '可頌',
];

const ZH_TO_EN_FOOD_QUERY: Array<[string, string]> = [
  ['蛋餅', 'egg crepe breakfast'],
  ['蘿蔔糕', 'turnip cake dim sum'],
  ['抓餅', 'scallion pancake'],
  ['蔥油餅', 'scallion pancake'],
  ['吐司', 'toast sandwich'],
  ['三明治', 'club sandwich'],
  ['厚片', 'french toast'],
  ['漢堡', 'burger'],
  ['雞腿堡', 'chicken burger'],
  ['鐵板麵', 'fried noodles'],
  ['義大利麵', 'spaghetti pasta'],
  ['薯餅', 'hash browns'],
  ['薯條', 'french fries'],
  ['雞塊', 'chicken nuggets'],
  ['熱狗', 'hot dog sausage'],
  ['鬆餅', 'pancake waffle'],
  ['可頌', 'croissant'],
  ['貝果', 'bagel'],
  ['奶茶', 'milk tea'],
  ['紅茶', 'iced black tea'],
  ['綠茶', 'green tea'],
  ['咖啡', 'latte coffee'],
  ['拿鐵', 'iced latte'],
  ['豆漿', 'soy milk'],
  ['沙拉', 'fresh salad'],
  ['飯糰', 'rice ball onigiri'],
  ['饅頭', 'steamed bun'],
  ['包子', 'steamed bun baozi'],
  ['水餃', 'dumplings'],
  ['鍋貼', 'potstickers dumplings'],
];

function mapKeywordForWikimedia(raw: string): string {
  const q = raw.trim();
  if (!q) return 'breakfast food';
  for (const [zh, en] of ZH_TO_EN_FOOD_QUERY) {
    if (q.includes(zh)) return en;
  }
  return q;
}

export function isSafeDishImageUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return true;
  if (s.startsWith('gallery:')) return true;
  if (s.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface FreeImageSearchPickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
  defaultQuery?: string;
  onUploadFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  compact?: boolean;
}

export const FreeImageSearchPicker: React.FC<FreeImageSearchPickerProps> = ({
  value,
  onChange,
  defaultQuery = '',
  onUploadFile,
  compact = false,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState(defaultQuery);
  const [urlInput, setUrlInput] = useState(() =>
    value.startsWith('http://') || value.startsWith('https://') ? value : ''
  );
  const [urlError, setUrlError] = useState<string | null>(null);
  const [wikiResults, setWikiResults] = useState<FreeImageResult[]>([]);
  const [searchingWiki, setSearchingWiki] = useState(false);
  const [wikiError, setWikiError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (value.startsWith('http://') || value.startsWith('https://')) {
      setUrlInput(value);
    } else if (!value) {
      setUrlInput('');
    }
  }, [value]);

  const filteredCurated = useMemo(() => {
    const q = query.trim().toLowerCase();
    const builtIns: FreeImageResult[] = BREAKFAST_FREE_PHOTO_GALLERY.map((g) => ({
      id: `builtin-${g.key}`,
      title: `${g.label}（內建免斷圖）`,
      url: g.storageToken,
      thumbUrl: g.url,
      source: 'builtin',
      keywords: `${g.label} ${g.category} ${g.key}`,
    }));

    const combined = [...builtIns, ...CURATED_FREE_FOOD_IMAGES];
    if (!q) return combined;
    const tokens = q.split(/\s+/).filter(Boolean);
    const matched = combined.filter((item) => {
      const hay = `${item.title} ${item.keywords}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    return matched.length > 0 ? matched : combined;
  }, [query]);

  const handleSearchWikimedia = async (overrideQuery?: string) => {
    const activeQ = (overrideQuery ?? query).trim();
    const mapped = mapKeywordForWikimedia(activeQ);
    setSearchingWiki(true);
    setWikiError(null);
    try {
      const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        `${mapped} filetype:bitmap`
      )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json&origin=*`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error('圖庫搜尋服務暫時無回應');
      const data = await res.json();
      const pages = data?.query?.pages ? Object.values(data.query.pages as Record<string, any>) : [];
      const mappedResults: FreeImageResult[] = [];
      for (const page of pages) {
        const info = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
        const mime = String(info?.mime || '');
        const thumbUrl = String(info?.thumburl || info?.url || '');
        if (!thumbUrl.startsWith('https://')) continue;
        if (!mime.startsWith('image/jpeg') && !mime.startsWith('image/png') && !mime.startsWith('image/webp')) {
          continue;
        }
        const cleanTitle = String(page?.title || '免費食物圖片')
          .replace(/^File:/i, '')
          .replace(/\.[a-z0-9]+$/i, '')
          .slice(0, 36);
        mappedResults.push({
          id: `wiki-${page.pageid}`,
          title: cleanTitle,
          url: thumbUrl,
          thumbUrl,
          source: 'wikimedia',
          keywords: activeQ,
        });
      }
      setWikiResults(mappedResults);
      if (mappedResults.length === 0) {
        setWikiError('線上圖庫找不到相符圖片，請改用其他關鍵字或直接選用上方精選免費美食圖庫。');
      }
    } catch {
      setWikiError('目前無法連線外部免費圖庫，您仍可直接選用精選美食圖片或貼上外部圖片連結。');
    } finally {
      setSearchingWiki(false);
    }
  };

  const handleApplyDirectUrl = () => {
    const clean = urlInput.trim();
    if (!clean) {
      setUrlError(null);
      onChange('');
      return;
    }
    if (!isSafeDishImageUrl(clean) || (!clean.startsWith('https://') && !clean.startsWith('http://'))) {
      setUrlError('請輸入有效的 https:// 或 http:// 免費圖片連結');
      return;
    }
    setUrlError(null);
    onChange(clean);
  };

  const handlePickResult = (item: FreeImageResult) => {
    onChange(item.url);
    if (item.url.startsWith('http://') || item.url.startsWith('https://')) {
      setUrlInput(item.url);
      setUrlError(null);
    } else {
      setUrlInput('');
    }
  };

  const handleCopyLink = async (item: FreeImageResult) => {
    const linkToCopy = item.url.startsWith('gallery:') ? item.thumbUrl : item.url;
    try {
      await navigator.clipboard.writeText(linkToCopy);
      setCopiedId(item.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 1800);
    } catch {
      // Fallback: populate input box so user can copy easily
      if (linkToCopy.startsWith('http')) {
        setUrlInput(linkToCopy);
      }
    }
  };

  const allDisplayResults = useMemo(() => {
    const seen = new Set<string>();
    const list: FreeImageResult[] = [];
    for (const r of [...wikiResults, ...filteredCurated]) {
      if (brokenIds[r.id]) continue;
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      list.push(r);
    }
    return list;
  }, [wikiResults, filteredCurated, brokenIds]);

  return (
    <div className="space-y-2.5">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          餐點照片（內建圖庫、免費圖片連結搜尋或自傳照片）
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!searchOpen && defaultQuery.trim()) {
                setQuery(defaultQuery.trim());
              }
              setSearchOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
              searchOpen
                ? 'bg-sky-600/25 border-sky-500 text-sky-200'
                : 'bg-slate-950 hover:bg-slate-800 border-sky-700/70 text-sky-300'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{searchOpen ? '收合免費圖片搜尋' : '搜尋免費圖片連結'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 font-medium cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
            <span>上傳自拍照片</span>
            <input
              type="file"
              accept="image/*"
              onChange={onUploadFile}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Quick Built-in Gallery Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onChange('');
            setUrlInput('');
            setUrlError(null);
          }}
          className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
            !value
              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-semibold'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          自動配圖
        </button>
        {BREAKFAST_FREE_PHOTO_GALLERY.map((opt) => {
          const selected = value === opt.storageToken || value === opt.url;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                onChange(opt.storageToken);
                setUrlInput('');
                setUrlError(null);
              }}
              className={`inline-flex items-center gap-1.5 pr-2 pl-1 py-0.5 rounded-md text-[11px] border cursor-pointer transition-colors ${
                selected
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <img
                src={opt.url}
                alt={opt.label}
                referrerPolicy="no-referrer"
                className="w-6 h-5 rounded object-cover"
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Direct Free Image URL Paste Bar */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (urlError) setUrlError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyDirectUrl();
              }
            }}
            placeholder="或直接貼上免費圖片網址（https://...）"
            className="w-full bg-slate-950 border border-slate-800 focus:border-sky-500 rounded-lg pl-8 pr-7 py-1.5 text-[11px] font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
          {urlInput && (
            <button
              type="button"
              onClick={() => {
                setUrlInput('');
                if (value.startsWith('http')) onChange('');
              }}
              aria-label="清除網址"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={handleApplyDirectUrl}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-sky-600 border border-slate-700 hover:border-sky-500 text-[11px] font-semibold text-slate-200 hover:text-white whitespace-nowrap cursor-pointer transition-colors"
        >
          套用圖片連結
        </button>
      </div>
      {urlError && <div className="text-[11px] text-rose-400">{urlError}</div>}

      {/* Expandable Free Image URL Search Panel */}
      {searchOpen && (
        <div className="p-3 rounded-xl bg-slate-950 border border-sky-800/70 space-y-3">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-sky-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearchWikimedia();
                  }
                }}
                placeholder="輸入餐點關鍵字搜尋免費圖片（例：蛋餅、漢堡、奶茶、咖啡）"
                className="w-full bg-slate-900 border border-slate-700 focus:border-sky-500 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={searchingWiki}
              onClick={() => void handleSearchWikimedia()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {searchingWiki ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>{searchingWiki ? '搜尋圖庫中...' : '線上搜尋免費圖庫'}</span>
            </button>
          </div>

          {/* Quick Keyword Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              熱門關鍵字：
            </span>
            {QUICK_SEARCH_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setQuery(tag);
                  setWikiResults([]);
                  setWikiError(null);
                }}
                className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer transition-colors ${
                  query.trim() === tag
                    ? 'bg-sky-600/25 border-sky-500 text-sky-200 font-semibold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {wikiError && <div className="text-[11px] text-amber-300">{wikiError}</div>}

          {/* Search Results Grid */}
          <div
            className={`grid grid-cols-2 ${
              compact ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
            } gap-2 max-h-56 overflow-y-auto bf-scroll-y pr-1`}
          >
            {allDisplayResults.map((item) => {
              const isSelected = value === item.url;
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border overflow-hidden flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-950/30 ring-1 ring-emerald-500/60'
                      : 'border-slate-800 bg-slate-900 hover:border-slate-600'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePickResult(item)}
                    className="text-left cursor-pointer group"
                    title="點擊立即套用此免費圖片連結"
                  >
                    <div className="relative w-full aspect-[4/3] bg-slate-950 overflow-hidden">
                      <img
                        src={item.thumbUrl}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenIds((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-semibold text-slate-200">
                        {item.source === 'builtin'
                          ? '內建'
                          : item.source === 'wikimedia'
                            ? 'CC免費圖'
                            : '免授權圖'}
                      </span>
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-1.5 text-[11px] font-medium text-slate-200 truncate">
                      {item.title}
                    </div>
                  </button>

                  <div className="px-2 pb-1.5 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => handlePickResult(item)}
                      className={`flex-1 py-1 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white'
                      }`}
                    >
                      {isSelected ? '已套用' : '套用此圖'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(item)}
                      title="複製圖片連結"
                      className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-300 hover:text-white text-[10px] cursor-pointer transition-colors"
                    >
                      {isCopied ? (
                        <Check className="w-3 h-3 text-emerald-300" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{isCopied ? '已複製' : '連結'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
