import { ERA_NAME } from './brand';

export const DAYS_PER_SEASON = 24;
export const SEASONS_PER_YEAR = 4;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS_PER_YEAR;
export const SEASON_NAMES = ['春', '夏', '秋', '冬'] as const;
/** 开局为景和十三年 */
export const START_ERA_YEAR = 13;

export interface GameDate { year: number; season: number; dayOfSeason: number; dayOfYear: number }

/** day 从 0 开始计：0 = 第 1 年春 1 日 */
export function dateOf(day: number): GameDate {
  const year = Math.floor(day / DAYS_PER_YEAR);
  const dayOfYear = day % DAYS_PER_YEAR;
  return { year, season: Math.floor(dayOfYear / DAYS_PER_SEASON), dayOfSeason: (dayOfYear % DAYS_PER_SEASON) + 1, dayOfYear };
}
export function dayFrom(year: number, season: number, dayOfSeason: number): number {
  return year * DAYS_PER_YEAR + season * DAYS_PER_SEASON + (dayOfSeason - 1);
}
const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四'];
export function eraYearName(year: number): string { return `${ERA_NAME}${cnNum(START_ERA_YEAR + year)}年`; }
function cnNum(n: number): string {
  if (n <= 24) return CN[n];
  const t = Math.floor(n / 10), o = n % 10;
  return (t > 1 ? CN[t] : '') + '十' + (o ? CN[o] : '');
}
export function dayText(day: number): string {
  const d = dateOf(day);
  return `${eraYearName(d.year)}${SEASON_NAMES[d.season]}${CN[d.dayOfSeason]}日`;
}
export function shortDayText(day: number): string {
  const d = dateOf(day);
  return `${SEASON_NAMES[d.season]}${d.dayOfSeason}日`;
}
