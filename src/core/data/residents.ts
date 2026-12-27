import type { ResidentDef } from '../types';

export const RESIDENTS: ResidentDef[] = [
  {
    id: 'tianbo', name: '田伯', title: '老农', age: 63, skill: 'farm', skillBonus: { farm: 3 }, arrive: 0,
    look: { hair: '#d8d4cc', robe: '#7a6a4a', skin: '#c9a07a', style: 0, accent: '#a88a5a' },
    bio: '本名田有根。祖上三代在渡口外的坡地种粟，他是十年前没走的人之一。老伴葬在北坡，他说地要有人种，坟头才不显荒。',
    likes: '好种子、好天时',
  },
  {
    id: 'ashi', name: '阿拾', title: '孤女', age: 14, skill: 'farm', skillBonus: { farm: 2, lore: 1 }, arrive: 0,
    look: { hair: '#2a2420', robe: '#9bb07a', skin: '#e0b896', style: 1, accent: '#d0a040' },
    bio: '秋汛后被人从河滩上"拾"回来的孩子，故名阿拾。脖子上挂着半块刻字的木牌，谁问她都说是捡的。认得百草，一眼能看出哪块地要翻。',
    likes: '糖、故事、识字',
  },
  {
    id: 'hantie', name: '韩铁', title: '退伍老卒', age: 41, skill: 'craft', skillBonus: { craft: 3, water: 1 }, arrive: 0,
    look: { hair: '#3a3430', robe: '#5a5a62', skin: '#b88c6a', style: 2, accent: '#a04a3a' },
    bio: '边军伍长出身，左腿落了伤，随流民南下。手稳力大，打桩、砌石、扛木样样来得。不爱说话，但谁欺负孩子他一定会站出来。',
    likes: '烈酒、公道话',
  },
  {
    id: 'lugui', name: '陆归舟', title: '老艄公', age: 56, skill: 'water', skillBonus: { water: 4, trade: 1 }, arrive: 1,
    look: { hair: '#8a8a88', robe: '#4a6070', skin: '#a8805a', style: 3, accent: '#6a8a9a' },
    bio: '渡口最后一个艄公。十年前秋汛夜里，他撑着船救出半个镇子的人；他的儿子陆远当晚随漕船在下游，再没回来。他守着空渡口，一等十年。',
    likes: '雨前的江风、老茶',
  },
  {
    id: 'liu', name: '柳三娘', title: '酒坊寡妇', age: 37, skill: 'craft', skillBonus: { craft: 4, trade: 1 }, arrive: 2,
    look: { hair: '#2a2024', robe: '#8a5a6a', skin: '#e0b898', style: 4, accent: '#c0586a' },
    bio: '渡口"柳家酒坊"最后一代掌柜，丈夫在汛灾里没了，留下一屁股债和一口老酒窖。会酿的不只是酒——她手上有一本没人认得的曲方。',
    likes: '好米、不压价的买主',
  },
  {
    id: 'qin', name: '秦若汀', title: '行商之女', age: 26, skill: 'trade', skillBonus: { trade: 4, lore: 1 }, arrive: 2,
    look: { hair: '#30283a', robe: '#5a7a8a', skin: '#e8c4a4', style: 5, accent: '#d0a850' },
    bio: '秦记商号当家人的小女儿，随船队跑过三条江。她来渡口，一半是替父亲探路，一半是想看看这个传说中被淹掉的码头值不值得她自己下注。',
    likes: '算得明白的账、守信',
  },
  {
    id: 'shen', name: '沈砚秋', title: '落第书生', age: 31, skill: 'lore', skillBonus: { lore: 4 }, arrive: 3,
    look: { hair: '#201c28', robe: '#5a6a7e', skin: '#e4c8a8', style: 6, accent: '#8a8aa8' },
    bio: '三次乡试，三次落榜；第三次他在考场外替人写过一份状子，从此再没被取过。他守着渡口荒废的旧学堂教几个野孩子认字，也替人算账写信。',
    likes: '旧书、纸墨',
  },
];
export const RESIDENT_BY_ID: Record<string, ResidentDef> = Object.fromEntries(RESIDENTS.map((r) => [r.id, r]));
