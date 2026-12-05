/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import salonHaircutStyleImg from '../assets/images/salon_haircut_style_1796366601740.jpg';
import salonHairColorImg from '../assets/images/salon_hair_color_1796366602861.jpg';
import salonKoreanPermImg from '../assets/images/salon_korean_perm_1796366602040.jpg';
import salonDeepTreatmentImg from '../assets/images/salon_deep_treatment_1796366603473.jpg';
import salonScalpSpaImg from '../assets/images/salon_scalp_spa_1796366604512.jpg';
import salonRetailProductsImg from '../assets/images/salon_retail_products_1796366603703.jpg';

export type SalonPhotoCategory =
  | '洗剪造型'
  | '質感染髮'
  | '韓系燙髮'
  | '深層護髮'
  | '頭皮養護'
  | '店販髮品'
  | '超值套組';

export interface SalonFreePhotoItem {
  id: string;
  label: string;
  category: SalonPhotoCategory;
  url: string;
}

export const SALON_HERO_COVER_PHOTO = salonHaircutStyleImg;

export const SALON_FREE_PHOTO_GALLERY: SalonFreePhotoItem[] = [
  {
    id: 'salon-haircut',
    label: '質感剪裁吹整造型',
    category: '洗剪造型',
    url: salonHaircutStyleImg,
  },
  {
    id: 'salon-color',
    label: '霧感茶棕光澤染髮',
    category: '質感染髮',
    url: salonHairColorImg,
  },
  {
    id: 'salon-perm',
    label: '韓系雲朵溫塑捲燙',
    category: '韓系燙髮',
    url: salonKoreanPermImg,
  },
  {
    id: 'salon-treatment',
    label: '京喚羽深層結構護髮',
    category: '深層護髮',
    url: salonDeepTreatmentImg,
  },
  {
    id: 'salon-scalp',
    label: '日式草本微霧頭療 SPA',
    category: '頭皮養護',
    url: salonScalpSpaImg,
  },
  {
    id: 'salon-retail',
    label: '沙龍精選琥珀洗護髮品',
    category: '店販髮品',
    url: salonRetailProductsImg,
  },
];

export const SALON_CATEGORY_DEFAULT_PHOTO: Record<SalonPhotoCategory, string> = {
  洗剪造型: salonHaircutStyleImg,
  質感染髮: salonHairColorImg,
  韓系燙髮: salonKoreanPermImg,
  深層護髮: salonDeepTreatmentImg,
  頭皮養護: salonScalpSpaImg,
  店販髮品: salonRetailProductsImg,
  超值套組: salonHairColorImg,
};

export function resolveSalonServiceImage(item: {
  imageUrl?: string;
  category?: string;
  name?: string;
}): string {
  const raw = (item.imageUrl || '').trim();
  if (raw) return raw;
  const cat = (item.category || '').trim() as SalonPhotoCategory;
  if (cat && SALON_CATEGORY_DEFAULT_PHOTO[cat]) {
    return SALON_CATEGORY_DEFAULT_PHOTO[cat];
  }
  const name = (item.name || '').trim();
  if (name.includes('染')) return salonHairColorImg;
  if (name.includes('燙') || name.includes('捲')) return salonKoreanPermImg;
  if (name.includes('護')) return salonDeepTreatmentImg;
  if (name.includes('頭皮') || name.includes('SPA') || name.includes('頭療')) {
    return salonScalpSpaImg;
  }
  if (name.includes('洗髮精') || name.includes('髮油') || name.includes('髮品')) {
    return salonRetailProductsImg;
  }
  return salonHaircutStyleImg;
}
