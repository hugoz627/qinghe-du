// 节庆框架：节日 = 日期规则 + 分阶段玩法 + 收藏。真实日期驱动，与游戏内季节互不影响。
import { COLLECT_NAMES } from '../data/goods';
import { dateFromDayNumber, dayNumber, fromLunar, toLunar, type YMD } from '../lunar';
import type { PlaySpec, PlayResult } from '../play';
import { addItem, addLog } from '../state';
import type { GameState } from '../types';
import { grantCollect } from '../effects';

export interface Reward { coin?: number; items?: Record<string, number>; morale?: number; fame?: number; learning?: number; collect?: string }

export interface FestivalStage {
  id: string;
  name: string;
  /** 给玩家看的日期说明，如"腊月廿三" */
  when: string;
  desc: string;
  /** 本阶段开放的第一天（公历）。开放后一直可做，直到节日结束 */
  start(year: number): YMD;
  play(st: GameState, year: number): PlaySpec;
  /** 小玩法按成绩给奖励；剧情型阶段的奖励写在选项里，这里可只给一份基础奖励 */
  reward?(r: { score: number; max: number }): Reward[];
  base?: Reward;
}
export interface FestivalDef {
  id: string;
  name: string;
  tagline: string;
  decor: 'spring' | 'qingming' | 'duanwu' | 'zhongqiu';
  /** year = 节日所属年（春节是正月所在的公历年；其他是节日当年） */
  window(year: number): { start: YMD; end: YMD };
  stages: FestivalStage[];
  collection: { id: string; name: string; desc: string }[];
}

const REGISTRY: FestivalDef[] = [];
export function registerFestival(def: FestivalDef): void {
  if (REGISTRY.some((d) => d.id === def.id)) return;
  REGISTRY.push(def);
  for (const c of def.collection) COLLECT_NAMES[c.id] = c.name;
}
export const festivals = (): FestivalDef[] => REGISTRY;
export const festivalById = (id: string): FestivalDef | undefined => REGISTRY.find((d) => d.id === id);

export const dn = (d: YMD): number => dayNumber(d.y, d.m, d.d);
export const ymdText = (d: YMD): string => `${d.y} 年 ${d.m} 月 ${d.d} 日`;

/** 今天的公历日期。体验模式可被覆盖；正式局只认真实时钟 */
export function todayYMD(st: GameState, nowMs: number): YMD {
  if (st.mode === 'trial' && st.trial?.festivalDate) return st.trial.festivalDate;
  const d = new Date(nowMs);
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

/** 今天属于哪一年的该节日；不在节期内返回 null */
export function festivalYearOn(def: FestivalDef, today: YMD): number | null {
  const n = dn(today);
  for (let y = today.y - 1; y <= today.y + 1; y++) {
    let w: { start: YMD; end: YMD };
    try { w = def.window(y); } catch { continue; }
    if (n >= dn(w.start) && n <= dn(w.end)) return y;
  }
  return null;
}
export function stageKey(fid: string, year: number, stageId: string): string { return `${fid}:${year}:${stageId}`; }

export type StageStatus = 'locked' | 'open' | 'done';
export interface StageView { stage: FestivalStage; status: StageStatus; startsOn: YMD }
export interface FestivalView { def: FestivalDef; year: number; start: YMD; end: YMD; stages: StageView[]; daysLeft: number }

export function festivalView(st: GameState, def: FestivalDef, year: number, today: YMD): FestivalView {
  const w = def.window(year);
  const n = dn(today);
  const stages = def.stages.map((stage): StageView => {
    const startsOn = stage.start(year);
    const done = st.festival.done[stageKey(def.id, year, stage.id)] !== undefined;
    return { stage, startsOn, status: done ? 'done' : n >= dn(startsOn) ? 'open' : 'locked' };
  });
  return { def, year, start: w.start, end: w.end, stages, daysLeft: dn(w.end) - n };
}
export function activeFestivals(st: GameState, today: YMD): FestivalView[] {
  const out: FestivalView[] = [];
  for (const def of REGISTRY) {
    const y = festivalYearOn(def, today);
    if (y !== null) out.push(festivalView(st, def, y, today));
  }
  return out;
}
/** 下一个将要开始的节日 */
export function nextFestival(today: YMD): { def: FestivalDef; year: number; start: YMD; inDays: number } | null {
  const n = dn(today);
  let best: { def: FestivalDef; year: number; start: YMD; inDays: number } | null = null;
  for (const def of REGISTRY) {
    for (let y = today.y; y <= today.y + 2; y++) {
      let w: { start: YMD; end: YMD };
      try { w = def.window(y); } catch { continue; }
      const s = dn(w.start);
      if (s > n && (!best || s - n < best.inDays)) best = { def, year: y, start: w.start, inDays: s - n };
    }
  }
  return best;
}

function scaleReward(r: Reward, f: number): Reward {
  return {
    coin: r.coin ? Math.max(1, Math.round(r.coin * f)) : undefined,
    morale: r.morale ? Math.max(1, Math.round(r.morale * f)) : undefined,
    fame: r.fame ? Math.max(0, Math.round(r.fame * f)) : undefined,
    learning: r.learning ? Math.round(r.learning * f) : undefined,
  };
}
export function applyReward(st: GameState, r: Reward): string[] {
  const lines: string[] = [];
  if (r.coin) { st.coin += r.coin; lines.push(`钱 +${r.coin}`); }
  if (r.morale) { st.morale = Math.max(0, Math.min(100, st.morale + r.morale)); lines.push(`民心 +${r.morale}`); }
  if (r.fame) { st.fame += r.fame; lines.push(`声望 +${r.fame}`); }
  if (r.learning) { st.learning += r.learning; lines.push(`学识 +${r.learning}`); }
  if (r.items) for (const [k, v] of Object.entries(r.items)) { addItem(st, k, v); lines.push(`${COLLECT_NAMES[k] ?? k} ×${v}`); }
  return lines;
}

/**
 * 完成一个阶段：记录"节日-年份-阶段"，发奖。
 * 同一年同一阶段只能完成一次；收藏品终身只发一次，已拥有时改发缩减的"年例"。
 */
export function completeStage(st: GameState, def: FestivalDef, year: number, stage: FestivalStage, result: { score: number; max: number } | null): string {
  const key = stageKey(def.id, year, stage.id);
  if (st.festival.done[key] !== undefined) return '这一年的这件事已经做过了。';
  st.festival.done[key] = st.day;
  const years = (st.festival.years[def.id] ??= []);
  const firstThisYear = !years.includes(year);
  if (firstThisYear) years.push(year);
  const rewards: Reward[] = [];
  if (stage.base) rewards.push(stage.base);
  if (stage.reward && result) rewards.push(...stage.reward(result));
  const lines: string[] = [];
  for (const r of rewards) {
    if (r.collect) {
      if (grantCollect(st, r.collect)) { lines.push(`收藏：${COLLECT_NAMES[r.collect] ?? r.collect}`); lines.push(...applyReward(st, r)); }
      else { lines.push(`「${COLLECT_NAMES[r.collect] ?? r.collect}」已经收藏过，这回只领年例`); lines.push(...applyReward(st, scaleReward(r, 0.4))); }
    } else lines.push(...applyReward(st, r));
  }
  if (firstThisYear) lines.push(`岁时簿盖上了 ${year} 年的${def.name}章`);
  addLog(st, `${def.name}·${stage.name}：完成。`);
  return lines.join('；');
}

export function festivalStartDate(def: FestivalDef, year: number, stageId?: string): YMD {
  if (stageId) { const s = def.stages.find((x) => x.id === stageId); if (s) return s.start(year); }
  return def.window(year).start;
}
export function addDays(d: YMD, n: number): YMD { return dateFromDayNumber(dn(d) + n); }
export function lunarOn(d: YMD) { return toLunar(d.y, d.m, d.d); }
export { fromLunar };
export type { PlayResult };
