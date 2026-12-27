// 体验模式专属功能。每个入口第一行都是 assertTrial —— 正式局调用必抛错。
import { DAYS_PER_SEASON, DAYS_PER_YEAR, dateOf } from './calendar';
import { enterChapter } from './chapters';
import { CHAPTERS } from './data/chapters';
import { BUILDINGS, BUILDING_BY_ID } from './data/buildings';
import { RESIDENTS } from './data/residents';
import { CROP_BY_ID, GOODS } from './data/goods';
import { triggerEvent } from './events';
import { weatherFor } from './tick';
import { MAX_RESIDENT_LEVEL } from './residents';
import { TRIAL_RICH, TOWN_TILES, openTownRows, tileRow } from './state';
import type { GameState } from './types';

export class TrialOnlyError extends Error {
  constructor(what: string) { super(`体验功能「${what}」只能在体验模式中使用`); this.name = 'TrialOnlyError'; }
}
export function assertTrial(st: GameState, what = '体验功能'): void {
  if (st.mode !== 'trial' || !st.trial) throw new TrialOnlyError(what);
}
export const TRIAL_SPEEDS = [1, 2, 4, 8, 16, 32, 64];

/** 资源无限：每次操作后与每个 tick 后维持 */
export function trialMaintain(st: GameState): void {
  assertTrial(st, '资源无限');
  st.coin = Math.max(st.coin, TRIAL_RICH);
  for (const g of GOODS) if (g.kind === 'material') st.items[g.id] = Math.max(st.items[g.id] ?? 0, 99999);
}
/** 建造与作物立即完成 */
export function trialInstant(st: GameState): void {
  assertTrial(st, '立即完成');
  for (const p of st.plots) if (p.crop) p.growth = CROP_BY_ID[p.crop].days;
  for (const b of st.buildings) if (b && BUILDING_BY_ID[b.id].recipes) b.progress = Math.max(b.progress, BUILDING_BY_ID[b.id].recipes![b.recipe]?.days ?? 0);
}
export function trialAfterAction(st: GameState): void {
  if (st.mode !== 'trial') return;
  trialMaintain(st); trialInstant(st);
}
export function trialSetSpeed(st: GameState, s: number): void {
  assertTrial(st, '倍速');
  st.trial!.speed = s;
}
export function trialJumpToDay(st: GameState, day: number): void {
  assertTrial(st, '跳转日期');
  st.day = Math.max(0, day);
  st.weather = weatherFor(st.seed, st.day);
  const season = dateOf(st.day).season;
  for (const p of st.plots) if (p.crop && !CROP_BY_ID[p.crop].seasons.includes(season)) { p.crop = null; p.growth = 0; }
  st.dayClock = 0;
  st.sold = {};
  st.orders = st.orders.filter((o) => o.deadline >= st.day);
  st.priceMods = st.priceMods.filter((p) => p.until >= st.day);
}
export function trialJumpToSeason(st: GameState, season: number): void {
  assertTrial(st, '跳转季节');
  const d = dateOf(st.day);
  let target = d.year * DAYS_PER_YEAR + season * DAYS_PER_SEASON;
  if (target <= st.day) target += DAYS_PER_YEAR;
  trialJumpToDay(st, target);
}
export function trialMaxPlots(st: GameState): void {
  assertTrial(st, '田地满级');
  for (const p of st.plots) { p.cleared = true; p.fert = 100; }
}
export function trialMaxBuildings(st: GameState): void {
  assertTrial(st, '建筑满级');
  const rows = openTownRows(st);
  for (const def of BUILDINGS) {
    const have = st.buildings.filter((b) => b && b.id === def.id).length;
    for (let k = have; k < Math.min(def.max, def.id === 'house' ? 4 : def.max); k++) {
      const tile = st.buildings.findIndex((b, i) => !b && tileRow(i) < rows);
      if (tile < 0) break;
      st.buildings[tile] = { id: def.id, level: 1, recipe: 0, progress: 0 };
    }
  }
  for (const b of st.buildings) if (b) b.level = BUILDING_BY_ID[b.id].maxLevel;
  void TOWN_TILES;
}
export function trialMaxResidents(st: GameState): void {
  assertTrial(st, '居民满级');
  for (const r of RESIDENTS) {
    const rs = st.residents[r.id];
    rs.present = true; rs.level = MAX_RESIDENT_LEVEL; rs.trust = 100;
  }
}
export function trialMaxAll(st: GameState): void {
  assertTrial(st, '全部满级');
  trialMaxPlots(st); trialMaxBuildings(st); trialMaxResidents(st);
  st.pop = Math.max(st.pop, 80); st.morale = 100; st.fame = Math.max(st.fame, 200); st.learning = Math.max(st.learning, 1000);
  trialMaintain(st);
}
/** 章节全部解锁：可直接跳到任意章节（含尾声） */
export function trialSetChapter(st: GameState, ch: number): void {
  assertTrial(st, '章节跳转');
  st.chapter = Math.max(0, Math.min(CHAPTERS.length, ch));
  if (st.chapter >= CHAPTERS.length) st.chapterStage = 'done';
  else { enterChapter(st); st.chapterStage = 'play'; }
  for (const r of RESIDENTS) if (r.arrive <= st.chapter) st.residents[r.id].present = true;
}
export function trialTriggerEvent(st: GameState, id: string): boolean {
  assertTrial(st, '触发事件');
  return !!triggerEvent(st, id);
}
export function trialSetFestivalDate(st: GameState, date: { y: number; m: number; d: number } | null): void {
  assertTrial(st, '节庆日期');
  st.trial!.festivalDate = date;
}
