// 农历换算：纯查表 + 整数运算，不依赖 Intl（小程序环境可能没有农历支持）。
// 表由 scripts/gen-lunar-table.mjs 按天文算法生成，范围见 LUNAR_FIRST_YEAR..LUNAR_LAST_YEAR。
import { LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, LUNAR_TABLE } from './lunarTable';

export interface YMD { y: number; m: number; d: number }
export interface LunarDate { year: number; month: number; day: number; leap: boolean }

/** 公历 → 日序号（1970-01-01 = 0），Howard Hinnant 算法 */
export function dayNumber(y: number, m: number, d: number): number {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
export function dateFromDayNumber(n: number): YMD {
  n += 719468;
  const era = Math.floor(n / 146097);
  const doe = n - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: y + (m <= 2 ? 1 : 0), m, d };
}

function entry(year: number) {
  if (year < LUNAR_FIRST_YEAR || year > LUNAR_LAST_YEAR) throw new RangeError(`农历年份超出范围：${year}`);
  const [ny, leapMonth, bits] = LUNAR_TABLE[year - LUNAR_FIRST_YEAR];
  const start = dayNumber(year, Math.floor(ny / 100), ny % 100);
  const count = leapMonth ? 13 : 12;
  const names: { month: number; leap: boolean }[] = [];
  for (let i = 1; i <= 12; i++) {
    names.push({ month: i, leap: false });
    if (i === leapMonth) names.push({ month: i, leap: true });
  }
  const lens: number[] = [];
  for (let i = 0; i < count; i++) lens.push(bits & (1 << i) ? 30 : 29);
  return { start, leapMonth, names, lens, count };
}

/** 该农历年春节（正月初一）的公历日期 */
export function springFestival(year: number): YMD {
  return dateFromDayNumber(entry(year).start);
}

export function lunarYearLength(year: number): number {
  return entry(year).lens.reduce((a, b) => a + b, 0);
}

/** 公历 → 农历 */
export function toLunar(y: number, m: number, d: number): LunarDate {
  const n = dayNumber(y, m, d);
  let year = y;
  if (n < entry(year).start) year -= 1;
  else if (year < LUNAR_LAST_YEAR && n >= entry(year + 1).start) year += 1;
  const e = entry(year);
  let off = n - e.start;
  for (let i = 0; i < e.count; i++) {
    if (off < e.lens[i]) return { year, month: e.names[i].month, day: off + 1, leap: e.names[i].leap };
    off -= e.lens[i];
  }
  throw new RangeError('农历换算失败');
}

/** 农历 → 公历 */
export function fromLunar(year: number, month: number, day: number, leap = false): YMD {
  const e = entry(year);
  let n = e.start;
  for (let i = 0; i < e.count; i++) {
    if (e.names[i].month === month && e.names[i].leap === leap) {
      if (day < 1 || day > e.lens[i]) throw new RangeError('农历日超出当月天数');
      return dateFromDayNumber(n + day - 1);
    }
    n += e.lens[i];
  }
  throw new RangeError('该年没有这个农历月');
}

export function lunarMonthLength(year: number, month: number, leap = false): number {
  const e = entry(year);
  for (let i = 0; i < e.count; i++) if (e.names[i].month === month && e.names[i].leap === leap) return e.lens[i];
  throw new RangeError('该年没有这个农历月');
}

const NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function lunarDayName(day: number): string {
  if (day === 10) return '初十';
  if (day === 20) return '二十';
  if (day === 30) return '三十';
  if (day < 10) return '初' + NUM[day];
  if (day < 20) return '十' + NUM[day - 10];
  return '廿' + NUM[day - 20];
}
export function lunarMonthName(month: number, leap = false): string {
  const n = month === 1 ? '正' : month === 11 ? '冬' : month === 12 ? '腊' : NUM[month] === '十' ? '十' : NUM[month];
  return (leap ? '闰' : '') + n + '月';
}
export function lunarText(l: LunarDate): string {
  return lunarMonthName(l.month, l.leap) + lunarDayName(l.day);
}

/** 清明（公历）：21 世纪通用公式 [Y×0.2422+4.81]−[Y/4]，已对 2000–2100 年核对 */
export function qingming(year: number): YMD {
  const yy = year % 100;
  return { y: year, m: 4, d: Math.floor(yy * 0.2422 + 4.81) - Math.floor(yy / 4) };
}
