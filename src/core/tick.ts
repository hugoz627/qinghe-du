import { DAYS_PER_SEASON, dateOf } from './calendar';
import { checkChapter, enterChapter } from './chapters';
import { BUILDING_BY_ID } from './data/buildings';
import { CROP_BY_ID, CROPS, GOOD_BY_ID, goodName } from './data/goods';
import { RESIDENTS } from './data/residents';
import { autoResolveStale, dailyEvents, pushPending } from './events';
import { canPlant, expectedYield, farmBonus, fertilize, harvest, isRipe, plant, growPlots, rotationFactor } from './farm';
import { maybeNewOrder, updateShip } from './economy';
import { chance, hash01, randInt } from './rng';
import { farmers, residentAt, workFactor } from './residents';
import {
  adjacencyBonus, addItem, addLog, buildingLevel, clamp, foodNeed, foodStock, popCapacity, takeItem,
} from './state';
import type { GameState, Weather } from './types';

export const DAY_SECONDS = 30;
export const OFFLINE_SECONDS_PER_DAY = 600;
export const OFFLINE_MAX_DAYS = 36;

/** 外部模块（节庆、限时活动）注册的日结算钩子，避免循环依赖 */
export type DayHook = (st: GameState, offline: boolean) => void;
const hooks: DayHook[] = [];
export function registerDayHook(h: DayHook): void { if (!hooks.includes(h)) hooks.push(h); }

export function weatherFor(seed: number, day: number): Weather {
  const season = dateOf(day).season;
  const r = hash01(seed ^ 0x77aa, day);
  const table: [Weather, number][][] = [
    [['sunny', 0.45], ['cloudy', 0.2], ['rain', 0.35]],
    [['sunny', 0.45], ['cloudy', 0.12], ['rain', 0.25], ['storm', 0.08], ['drought', 0.1]],
    [['sunny', 0.45], ['cloudy', 0.25], ['rain', 0.25], ['storm', 0.05]],
    [['sunny', 0.3], ['cloudy', 0.3], ['snow', 0.4]],
  ];
  let acc = 0;
  for (const [w, p] of table[season]) { acc += p; if (r < acc) return w; }
  return 'sunny';
}
export const WEATHER_NAMES: Record<Weather, string> = { sunny: '晴', cloudy: '阴', rain: '雨', storm: '暴雨', drought: '旱', snow: '雪' };

export function isPaused(st: GameState): boolean {
  return st.chapterStage === 'intro' || st.chapterStage === 'opening' || st.chapterStage === 'finale';
}

/** 驱动层按真实时间调用；返回推进的天数 */
export function tickClock(st: GameState, dtSec: number, speed = 1): number {
  if (isPaused(st)) return 0;
  st.dayClock += dtSec * speed;
  let n = 0;
  while (st.dayClock >= DAY_SECONDS && n < 200) { st.dayClock -= DAY_SECONDS; advanceDay(st); n++; }
  return n;
}

/** 离线折算：每 600 秒 1 日，最多 36 日 */
export function offlineDays(elapsedSec: number): number {
  return clamp(Math.floor(elapsedSec / OFFLINE_SECONDS_PER_DAY), 0, OFFLINE_MAX_DAYS);
}
export function catchUp(st: GameState, elapsedSec: number): number {
  const n = isPaused(st) ? 0 : offlineDays(elapsedSec);
  for (let i = 0; i < n; i++) advanceDay(st, true);
  if (n > 0) addLog(st, `你不在的时候，渡口平静地过了 ${n} 日。`);
  return n;
}

function farmerWork(st: GameState): void {
  const ids = farmers(st);
  if (!ids.length) return;
  let cap = 0;
  for (const id of ids) cap += 2 + Math.floor(st.residents[id].level / 2);
  const season = dateOf(st.day);
  const left = DAYS_PER_SEASON - season.dayOfSeason + 1;
  const rainy = st.weather === 'rain' || st.weather === 'storm' || st.weather === 'snow';
  for (let i = 0; i < st.plots.length && cap > 0; i++) {
    const p = st.plots[i];
    if (!p.cleared) continue;
    if (p.crop && isRipe(p)) {
      if (harvest(st, i) > 0) cap--;
    }
    if (cap <= 0) break;
    if (!p.crop) {
      if (p.fert < 35 && (st.items.fert ?? 0) > 0 && fertilize(st, i)) cap -= 0.5;
      let best: string | null = null, bestScore = -1;
      for (const c of CROPS) {
        if (c.days > left || !canPlant(st, i, c.id)) continue;
        const score = (c.price * c.yield * rotationFactor(p, c.id) * (c.id === p.auto ? 1.15 : 1)) / (c.days + 3);
        if (score > bestScore) { bestScore = score; best = c.id; }
      }
      if (best && plant(st, i, best)) cap--;
    }
    if (p.crop && !p.wet && !rainy && !isRipe(p)) { p.wet = true; cap -= 0.5; }
  }
}

function workshops(st: GameState): void {
  st.buildings.forEach((b, i) => {
    if (!b || b.level <= 0) return;
    const def = BUILDING_BY_ID[b.id];
    if (!def.recipes) return;
    const worker = residentAt(st, b.id);
    if (!worker) return;
    const rec = def.recipes[b.recipe];
    if (!rec) return;
    const speed = (1 + 0.1 * (b.level - 1)) * workFactor(st, worker, 'craft') * (1 + adjacencyBonus(st, i, 'speed'));
    b.progress = Math.min(rec.days + speed, b.progress + speed);
    while (b.progress >= rec.days) {
      let ok = true;
      for (const [k, v] of Object.entries(rec.inputs)) if ((st.items[k] ?? 0) < v) ok = false;
      if (!ok) { b.progress = rec.days; break; }
      for (const [k, v] of Object.entries(rec.inputs)) takeItem(st, k, v);
      let out = rec.outN;
      if (chance(st, adjacencyBonus(st, i, 'output'))) out += rec.outN;
      const got = addItem(st, rec.out, out);
      st.stats.processed += got;
      b.progress -= rec.days;
      if (got < out) { addLog(st, `仓满了，${goodName(rec.out)}没处放。`); break; }
    }
  });
}

function gather(st: GameState): void {
  const shed = st.buildings.findIndex((b) => b && b.id === 'shed' && b.level > 0);
  if (shed < 0) return;
  const w = residentAt(st, 'shed');
  if (!w) return;
  const b = st.buildings[shed]!;
  const f = workFactor(st, w, 'craft');
  const roll = (x: number) => Math.floor(x) + (chance(st, x - Math.floor(x)) ? 1 : 0);
  addItem(st, 'wood', roll(1.0 * (0.6 + b.level * 0.5) * f));
  addItem(st, 'stone', roll(0.7 * (0.6 + b.level * 0.5) * f));
}

function population(st: GameState, offline: boolean): void {
  let need = foodNeed(st);
  const foods = Object.keys(st.items).filter((id) => GOOD_BY_ID[id]?.food).sort((a, b) => GOOD_BY_ID[a].price / GOOD_BY_ID[a].food! - GOOD_BY_ID[b].price / GOOD_BY_ID[b].food!);
  for (const id of foods) {
    const per = GOOD_BY_ID[id].food!;
    while (need > 0.001 && (st.items[id] ?? 0) > 0) { takeItem(st, id, 1); need -= per; }
    if (need <= 0.001) break;
  }
  if (need > 0.001) {
    st.starve++;
    st.morale = clamp(st.morale - 3, 0, 100);
    if (st.starve >= 3 && st.pop > 1 && chance(st, 0.3) && !offline) { st.pop--; addLog(st, '有一户人家饿得熬不住，收拾行李走了。'); }
  } else st.starve = 0;

  // 民心缓慢回到常态，社庙、相邻关系、学堂加成
  let drift = (55 - st.morale) * 0.01;
  st.buildings.forEach((b, i) => {
    if (b && b.id === 'house') drift += adjacencyBonus(st, i, 'morale');
    if (b && b.id === 'temple') drift += 0.12 * b.level;
  });
  if (st.starve === 0 && foodStock(st) >= st.pop * 3) drift += 0.2;
  st.morale = clamp(st.morale + drift, 0, 100);

  const cap = popCapacity(st);
  if (st.pop < cap && st.morale >= 40 && foodStock(st) >= st.pop * 2 && chance(st, 0.3 + Math.min(0.3, st.fame * 0.003))) {
    const n = Math.min(cap - st.pop, randInt(st, 1, 2));
    st.pop += n;
    if (!offline) addLog(st, `${n} 个人听说渡口有饭吃，迁来了。`);
  }
  if (st.morale < 25 && st.pop > 3 && chance(st, 0.05) && !offline) { st.pop--; addLog(st, '民心涣散，有人搬走了。'); }

  const tax = st.pop * (0.3 + 0.1 * buildingLevel(st, 'market') + 0.1 * buildingLevel(st, 'dock'));
  st.coin += Math.round(tax);
}

function schooling(st: GameState): void {
  const lv = buildingLevel(st, 'school');
  if (lv <= 0) return;
  const t = residentAt(st, 'school');
  st.learning += lv * (t ? 1 + workFactor(st, t, 'lore') * 0.5 : 0.4);
}

export function floodProtection(st: GameState): number {
  const lv = buildingLevel(st, 'weir');
  const site = st.flags['weir_high'] ? 0.7 : 1;
  let p = lv * 0.2 * site;
  const w = residentAt(st, 'weir');
  if (w) p += 0.03 * lv * workFactor(st, w, 'water');
  const keeper = Object.keys(st.residents).find((id) => st.residents[id].present && st.residents[id].post === 'canal');
  if (keeper) p += 0.02;
  return clamp(p, 0, 0.92);
}
function maybeFlood(st: GameState): void {
  if (st.chapter !== 1 || st.chapterStage !== 'play' || st.flags['flood_survived'] || st.flags['flood_pending']) return;
  const d = dateOf(st.day);
  const started = Number(st.flags['chapter_start'] ?? 0);
  if (!((d.season === 2 && d.dayOfSeason >= 12) || st.day - started >= 40)) return;
  const prot = floodProtection(st);
  const dmg = (1 - prot) * 0.8;
  let n = 0;
  for (const p of st.plots) if (p.cleared && p.crop && chance(st, dmg)) { p.crop = null; p.growth = 0; n++; }
  const moraleLoss = Math.round(14 * (1 - prot));
  st.morale = clamp(st.morale - moraleLoss, 0, 100);
  for (const p of st.plots) if (p.cleared) p.fert = clamp(p.fert + (prot > 0.3 ? 12 : 3), 0, 100);
  st.flags['flood_survived'] = true;
  const text = prot >= 0.6
    ? `夜里水头果然来了，浑黄的江水漫过河滩，拍在新修的堤堰上，碎成白沫。\n天亮时你去看，堰后的田基本完好，${n} 块田的苗被冲走。陆归舟站在堰上，一夜没有合眼。`
    : prot >= 0.25
      ? `大汛来得比往年凶。堰挡住了一部分，仍有水从低处漫了进来。\n田里 ${n} 块地的作物被冲走，民心不稳。陆归舟没有说话，只指了指堰下的缺口。`
      : `水头一夜涨了两丈。没有像样的堤堰，江水直接漫进了田里。\n${n} 块田的作物被冲走，人们站在高处看着，谁也没有出声。陆归舟蹲下去，捡起一把泥。`;
  pushPending(st, 'notice', 0, { title: '大汛', text });
  addLog(st, `大汛：${n} 块田受灾，防汛 ${Math.round(prot * 100)}%。`);
}

export function advanceDay(st: GameState, offline = false): void {
  st.day++;
  st.stats.daysPlayed++;
  const before = dateOf(st.day - 1), now = dateOf(st.day);
  st.weather = weatherFor(st.seed, st.day);
  st.weatherDay = st.day;
  if (before.season !== now.season && !offline) addLog(st, `换季了。`);
  farmerWork(st);
  growPlots(st, offline);
  workshops(st);
  gather(st);
  population(st, offline);
  schooling(st);
  if (st.morale >= 60) st.fame += 0.12;
  for (const id of Object.keys(st.residents)) {
    const r = st.residents[id];
    if (r.present && r.post) r.trust = clamp(r.trust + 0.35, 0, 100);
  }
  // 订单与行商
  st.orders = st.orders.filter((o) => {
    if (o.deadline < st.day) { if (!offline) addLog(st, `订单过期：${o.who} 要的${goodName(o.item)}没等到。`); return false; }
    return true;
  });
  if (chance(st, 0.35)) maybeNewOrder(st);
  updateShip(st);
  st.sold = {};
  st.priceMods = st.priceMods.filter((p) => p.until >= st.day);
  for (const h of hooks) h(st, offline);
  if (!offline) {
    maybeFlood(st);
    dailyEvents(st);
    autoResolveStale(st);
  }
  checkChapter(st);
  void CROP_BY_ID; void expectedYield; void farmBonus; void RESIDENTS; void enterChapter;
}
