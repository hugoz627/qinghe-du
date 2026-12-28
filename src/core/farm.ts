import { dateOf } from './calendar';
import { CROP_BY_ID, CROPS } from './data/goods';
import { FARM_COLS, FARM_ROWS } from './data/buildings';
import { addItem, addLog, buildingLevel, clamp, clearedPlots, itemCount, takeItem } from './state';
import { farmers } from './residents';
import { skillOf } from './residents';
import type { GameState, Plot } from './types';

export function reclaimCost(st: GameState): number { return 8 + 2 * clearedPlots(st); }
export function reclaim(st: GameState, i: number): boolean {
  const p = st.plots[i];
  if (!p || p.cleared) return false;
  const cost = reclaimCost(st);
  if (st.coin < cost) return false;
  st.coin -= cost;
  p.cleared = true;
  p.wet = false;
  // 开荒时偶有收获
  if (st.stats.built % 3 === 0) addItem(st, 'wood', 1);
  st.stats.built++;
  return true;
}
export function unlockedCrops(st: GameState): string[] { return CROPS.filter((c) => c.unlock <= st.chapter || st.mode === 'trial').map((c) => c.id); }
export function inSeason(st: GameState, cropId: string): boolean {
  return CROP_BY_ID[cropId].seasons.includes(dateOf(st.day).season);
}
export function canPlant(st: GameState, i: number, cropId: string): boolean {
  const p = st.plots[i]; const c = CROP_BY_ID[cropId];
  if (!p || !c || !p.cleared || p.crop) return false;
  if (!unlockedCrops(st).includes(cropId)) return false;
  if (!inSeason(st, cropId)) return false;
  return st.coin >= c.seed;
}
export function plant(st: GameState, i: number, cropId: string): boolean {
  if (!canPlant(st, i, cropId)) return false;
  const p = st.plots[i];
  st.coin -= CROP_BY_ID[cropId].seed;
  p.crop = cropId; p.growth = 0; p.ripeAnnounced = false; p.auto = cropId;
  return true;
}
export function plantAll(st: GameState, cropId: string): number {
  let n = 0;
  for (let i = 0; i < st.plots.length; i++) if (plant(st, i, cropId)) n++;
  return n;
}
export function water(st: GameState, i: number): boolean {
  const p = st.plots[i];
  if (!p || !p.cleared || p.wet) return false;
  p.wet = true;
  return true;
}
export function waterAll(st: GameState): number {
  let n = 0;
  for (let i = 0; i < st.plots.length; i++) if (st.plots[i].crop && water(st, i)) n++;
  return n;
}
export function fertilize(st: GameState, i: number): boolean {
  const p = st.plots[i];
  if (!p || !p.cleared || p.fert >= 100) return false;
  if (!takeItem(st, 'fert', 1)) return false;
  p.fert = clamp(p.fert + 25, 0, 100);
  return true;
}
export function fertilizeAll(st: GameState): number {
  let n = 0;
  for (let i = 0; i < st.plots.length; i++) if (st.plots[i].cleared && st.plots[i].crop && itemCount(st, 'fert') > 0 && fertilize(st, i)) n++;
  return n;
}
export function isRipe(p: Plot): boolean {
  return !!p.crop && p.growth >= CROP_BY_ID[p.crop].days;
}
export function rotationFactor(p: Plot, cropId: string): number {
  const fam = CROP_BY_ID[cropId].family;
  if (!p.prevFamily) return 1;
  if (p.prevFamily === fam) return 0.85;
  if (p.prevFamily === 'legume' && fam === 'grain') return 1.25;
  return 1.15;
}
export function farmBonus(st: GameState): number {
  let b = 0;
  for (const id of farmers(st)) b += 0.03 * skillOf(st, id, 'farm');
  return Math.min(0.5, b);
}
export function expectedYield(st: GameState, p: Plot, cropId: string): number {
  const c = CROP_BY_ID[cropId];
  const v = c.yield * (0.6 + 0.8 * p.fert / 100) * rotationFactor(p, cropId) * (1 + farmBonus(st));
  return Math.max(1, Math.floor(v));
}
export function harvest(st: GameState, i: number): number {
  const p = st.plots[i];
  if (!p || !p.crop || !isRipe(p)) return 0;
  const c = CROP_BY_ID[p.crop];
  const y = expectedYield(st, p, p.crop);
  const got = addItem(st, p.crop, y);
  if (got < y) addLog(st, `仓里放不下了，${y - got} 份${c.name}烂在了地里。`);
  st.stats.harvested += got;
  p.fert = clamp(p.fert - c.drain, 0, 100);
  p.prevFamily = c.family;
  p.crop = null; p.growth = 0;
  return got;
}
export function harvestAll(st: GameState): number {
  let n = 0;
  for (let i = 0; i < st.plots.length; i++) n += harvest(st, i);
  return n;
}

/** 渠灌覆盖：靠河一侧优先 */
export function plotRank(i: number): number { return (i % FARM_COLS) * FARM_ROWS + Math.floor(i / FARM_COLS); }
export function canalCoverage(st: GameState): number {
  const lv = buildingLevel(st, 'canal');
  let cov = lv * 6;
  if (st.weather === 'drought') cov = Math.floor(cov / 2);
  return cov;
}
export function isCanalWatered(st: GameState, i: number): boolean { return plotRank(i) < canalCoverage(st); }

/** 灌溉、生长的日结算（不含居民代劳） */
export function growPlots(st: GameState, offline: boolean): void {
  const season = dateOf(st.day).season;
  const rainy = st.weather === 'rain' || st.weather === 'storm' || st.weather === 'snow';
  st.plots.forEach((p, i) => {
    if (!p.cleared) return;
    const wetNow = p.wet || rainy || isCanalWatered(st, i);
    if (p.crop) {
      const c = CROP_BY_ID[p.crop];
      const inS = c.seasons.includes(season);
      if (!inS && !offline) { p.crop = null; p.growth = 0; addLog(st, `${c.name}没熬过换季，枯在了田里。`); }
      else if (inS && wetNow && p.growth < c.days) p.growth++;
    } else {
      p.fert = clamp(p.fert + 1, 0, 100);
    }
    p.wet = false;
  });
}

/** 铲除田里的作物（不退种子钱） */
export function clearCrop(st: GameState, i: number): boolean {
  const p = st.plots[i];
  if (!p || !p.crop) return false;
  p.crop = null; p.growth = 0; p.auto = undefined;
  return true;
}
