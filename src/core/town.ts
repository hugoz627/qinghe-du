import { BUILDING_BY_ID } from './data/buildings';
import { addLog, buildingCount, openTownRows, tileRow, TOWN_TILES, takeItem } from './state';
import type { BuildingDef, GameState } from './types';

export interface Cost { coin: number; wood: number; stone: number }

export function levelCost(st: GameState, def: BuildingDef, level: number): Cost {
  const f = Math.pow(def.growth, level - 1);
  let m = 1;
  if (def.id === 'weir') m = st.choices['ch2_weir'] === 'high' ? 0.7 : st.choices['ch2_weir'] === 'low' ? 1.3 : 1;
  return { coin: Math.round(def.cost.coin * f * m), wood: Math.round(def.cost.wood * f * m), stone: Math.round(def.cost.stone * f * m) };
}
export function canAfford(st: GameState, c: Cost): boolean {
  return st.coin >= c.coin && (st.items.wood ?? 0) >= c.wood && (st.items.stone ?? 0) >= c.stone;
}
function pay(st: GameState, c: Cost): void {
  st.coin -= c.coin; takeItem(st, 'wood', c.wood); takeItem(st, 'stone', c.stone);
}
export function isUnlocked(st: GameState, def: BuildingDef): boolean {
  return st.mode === 'trial' || def.unlock <= st.chapter;
}
export function canBuildAt(st: GameState, tile: number, id: string): string | null {
  const def = BUILDING_BY_ID[id];
  if (!def) return '没有这种建筑';
  if (tile < 0 || tile >= TOWN_TILES) return '位置不对';
  if (tileRow(tile) >= openTownRows(st)) return '这块地还没清出来';
  if (st.buildings[tile]) return '这里已经有建筑了';
  if (!isUnlocked(st, def)) return '尚未解锁';
  if (buildingCount(st, id) + (st.buildings.some((b) => b && b.id === id && b.level === 0) ? 1 : 0) >= def.max) return '这种建筑已经够了';
  return null;
}
export function build(st: GameState, tile: number, id: string): boolean {
  if (canBuildAt(st, tile, id)) return false;
  const def = BUILDING_BY_ID[id];
  const cost = levelCost(st, def, 1);
  if (!canAfford(st, cost)) return false;
  pay(st, cost);
  st.buildings[tile] = { id, level: 1, recipe: 0, progress: 0 };
  st.stats.built++;
  addLog(st, `建成：${def.name}。`);
  return true;
}
export function canUpgrade(st: GameState, tile: number): string | null {
  const b = st.buildings[tile];
  if (!b) return '这里没有建筑';
  const def = BUILDING_BY_ID[b.id];
  if (b.level >= def.maxLevel) return '已是最高等级';
  return null;
}
export function upgradeCost(st: GameState, tile: number): Cost | null {
  const b = st.buildings[tile];
  if (!b) return null;
  const def = BUILDING_BY_ID[b.id];
  if (b.level >= def.maxLevel) return null;
  return levelCost(st, def, b.level + 1);
}
export function upgrade(st: GameState, tile: number): boolean {
  if (canUpgrade(st, tile)) return false;
  const b = st.buildings[tile]!;
  const cost = upgradeCost(st, tile)!;
  if (!canAfford(st, cost)) return false;
  pay(st, cost);
  b.level++;
  st.stats.built++;
  addLog(st, `${BUILDING_BY_ID[b.id].name}升到 ${b.level} 级。`);
  return true;
}
export function setRecipe(st: GameState, tile: number, idx: number): boolean {
  const b = st.buildings[tile];
  if (!b) return false;
  const def = BUILDING_BY_ID[b.id];
  if (!def.recipes || idx < 0 || idx >= def.recipes.length) return false;
  b.recipe = idx; b.progress = 0;
  return true;
}
