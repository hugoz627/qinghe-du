// 色板：四季 + 春节。见 docs/art.md。
export const SEASON = [
  { name: '春', sky: ['#bfe6ee', '#e9f3dc'], hillFar: '#a9cdb4', hillNear: '#86bb78', grass: ['#b4dc78', '#8cc860', '#6aa94c'], leaf: ['#a8dc70', '#78bc58'], bloom: '#f6b4c8', water: ['#8ad8de', '#4fa9bd'], path: '#e7d3a2', field: '#d2c07a' },
  { name: '夏', sky: ['#9fdbe8', '#e6f4d8'], hillFar: '#8fc4a0', hillNear: '#5fae62', grass: ['#8fd45a', '#62b84a', '#459a3c'], leaf: ['#78c85a', '#4aa046'], bloom: '#fff2a0', water: ['#7ad4de', '#3d9db6'], path: '#e3cd98', field: '#bfd070' },
  { name: '秋', sky: ['#f6d7a2', '#fbe9c4'], hillFar: '#d6b98e', hillNear: '#c99a5c', grass: ['#d8c966', '#bfae4c', '#a08e3c'], leaf: ['#eaa648', '#d0742e'], bloom: '#f08a44', water: ['#9ccfcf', '#5a9eae'], path: '#e0c48c', field: '#e6c25a' },
  { name: '冬', sky: ['#cfdde6', '#eef3f3'], hillFar: '#c4d2da', hillNear: '#e3ecee', grass: ['#f4f8f7', '#dbe8ea', '#bcd0d6'], leaf: ['#9a8a78', '#7d6e60'], bloom: '#ffffff', water: ['#a8cfd8', '#6c9fb4'], path: '#e8e4dc', field: '#dfe6e6' },
] as const;
export const FESTIVE = { sky: ['#2a2450', '#6a3a62'], hill: '#3a3566', glow: '#ffd27a', red: '#d8402c', gold: '#f2c14e' };

export const WALL = { hi: '#fdf8ea', mid: '#efe4c8', lo: '#d7c9a6', side: '#c9bb98', sideLo: '#b0a07c' };
export const TILE = { hi: '#86c6c6', mid: '#4f9aa6', lo: '#2f6c7e', line: '#244f60' };
export const THATCH = { hi: '#f2d684', mid: '#d6ae56', lo: '#a9803a', line: '#8a6226' };
export const WOOD = { hi: '#dca468', mid: '#aa6a3c', lo: '#7a4828', line: '#5a3219' };
export const STONE = { hi: '#cfd3cb', mid: '#a9aea6', lo: '#82877f' };
export const RED = { hi: '#ef6a4c', mid: '#d4432e', lo: '#a82c20' };
export const GOLD = { hi: '#ffe08a', mid: '#f2b84a', lo: '#c98a22' };
export const CLOTH = { blue: '#4f7fb0', blueLo: '#365a84', red: '#d4432e', cream: '#fbf1d4' };

/** 取当前环境的色板：春节雪夜（蓝白雪地、深靛天水）、中秋月夜（清亮青绿地、深蓝天水）、否则按季节。 */
export function pal(e: { season: number; festive: boolean; moon?: boolean }): (typeof SEASON)[number] {
  if (e.festive) return { ...SEASON[3], grass: ['#eaf1ff', '#d6e4fb', '#c0d3f3'], path: '#d3c4a8', hillFar: '#5d62a0', hillNear: '#4b5190', water: ['#3b4f96', '#22306c'], field: '#d2def4', sky: [FESTIVE.sky[0], FESTIVE.sky[1]] } as never;
  if (e.moon) return { ...SEASON[2], grass: ['#a8dcc2', '#86c9a8', '#63ae8e'], path: '#ddd2b0', hillFar: '#4a73a0', hillNear: '#37727c', water: ['#3d63a6', '#25418a'], field: '#bcd2a4', sky: ['#1b2a68', '#506aae'] } as never;
  return SEASON[e.season];
}
