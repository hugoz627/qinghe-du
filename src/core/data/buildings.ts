import type { BuildingDef } from '../types';

export const BUILDINGS: BuildingDef[] = [
  { id: 'house', name: '住宅', maxLevel: 5, max: 8, cost: { coin: 40, wood: 8, stone: 2 }, growth: 1.6, unlock: 0, color: '#b88c5a', desc: '每级多住 4 口人。紧邻社庙或学堂，民心缓慢回升。' },
  { id: 'granary', name: '粮仓', maxLevel: 5, max: 3, cost: { coin: 55, wood: 12, stone: 6 }, growth: 1.7, unlock: 0, color: '#a07a48', desc: '每级仓容 +70。仓满了，再多的粮也是烂在地里。' },
  { id: 'canal', name: '水渠', maxLevel: 5, max: 1, cost: { coin: 60, wood: 10, stone: 14 }, growth: 1.7, unlock: 0, color: '#5d9bb5', desc: '每级让 6 块田自动得水（从靠河一侧数起）。', post: 'water' },
  { id: 'shed', name: '工棚', maxLevel: 5, max: 1, cost: { coin: 35, wood: 6, stone: 0 }, growth: 1.5, unlock: 0, color: '#8b6a45', desc: '派人伐木采石，每日产出木、石。', post: 'craft' },
  { id: 'weir', name: '堤堰', maxLevel: 5, max: 1, cost: { coin: 80, wood: 20, stone: 28 }, growth: 1.7, unlock: 1, color: '#7f8a90', desc: '拦汛护田。等级越高，汛灾损失越小。', post: 'water' },
  { id: 'market', name: '集市', maxLevel: 5, max: 1, cost: { coin: 90, wood: 18, stone: 10 }, growth: 1.7, unlock: 2, color: '#c0583c', desc: '每级售价 +3%，并放宽同物日销的降价。派商人坐镇更好。', post: 'trade' },
  { id: 'dock', name: '码头', maxLevel: 5, max: 1, cost: { coin: 70, wood: 24, stone: 10 }, growth: 1.7, unlock: 0, color: '#6a7f8e', desc: '行商船泊靠之处。等级越高来得越勤、货越多。', post: 'trade' },
  { id: 'mill', name: '磨坊', maxLevel: 5, max: 1, cost: { coin: 80, wood: 16, stone: 12 }, growth: 1.6, unlock: 2, color: '#c9b79a', desc: '把粮食磨成米面，价值翻几倍。', post: 'craft', recipes: [
    { name: '粟磨米面', inputs: { su: 3 }, out: 'flour', outN: 1, days: 2 },
    { name: '稻舂米面', inputs: { dao: 3 }, out: 'flour', outN: 1, days: 2 },
    { name: '麦磨米面', inputs: { mai: 3 }, out: 'flour', outN: 1, days: 2 },
  ] },
  { id: 'brewery', name: '酒坊', maxLevel: 5, max: 1, cost: { coin: 100, wood: 16, stone: 12 }, growth: 1.6, unlock: 3, color: '#a65f4a', desc: '酿浊酒，慢工出好价。', post: 'craft', recipes: [
    { name: '稻酿浊酒', inputs: { dao: 4 }, out: 'wine', outN: 1, days: 4 },
    { name: '粟酿浊酒', inputs: { su: 4 }, out: 'wine', outN: 1, days: 4 },
  ] },
  { id: 'loom', name: '织坊', maxLevel: 5, max: 1, cost: { coin: 90, wood: 20, stone: 6 }, growth: 1.6, unlock: 3, color: '#8f6aa0', desc: '麻织成布。', post: 'craft', recipes: [
    { name: '绩麻成布', inputs: { ma: 3 }, out: 'cloth', outN: 1, days: 3 },
  ] },
  { id: 'teahouse', name: '茶坊', maxLevel: 5, max: 1, cost: { coin: 110, wood: 18, stone: 8 }, growth: 1.6, unlock: 3, color: '#5f8a5a', desc: '焙茶压饼。', post: 'craft', recipes: [
    { name: '焙茶成饼', inputs: { cha: 2 }, out: 'teacake', outN: 1, days: 3 },
  ] },
  { id: 'apothecary', name: '药庐', maxLevel: 5, max: 1, cost: { coin: 100, wood: 14, stone: 8 }, growth: 1.6, unlock: 3, color: '#6f9a8a', desc: '晒艾制药包。', post: 'craft', recipes: [
    { name: '艾制药包', inputs: { ai: 3 }, out: 'herb', outN: 1, days: 3 },
  ] },
  { id: 'school', name: '学堂', maxLevel: 5, max: 1, cost: { coin: 120, wood: 26, stone: 16 }, growth: 1.7, unlock: 3, color: '#6d5a7a', desc: '每日产学识，给居民长经验，降低培养花费。', post: 'lore' },
  { id: 'temple', name: '社庙', maxLevel: 5, max: 1, cost: { coin: 90, wood: 20, stone: 24 }, growth: 1.6, unlock: 1, color: '#b0423a', desc: '民心之所系。节庆与庙会都在这里。' },
];
export const BUILDING_BY_ID: Record<string, BuildingDef> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const TOWN_COLS = 5;
export const TOWN_ROWS = 6;
export const FARM_COLS = 6;
export const FARM_ROWS = 5;

/** 相邻加成：a 与 b 上下左右相邻时，对 target 生效 */
export interface Adjacency { a: string; b: string; effect: 'speed' | 'output' | 'price' | 'morale' | 'cap'; value: number; text: string }
export const ADJACENCY: Adjacency[] = [
  { a: 'mill', b: 'canal', effect: 'output', value: 0.3, text: '水碓：磨坊紧邻水渠，产出 +30%' },
  { a: 'mill', b: 'granary', effect: 'speed', value: 0.2, text: '就近取粮：磨坊紧邻粮仓，速度 +20%' },
  { a: 'brewery', b: 'granary', effect: 'speed', value: 0.2, text: '就近取粮：酒坊紧邻粮仓，速度 +20%' },
  { a: 'loom', b: 'granary', effect: 'speed', value: 0.2, text: '就近取料：织坊紧邻粮仓，速度 +20%' },
  { a: 'teahouse', b: 'granary', effect: 'speed', value: 0.2, text: '就近取料：茶坊紧邻粮仓，速度 +20%' },
  { a: 'apothecary', b: 'granary', effect: 'speed', value: 0.2, text: '就近取料：药庐紧邻粮仓，速度 +20%' },
  { a: 'market', b: 'dock', effect: 'price', value: 0.1, text: '货通水路：集市紧邻码头，售价 +10%' },
  { a: 'market', b: 'house', effect: 'price', value: 0.03, text: '人气旺：集市紧邻住宅，每处售价 +3%' },
  { a: 'house', b: 'temple', effect: 'morale', value: 0.3, text: '香火庇佑：住宅紧邻社庙，民心日 +0.3' },
  { a: 'house', b: 'school', effect: 'morale', value: 0.2, text: '书声入户：住宅紧邻学堂，民心日 +0.2' },
  { a: 'granary', b: 'dock', effect: 'cap', value: 0.2, text: '水陆转运：粮仓紧邻码头，仓容 +20%' },
];
