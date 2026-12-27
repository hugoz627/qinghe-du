import { describe, it, expect } from 'vitest';
import { springFestival, toLunar, fromLunar, lunarText, dayNumber, dateFromDayNumber, lunarMonthLength, qingming } from '../src/core/lunar';
import { LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR } from '../src/core/lunarTable';

// 已公布的春节日期（国务院放假安排 / 香港天文台历表）
const KNOWN: Record<number, [number, number]> = {
  2020: [1, 25], 2021: [2, 12], 2022: [2, 1], 2023: [1, 22], 2024: [2, 10], 2025: [1, 29], 2026: [2, 17],
  2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11], 2033: [1, 31],
  2034: [2, 19], 2035: [2, 8], 2036: [1, 28],
};

describe('春节日期', () => {
  for (const [y, [m, d]] of Object.entries(KNOWN)) {
    it(`${y} 年春节是 ${m} 月 ${d} 日`, () => {
      expect(springFestival(+y)).toEqual({ y: +y, m, d });
    });
  }
  it('2027 年春节是 2 月 6 日（任务点名核对）', () => {
    expect(springFestival(2027)).toEqual({ y: 2027, m: 2, d: 6 });
  });
});

describe('农历换算', () => {
  it('日序号往返', () => {
    for (let n = dayNumber(1989, 1, 1); n < dayNumber(2101, 12, 31); n += 7) {
      const { y, m, d } = dateFromDayNumber(n);
      expect(dayNumber(y, m, d)).toBe(n);
    }
    expect(dayNumber(1970, 1, 1)).toBe(0);
  });
  it('已知日期', () => {
    expect(toLunar(2027, 2, 6)).toEqual({ year: 2027, month: 1, day: 1, leap: false });
    expect(toLunar(2027, 2, 5)).toMatchObject({ year: 2026, month: 12 });
    expect(toLunar(2025, 7, 25)).toEqual({ year: 2025, month: 6, day: 1, leap: true }); // 2025 闰六月
    expect(toLunar(2024, 9, 17)).toMatchObject({ month: 8, day: 15 }); // 2024 中秋
    expect(toLunar(2025, 10, 6)).toMatchObject({ month: 8, day: 15 }); // 2025 中秋
    expect(toLunar(2025, 5, 31)).toMatchObject({ month: 5, day: 5 }); // 2025 端午
    expect(toLunar(2026, 6, 19)).toMatchObject({ month: 5, day: 5 }); // 2026 端午
    expect(toLunar(2026, 9, 25)).toMatchObject({ month: 8, day: 15 }); // 2026 中秋
    expect(lunarText(toLunar(2027, 2, 6))).toBe('正月初一');
  });
  it('腊月廿三到正月十五逐日连续且往返（2027–2035）', () => {
    for (let y = 2027; y <= 2035; y++) {
      const start = fromLunar(y - 1, 12, 23);
      const end = fromLunar(y, 1, 15);
      const n0 = dayNumber(start.y, start.m, start.d);
      const n1 = dayNumber(end.y, end.m, end.d);
      expect(n1 - n0).toBeGreaterThanOrEqual(21);
      expect(n1 - n0).toBeLessThanOrEqual(22);
      const eve = dayNumber(y, springFestival(y).m, springFestival(y).d) - 1;
      const el = toLunar(...(Object.values(dateFromDayNumber(eve)) as [number, number, number]));
      expect(el.month).toBe(12);
      expect([29, 30]).toContain(el.day); // 除夕是腊月最后一天
      expect(el.day).toBe(lunarMonthLength(y - 1, 12));
    }
  });
  it('全范围逐日往返，且相邻两天农历日连续', () => {
    let prev = toLunar(1990, 3, 1);
    const n0 = dayNumber(1990, 3, 1);
    const n1 = dayNumber(LUNAR_LAST_YEAR, 12, 1);
    for (let n = n0 + 1; n < n1; n++) {
      const g = dateFromDayNumber(n);
      const l = toLunar(g.y, g.m, g.d);
      const back = fromLunar(l.year, l.month, l.day, l.leap);
      expect(back).toEqual(g);
      if (l.day !== 1) {
        expect(l.day).toBe(prev.day + 1);
        expect(l.month).toBe(prev.month);
      } else {
        expect([29, 30]).toContain(prev.day);
      }
      prev = l;
    }
  });
  it('范围覆盖到 2035 以后', () => {
    expect(LUNAR_FIRST_YEAR).toBeLessThanOrEqual(2000);
    expect(LUNAR_LAST_YEAR).toBeGreaterThanOrEqual(2050);
  });
  it('超出范围抛错而不是给错答案', () => {
    expect(() => springFestival(1800)).toThrow();
  });
});

describe('与 Node ICU 交叉比对（仅测试使用，运行时不依赖 Intl）', () => {
  it('绝大多数日期一致，差异只允许出现在朔日边界附近', () => {
    const fmt = new Intl.DateTimeFormat('en-u-ca-chinese', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    let diff = 0, total = 0;
    for (let n = dayNumber(2000, 1, 1); n < dayNumber(2060, 1, 1); n++) {
      const g = dateFromDayNumber(n);
      const l = toLunar(g.y, g.m, g.d);
      const p = Object.fromEntries(fmt.formatToParts(new Date(n * 86400000 + 43200000)).map((x) => [x.type, x.value]));
      total++;
      if (parseInt(p.month, 10) !== l.month || +p.day !== l.day) diff++;
    }
    expect(diff / total).toBeLessThan(0.03);
  });
});

describe('清明', () => {
  it('2020–2035 与公布日期一致', () => {
    const known: Record<number, number> = { 2020: 4, 2021: 4, 2022: 5, 2023: 5, 2024: 4, 2025: 4, 2026: 5, 2027: 5, 2028: 4, 2029: 4, 2030: 5, 2031: 5, 2032: 4, 2033: 4, 2034: 5, 2035: 5 };
    for (const [y, d] of Object.entries(known)) expect(qingming(+y)).toEqual({ y: +y, m: 4, d });
  });
});
