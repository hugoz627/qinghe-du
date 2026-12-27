import type { CropDef, GoodDef } from '../types';

export const CROPS: CropDef[] = [
  { id: 'su', name: '粟', family: 'grain', seasons: [0, 1], days: 7, yield: 5, price: 5, seed: 2, drain: 10, unlock: 0, color: '#c9a640', ripe: '#e6c25a', desc: '耐旱的谷子，开荒头一茬就种它。' },
  { id: 'cai', name: '青菜', family: 'veg', seasons: [0, 2], days: 4, yield: 5, price: 4, seed: 1, drain: 6, unlock: 0, color: '#5f9b4a', ripe: '#79bb5c', desc: '长得快，收得早，饥荒年先指望它。' },
  { id: 'dou', name: '豆', family: 'legume', seasons: [0, 1, 2], days: 6, yield: 4, price: 6, seed: 2, drain: -8, unlock: 0, color: '#6f9a58', ripe: '#9bb86a', desc: '根瘤养地，后面种谷更旺。' },
  { id: 'dao', name: '稻', family: 'grain', seasons: [1, 2], days: 11, yield: 6, price: 8, seed: 3, drain: 14, unlock: 1, color: '#7bab4c', ripe: '#d8c456', desc: '要水，也肯出粮。' },
  { id: 'mai', name: '麦', family: 'grain', seasons: [2, 3], days: 12, yield: 6, price: 7, seed: 3, drain: 12, unlock: 1, color: '#8aa84a', ripe: '#deb94e', desc: '秋种冬长，是冬天里唯一的粮。' },
  { id: 'luo', name: '冬萝卜', family: 'veg', seasons: [3], days: 5, yield: 5, price: 5, seed: 1, drain: 6, unlock: 1, color: '#6e9a52', ripe: '#e8e0d0', desc: '雪里也长，冬菜价高。' },
  { id: 'gua', name: '瓜', family: 'melon', seasons: [1], days: 8, yield: 4, price: 10, seed: 4, drain: 12, unlock: 2, color: '#5c9a4c', ripe: '#8cc05a', desc: '夏日里最好卖的东西。' },
  { id: 'ma', name: '麻', family: 'fiber', seasons: [0, 1], days: 9, yield: 4, price: 7, seed: 3, drain: 14, unlock: 3, color: '#6d9556', ripe: '#a9b86a', desc: '织麻布的原料，吃肥。' },
  { id: 'cha', name: '茶', family: 'leaf', seasons: [0, 2], days: 12, yield: 3, price: 15, seed: 6, drain: 10, unlock: 3, color: '#4f8a4a', ripe: '#6bab52', desc: '山茶改良种，价高而慢。' },
  { id: 'ai', name: '艾', family: 'herb', seasons: [1], days: 7, yield: 4, price: 9, seed: 3, drain: 8, unlock: 3, color: '#80a67a', ripe: '#a8c4a0', desc: '端午前后药铺抢着要。' },
];
export const CROP_BY_ID: Record<string, CropDef> = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const GOODS: GoodDef[] = [
  ...CROPS.map((c): GoodDef => ({
    id: c.id, name: c.name, price: c.price, kind: 'crop',
    food: c.family === 'grain' ? 1 : c.family === 'legume' ? 1 : c.family === 'veg' ? 0.7 : c.family === 'melon' ? 0.5 : undefined,
    seasonal: c.id === 'gua' ? [0.9, 1.3, 0.9, 1] : c.family === 'veg' ? [1, 0.9, 0.9, 1.4] : c.family === 'grain' ? [1.15, 1, 0.82, 1.1] : undefined,
  })),
  { id: 'flour', name: '米面', price: 22, kind: 'made', food: 3 },
  { id: 'wine', name: '浊酒', price: 40, kind: 'made', seasonal: [1, 0.9, 1, 1.3] },
  { id: 'cloth', name: '麻布', price: 28, kind: 'made', seasonal: [1, 0.9, 1.1, 1.2] },
  { id: 'teacake', name: '茶饼', price: 45, kind: 'made' },
  { id: 'herb', name: '药包', price: 38, kind: 'made', seasonal: [1.1, 1, 1, 1.2] },
  { id: 'wood', name: '木料', price: 6, kind: 'material' },
  { id: 'stone', name: '石料', price: 8, kind: 'material' },
  { id: 'fert', name: '肥', price: 5, kind: 'material' },
];
export const GOOD_BY_ID: Record<string, GoodDef> = Object.fromEntries(GOODS.map((g) => [g.id, g]));
export function goodName(id: string): string {
  return GOOD_BY_ID[id]?.name ?? COLLECT_NAMES[id] ?? id;
}
// 收藏品名由节庆数据登记
export const COLLECT_NAMES: Record<string, string> = {};

export const BUY_PRICE: Record<string, number> = { wood: 10, stone: 14, fert: 7 };
/** 通常可出售的东西（材料不收） */
export function sellable(id: string): boolean {
  const g = GOOD_BY_ID[id];
  return !!g && (g.kind === 'crop' || g.kind === 'made');
}
