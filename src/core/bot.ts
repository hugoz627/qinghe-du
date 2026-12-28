// "普通玩家"脚本：用于数值模拟与端到端回归。它只通过公开的核心函数操作，没有作弊。
import { DAYS_PER_SEASON, dateOf } from './calendar';
import { advanceDay } from './tick';
import { BUILDINGS, BUILDING_BY_ID, TOWN_COLS } from './data/buildings';
import { CHAPTERS } from './data/chapters';
import { CROPS, GOOD_BY_ID } from './data/goods';
import { RESIDENTS } from './data/residents';
import { canChoose } from './effects';
import { resolveEvent, storyOf } from './events';
import { fillOrder, buyItem, sellItem, sellToShip, canFillOrder } from './economy';
import { canPlant, harvestAll, plant, plotRank, reclaim, reclaimCost, rotationFactor, waterAll, fertilizeAll } from './farm';
import { checkChapter, finishIntro, resolveFinale, resolveOpening } from './chapters';
import { assign, trainResident, levelUpCost } from './residents';
import { activeAdjacencySafe } from './botUtil';
import { addItem, buildingCount, buildingLevel, buildingLevelSum, clearedPlots, foodStock, goodsCount, openTownRows, storageCap, tileCol, tileRow } from './state';
import { build, canBuildAt, canAfford, isUnlocked, levelCost, upgrade, upgradeCost, setRecipe } from './town';
import type { GameState } from './types';

function modals(st: GameState): void {
  const ch = CHAPTERS[st.chapter];
  if (st.chapterStage === 'intro') finishIntro(st);
  if (st.chapterStage === 'opening' && ch?.opening) {
    const c = ch.opening.choices.find((x) => canChoose(st, x)) ?? ch.opening.choices[0];
    resolveOpening(st, c.id);
  }
  if (st.chapterStage === 'finale' && ch) {
    const c = ch.finale.choices.find((x) => canChoose(st, x));
    if (c) resolveFinale(st, c.id);
  }
  for (const pe of [...st.events.pending]) {
    const story = storyOf(st, pe);
    const c = story.choices.find((x) => canChoose(st, x) && !x.need) ?? story.choices[story.choices.length - 1];
    try { resolveEvent(st, pe.uid, c.id); } catch { /* 忽略 */ }
  }
}

function pickCrop(st: GameState, i: number): string | null {
  const p = st.plots[i];
  const left = DAYS_PER_SEASON - dateOf(st.day).dayOfSeason + 1;
  let best: string | null = null, bs = -1;
  for (const c of CROPS) {
    if (c.days > left || !canPlant(st, i, c.id)) continue;
    // 工坊需要的原料略加分
    let bonus = 1;
    if (c.id === 'ma' && buildingLevel(st, 'loom')) bonus = 1.3;
    if (c.id === 'cha' && buildingLevel(st, 'teahouse')) bonus = 1.3;
    if (c.id === 'ai' && buildingLevel(st, 'apothecary')) bonus = 1.3;
    const score = (c.price * c.yield * rotationFactor(p, c.id) * bonus) / (c.days + 3);
    if (score > bs) { bs = score; best = c.id; }
  }
  return best;
}

function farmStep(st: GameState): void {
  const target = [10, 14, 18, 22, 26, 30, 30][Math.min(st.chapter, 6)];
  const order = st.plots.map((_, i) => i).sort((a, b) => plotRank(a) - plotRank(b));
  for (const i of order) {
    if (clearedPlots(st) >= target) break;
    if (!st.plots[i].cleared && st.coin >= reclaimCost(st) + 25) reclaim(st, i);
  }
  harvestAll(st);
  for (let i = 0; i < st.plots.length; i++) {
    const p = st.plots[i];
    if (!p.cleared || p.crop) continue;
    const c = pickCrop(st, i);
    if (c) plant(st, i, c);
  }
  if (st.coin > 120 && (st.items.fert ?? 0) < 4) buyItem(st, 'fert', 4);
  fertilizeAll(st);
  waterAll(st);
}

function sellStep(st: GameState): void {
  for (const o of [...st.orders]) if (canFillOrder(st, o)) fillOrder(st, o.id);
  const foodObj = CHAPTERS[st.chapter]?.objectives.find((o) => o.kind === 'food')?.n ?? 0;
  const foodReserve = Math.max(st.pop * 8 + 20, foodObj * 1.15);
  const processing = new Set<string>();
  for (const b of st.buildings) if (b && b.level > 0) {
    const r = BUILDING_BY_ID[b.id].recipes?.[b.recipe];
    if (r) for (const k of Object.keys(r.inputs)) processing.add(k);
  }
  let foodLeft = foodStock(st);
  // 先看行商
  if (st.ship.present) st.ship.wants.forEach((w, idx) => {
    const have = st.items[w.item] ?? 0;
    const keep = GOOD_BY_ID[w.item].food ? Math.min(have, 10) : 0;
    if (have > keep) sellToShip(st, idx, have - keep);
  });
  const nearFull = goodsCount(st) > storageCap(st) * 0.7;
  for (const [id, n] of Object.entries({ ...st.items })) {
    const g = GOOD_BY_ID[id];
    if (!g || (g.kind !== 'crop' && g.kind !== 'made')) continue;
    let keep = 0;
    if (g.food && foodLeft < foodReserve) keep = Math.max(keep, 999);
    if (processing.has(id)) keep = Math.max(keep, 9);
    if (nearFull) keep = Math.floor(keep / 2);
    // 按订单预留
    for (const o of st.orders) if (o.item === id) keep = Math.max(keep, o.n);
    if (n > keep) sellItem(st, id, Math.min(n - keep, 25));
    if (g.food) foodLeft = foodStock(st);
  }
}

function tryBuildOrUpgrade(st: GameState, id: string): boolean {
  const def = BUILDING_BY_ID[id];
  if (!isUnlocked(st, def)) return false;
  // 先看有没有同类
  const idx = st.buildings.findIndex((b) => b && b.id === id);
  if (idx >= 0) {
    const b = st.buildings[idx]!;
    if (b.level >= def.maxLevel) return false;
    return doPay(st, upgradeCost(st, idx), () => upgrade(st, idx));
  }
  // 选位置：优先靠近既有建筑的相邻关系，简单取第一个空位
  const rows = openTownRows(st);
  let tile = -1, bestScore = -1;
  for (let t = 0; t < st.buildings.length; t++) {
    if (st.buildings[t] || tileRow(t) >= rows || canBuildAt(st, t, id)) continue;
    if (tileRow(t) === 0 && tileCol(t) === 2) continue;
    const score = activeAdjacencySafe(st, t, id);
    if (score > bestScore) { bestScore = score; tile = t; }
  }
  if (tile < 0) return false;
  return doPay(st, levelCost(st, def, 1), () => build(st, tile, id));
}
function doPay(st: GameState, cost: { coin: number; wood: number; stone: number } | null, fn: () => boolean): boolean {
  if (!cost) return false;
  if (!canAfford(st, cost)) {
    // 缺木石就到集市买（价高），只在钱够时
    const needW = Math.max(0, cost.wood - (st.items.wood ?? 0)), needS = Math.max(0, cost.stone - (st.items.stone ?? 0));
    if (st.coin >= cost.coin + needW * 10 + needS * 14 + 20) { if (needW) buyItem(st, 'wood', needW); if (needS) buyItem(st, 'stone', needS); }
  }
  return canAfford(st, cost) ? fn() : false;
}

function buildStep(st: GameState): void {
  const cap = 6 + buildingLevelSum(st, 'house') * 4;
  const wishes: string[] = [];
  const ch = CHAPTERS[st.chapter];
  // 本章目标要求的建筑最优先
  if (ch) for (const o of ch.objectives) {
    if (o.kind === 'build' && o.building) {
      const have = o.building === 'house' ? buildingCount(st, 'house') : buildingLevel(st, o.building);
      if (have < o.n) wishes.push(o.building);
    }
  }
  if (st.pop >= cap - 2) wishes.push('house');
  if (goodsCount(st) > storageCap(st) * 0.6) wishes.push('granary');
  wishes.push('shed', 'canal', 'granary');
  if (st.chapter >= 1) wishes.push('temple', 'weir');
  if (st.chapter >= 2) wishes.push('market', 'mill', 'dock');
  if (st.chapter >= 3) wishes.push('school', 'loom', 'brewery', 'teahouse', 'apothecary');
  if (st.chapter >= 4) wishes.push('dock', 'market');
  for (const id of wishes) {
    if (id === 'house') {
      // 先造新屋再升级
      if (tryHouse(st)) return;
      continue;
    }
    if (tryBuildOrUpgrade(st, id)) return;
  }
}
function tryHouse(st: GameState): boolean {
  const rows = openTownRows(st);
  const n = buildingCount(st, 'house');
  if (n < 6) {
    for (let t = 0; t < st.buildings.length; t++) {
      if (st.buildings[t] || tileRow(t) >= rows || canBuildAt(st, t, 'house') || (tileRow(t) === 0 && tileCol(t) === 2)) continue;
      return doPay(st, levelCost(st, BUILDING_BY_ID.house, 1), () => build(st, t, 'house'));
    }
  }
  const idx = st.buildings.findIndex((b) => b && b.id === 'house' && b.level < 5);
  return idx >= 0 ? doPay(st, upgradeCost(st, idx), () => upgrade(st, idx)) : false;
}

function peopleStep(st: GameState): void {
  const want: Record<string, string[]> = {
    tianbo: ['farm'], ashi: ['farm'], hantie: ['shed', 'farm'], lugui: ['weir', 'canal', 'dock'],
    liu: ['brewery', 'mill', 'loom'], qin: ['market', 'dock'], shen: ['school'],
  };
  for (const r of RESIDENTS) {
    const rs = st.residents[r.id];
    if (!rs.present) continue;
    for (const post of want[r.id] ?? []) { if (assign(st, r.id, post)) break; }
  }
  // 配方：磨坊按库存选
  st.buildings.forEach((b, i) => {
    if (!b || b.level <= 0) return;
    const rec = BUILDING_BY_ID[b.id].recipes;
    if (!rec) return;
    let best = b.recipe, bn = -1;
    rec.forEach((r, k) => { const n = Math.min(...Object.entries(r.inputs).map(([id, v]) => (st.items[id] ?? 0) / v)); if (n > bn) { bn = n; best = k; } });
    if (best !== b.recipe) setRecipe(st, i, best);
  });
  // 培养：手头宽裕时升级最低级的
  const ids = RESIDENTS.map((r) => r.id).filter((id) => st.residents[id].present && st.residents[id].post);
  ids.sort((a, b) => st.residents[a].level - st.residents[b].level);
  for (const id of ids) {
    if (st.residents[id].level < 10 && st.coin > levelUpCost(st, id) * 2 + 150) { trainResident(st, id); break; }
  }
}

export const __steps = { modals: (s: GameState) => modals(s), farmStep: (s: GameState) => farmStep(s), sellStep: (s: GameState) => sellStep(s), buildStep: (s: GameState) => buildStep(s), peopleStep: (s: GameState) => peopleStep(s) };
export function botDay(st: GameState): void {
  modals(st);
  farmStep(st);
  sellStep(st);
  buildStep(st);
  peopleStep(st);
  checkChapter(st);
  modals(st);
}

/** 跑 n 日，返回通关日（未通关返回 -1） */
export function runBot(st: GameState, maxDays: number, onDay?: (st: GameState) => void): number {
  for (let i = 0; i < maxDays; i++) {
    botDay(st);
    advanceDay(st);
    onDay?.(st);
    if (st.chapter >= CHAPTERS.length) return st.day;
  }
  return -1;
}
void addItem; void BUILDINGS; void TOWN_COLS; void isUnlocked;
