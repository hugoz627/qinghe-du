import { BUILDING_BY_ID, ADJACENCY, FARM_COLS, FARM_ROWS, TOWN_COLS, TOWN_ROWS } from './data/buildings';
import { GOOD_BY_ID } from './data/goods';
import { RESIDENTS } from './data/residents';
import type { BuildingInst, GameState, Mode, Plot } from './types';

export const STATE_VERSION = 1;
export const FARM_PLOTS = FARM_COLS * FARM_ROWS;
export const TOWN_TILES = TOWN_COLS * TOWN_ROWS;
export const TRIAL_RICH = 9_999_999;

export function emptyPlot(fert = 50): Plot {
  return { cleared: false, crop: null, growth: 0, fert, wet: false, prevFamily: null };
}

export function newGame(mode: Mode, seed: number, realNow = 0): GameState {
  const rngSeed = seed | 0;
  const plots: Plot[] = [];
  // 肥力初值用种子派生的简单序列，保证可复现且不消耗 rng
  let s = rngSeed ^ 0x5bd1e995;
  for (let i = 0; i < FARM_PLOTS; i++) {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    plots.push(emptyPlot(35 + (((s >>> 8) & 0xffff) % 26)));
  }
  const residents: GameState['residents'] = {};
  for (const r of RESIDENTS) residents[r.id] = { present: false, level: 1, trust: 10, post: null, story: 0 };
  const st: GameState = {
    version: STATE_VERSION, mode, seed: rngSeed, rng: rngSeed, day: 0, weather: 'sunny', weatherDay: -1,
    coin: 150, items: { wood: 20, stone: 10, fert: 2, su: 20 }, morale: 60, fame: 0, pop: 6, learning: 0, starve: 0,
    plots, buildings: new Array(TOWN_TILES).fill(null), residents,
    chapter: 0, chapterStage: 'intro', choices: {}, flags: {}, priceMods: [], sold: {},
    orders: [], orderSeq: 1,
    ship: { present: false, arriveDay: -1, leaveDay: -1, nextDay: 6, wants: [] },
    events: { pending: [], cooldown: {}, chain: [], seen: {}, uid: 1 },
    log: [], activity: null, activityNext: {},
    festival: { done: {}, collection: {}, years: {}, play: {} },
    trial: mode === 'trial' ? { speed: 1, festivalDate: null } : null,
    stats: { harvested: 0, processed: 0, sold: 0, ordersDone: 0, ordersDoneChapter: 0, built: 0, eventsSeen: 0, daysPlayed: 0 },
    realTime: realNow, dayClock: 0, createdAt: realNow,
  };
  // 渡口旧屋：开局就有一间破旧的住宅在中间一行
  st.buildings[tileIndex(1, 1)] = { id: 'house', level: 1, recipe: 0, progress: 0 };
  st.buildings[tileIndex(2, 0)] = { id: 'dock', level: 0, recipe: 0, progress: 0 }; // 荒废的渡口，0 级，需要修复
  for (const r of RESIDENTS) if (r.arrive === 0) st.residents[r.id].present = true;
  return st;
}

export const tileIndex = (col: number, row: number) => row * TOWN_COLS + col;
export const tileCol = (i: number) => i % TOWN_COLS;
export const tileRow = (i: number) => Math.floor(i / TOWN_COLS);

/** 当前开放的小城行数 */
export function openTownRows(st: GameState): number {
  if (st.mode === 'trial') return TOWN_ROWS;
  return Math.min(TOWN_ROWS, 3 + st.chapter);
}

export function buildingsOf(st: GameState, id: string): BuildingInst[] {
  return st.buildings.filter((b): b is BuildingInst => !!b && b.id === id && b.level > 0);
}
export function buildingLevel(st: GameState, id: string): number {
  let best = 0;
  for (const b of st.buildings) if (b && b.id === id && b.level > best) best = b.level;
  return best;
}
export function buildingLevelSum(st: GameState, id: string): number {
  let n = 0;
  for (const b of st.buildings) if (b && b.id === id) n += b.level;
  return n;
}
export function buildingCount(st: GameState, id: string): number {
  let n = 0;
  for (const b of st.buildings) if (b && b.id === id && b.level > 0) n++;
  return n;
}

export function neighbors(i: number): number[] {
  const c = tileCol(i), r = tileRow(i), out: number[] = [];
  if (c > 0) out.push(i - 1);
  if (c < TOWN_COLS - 1) out.push(i + 1);
  if (r > 0) out.push(i - TOWN_COLS);
  if (r < TOWN_ROWS - 1) out.push(i + TOWN_COLS);
  return out;
}
/** 某一格上的建筑所获得的相邻加成总和（按类型） */
export function adjacencyBonus(st: GameState, i: number, effect: string): number {
  const b = st.buildings[i];
  if (!b || b.level <= 0) return 0;
  let sum = 0;
  for (const n of neighbors(i)) {
    const o = st.buildings[n];
    if (!o || o.level <= 0) continue;
    for (const a of ADJACENCY) if (a.effect === effect && a.a === b.id && a.b === o.id) sum += a.value;
  }
  return sum;
}
export function activeAdjacency(st: GameState, i: number): string[] {
  const b = st.buildings[i];
  const out: string[] = [];
  if (!b || b.level <= 0) return out;
  for (const n of neighbors(i)) {
    const o = st.buildings[n];
    if (!o || o.level <= 0) continue;
    for (const a of ADJACENCY) if (a.a === b.id && a.b === o.id) out.push(a.text);
  }
  return out;
}

export function popCapacity(st: GameState): number {
  let cap = 6;
  for (const b of st.buildings) if (b && b.id === 'house') cap += b.level * 4;
  return cap;
}
export function storageCap(st: GameState): number {
  if (st.mode === 'trial') return 1e9;
  let cap = 60;
  st.buildings.forEach((b, i) => {
    if (b && b.id === 'granary') cap += b.level * 70 * (1 + adjacencyBonus(st, i, 'cap'));
  });
  return Math.floor(cap);
}
export function goodsCount(st: GameState): number {
  let n = 0;
  for (const [id, v] of Object.entries(st.items)) {
    const g = GOOD_BY_ID[id];
    if (g && (g.kind === 'crop' || g.kind === 'made')) n += v;
  }
  return n;
}
export function itemCount(st: GameState, id: string): number { return st.items[id] ?? 0; }

/** 入仓；超出仓容的部分丢弃，返回实际入库数 */
export function addItem(st: GameState, id: string, n: number): number {
  const g = GOOD_BY_ID[id];
  let add = n;
  if (g && (g.kind === 'crop' || g.kind === 'made')) {
    add = Math.max(0, Math.min(n, storageCap(st) - goodsCount(st)));
  } else if (g && g.kind === 'material') {
    add = Math.max(0, Math.min(n, st.mode === 'trial' ? 1e9 : 400 - (st.items[id] ?? 0)));
  }
  st.items[id] = (st.items[id] ?? 0) + add;
  return add;
}
export function takeItem(st: GameState, id: string, n: number): boolean {
  if (!(n > 0)) return true;
  if ((st.items[id] ?? 0) < n) return false;
  st.items[id] -= n;
  if (st.items[id] <= 0) delete st.items[id];
  return true;
}
export function hasItems(st: GameState, need: Record<string, number>): boolean {
  return Object.entries(need).every(([k, v]) => (st.items[k] ?? 0) >= v);
}

export function addLog(st: GameState, text: string): void {
  st.log.push({ day: st.day, text });
  if (st.log.length > 80) st.log.splice(0, st.log.length - 80);
}

export function clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)); }

export function clearedPlots(st: GameState): number { return st.plots.filter((p) => p.cleared).length; }
export function presentResidents(st: GameState): string[] { return RESIDENTS.filter((r) => st.residents[r.id].present).map((r) => r.id); }

export function buildingName(id: string): string { return BUILDING_BY_ID[id]?.name ?? id; }

/** 每日口粮需求（份） */
export function foodNeed(st: GameState): number { return st.pop * 0.12; }
export function foodStock(st: GameState): number {
  let n = 0;
  for (const [id, v] of Object.entries(st.items)) n += v * (GOOD_BY_ID[id]?.food ?? 0);
  return n;
}
