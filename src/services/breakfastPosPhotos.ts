/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import danbingImg from '../assets/images/breakfast_danbing_1795852239089.jpg';
import toastImg from '../assets/images/breakfast_toast_1795852238734.jpg';
import burgerImg from '../assets/images/breakfast_burger_1795852241167.jpg';
import teppanImg from '../assets/images/breakfast_teppan_noodles_1795852242483.jpg';
import milkTeaImg from '../assets/images/breakfast_milk_tea_1795852244539.jpg';
import comboImg from '../assets/images/breakfast_combo_hashbrown_1795852243942.jpg';
import type { BreakfastMenuCategory } from './breakfastPosEngine';

export interface FreeDishPhotoOption {
  key: string;
  label: string;
  category: BreakfastMenuCategory;
  url: string;
  /** 穩定儲存鍵值（跨版本／重編譯永不失效） */
  storageToken: string;
}

/** 6 組內建免授權商業級早餐實拍圖庫（本機靜態打包，免外部網址、永不斷圖） */
export const BREAKFAST_FREE_PHOTO_GALLERY: FreeDishPhotoOption[] = [
  { key: 'danbing', label: '酥脆蛋餅', category: '蛋餅', url: danbingImg, storageToken: 'gallery:danbing' },
  { key: 'toast', label: '豬排蛋吐司', category: '吐司', url: toastImg, storageToken: 'gallery:toast' },
  { key: 'burger', label: '卡啦雞腿堡', category: '漢堡', url: burgerImg, storageToken: 'gallery:burger' },
  { key: 'teppan', label: '鐵板麵加蛋', category: '鐵板麵', url: teppanImg, storageToken: 'gallery:teppan' },
  { key: 'drink', label: '大冰奶／紅茶', category: '飲品', url: milkTeaImg, storageToken: 'gallery:drink' },
  { key: 'combo', label: '薯餅／超值套餐', category: '超值套餐', url: comboImg, storageToken: 'gallery:combo' },
];

const GALLERY_BY_KEY: Record<string, string> = {
  danbing: danbingImg,
  toast: toastImg,
  burger: burgerImg,
  teppan: teppanImg,
  drink: milkTeaImg,
  combo: comboImg,
};

const CATEGORY_DEFAULT_PHOTO: Record<string, string> = {
  蛋餅: danbingImg,
  吐司: toastImg,
  漢堡: burgerImg,
  鐵板麵: teppanImg,
  點心炸物: comboImg,
  飲品: milkTeaImg,
  超值套餐: comboImg,
};

/** 依品名關鍵字或分類取得保證有效的內建高清餐點照片 */
export function getDefaultBreakfastDishImage(dish: {
  category: BreakfastMenuCategory;
  name: string;
}): string {
  const n = dish.name || '';
  if (dish.category === '超值套餐' || n.includes('套餐') || n.includes('A 餐') || n.includes('B 餐')) {
    return n.includes('蛋餅') && !n.includes('吐司') ? danbingImg : comboImg;
  }
  if (n.includes('蛋餅')) return danbingImg;
  if (n.includes('吐司') || n.includes('厚片') || n.includes('三明治')) return toastImg;
  if (n.includes('漢堡') || n.includes('堡')) return burgerImg;
  if (n.includes('鐵板麵') || n.includes('麵')) return teppanImg;
  if (n.includes('薯餅') || n.includes('雞塊') || n.includes('炸')) return comboImg;
  if (n.includes('奶') || n.includes('紅茶') || n.includes('豆漿') || n.includes('咖啡') || n.includes('茶')) {
    return milkTeaImg;
  }
  return CATEGORY_DEFAULT_PHOTO[dish.category] || comboImg;
}

/** 依餐點自訂圖、穩定圖庫鍵或分類自動配對免費高清餐點照片（舊版失效雜湊連結自動修復） */
export function resolveBreakfastDishImage(dish: {
  category: BreakfastMenuCategory;
  name: string;
  imageUrl?: string;
}): string {
  const raw = dish.imageUrl?.trim();
  if (raw) {
    if (raw.startsWith('gallery:')) {
      const key = raw.slice('gallery:'.length);
      if (GALLERY_BY_KEY[key]) return GALLERY_BY_KEY[key];
    } else if (raw.startsWith('data:image/') || raw.startsWith('https://') || raw.startsWith('http://')) {
      return raw;
    } else if (raw.includes('breakfast_danbing')) {
      return danbingImg;
    } else if (raw.includes('breakfast_toast')) {
      return toastImg;
    } else if (raw.includes('breakfast_burger')) {
      return burgerImg;
    } else if (raw.includes('breakfast_teppan')) {
      return teppanImg;
    } else if (raw.includes('breakfast_milk_tea')) {
      return milkTeaImg;
    } else if (raw.includes('breakfast_combo')) {
      return comboImg;
    }
  }
  return getDefaultBreakfastDishImage(dish);
}
