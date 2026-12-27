// 生成农历速查表（开发时运行一次；运行时代码只读表，不依赖 Intl）。
// 方法：用 Meeus《Astronomical Algorithms》的朔与太阳视黄经公式，按北京时间(UTC+8)
// 推算每年的朔日与中气，再按"冬至所在月为十一月、无中气之月为闰月"的规则排出月序。
// 校验：tests/lunar.test.ts 对照已公布的春节日期，并与 Node ICU 做交叉比对。
import { writeFileSync } from 'node:fs';

const rad = (d) => (d * Math.PI) / 180;
const sin = (d) => Math.sin(rad(d));
const deltaT = (year) => { const t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }; // 秒，2005-2050 近似

function newMoonJDE(k) {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T ** 3;
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4;
  const O = 124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3;
  jde +=
    -0.4072 * sin(Mp) + 0.17241 * E * sin(M) + 0.01608 * sin(2 * Mp) + 0.01039 * sin(2 * F) +
    0.00739 * E * sin(Mp - M) - 0.00514 * E * sin(Mp + M) + 0.00208 * E * E * sin(2 * M) -
    0.00111 * sin(Mp - 2 * F) - 0.00057 * sin(Mp + 2 * F) + 0.00056 * E * sin(2 * Mp + M) -
    0.00042 * sin(3 * Mp) + 0.00042 * E * sin(M + 2 * F) + 0.00038 * E * sin(M - 2 * F) -
    0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(O) - 0.00007 * sin(Mp + 2 * M) +
    0.00004 * sin(2 * Mp - 2 * F) + 0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F) +
    0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F) + 0.00003 * sin(Mp - M + 2 * F) -
    0.00002 * sin(Mp - M - 2 * F) - 0.00002 * sin(3 * Mp + M) + 0.00002 * sin(4 * Mp);
  // 行星摄动修正（Meeus 表 49.C 的主要项）
  const A = [
    299.77 + 0.107408 * k - 0.009173 * T * T, 251.88 + 0.016321 * k, 251.83 + 26.651886 * k,
    349.42 + 36.412478 * k, 84.66 + 18.206239 * k, 141.74 + 53.303771 * k, 207.14 + 2.453732 * k,
    154.84 + 7.30686 * k, 34.52 + 27.261239 * k, 207.19 + 0.121824 * k, 291.34 + 1.844379 * k,
    161.72 + 24.198154 * k, 239.56 + 25.513099 * k, 331.55 + 3.592518 * k,
  ];
  const c = [0.000325, 0.000165, 0.000164, 0.000126, 0.00011, 0.000062, 0.00006, 0.000056, 0.000047, 0.000042, 0.00004, 0.000037, 0.000035, 0.000023];
  for (let i = 0; i < 14; i++) jde += c[i] * sin(A[i]);
  return jde;
}
// 北京时间的"日序号"（整数，对应本地日期）
const jdeToLocalDay = (jde, year) => Math.floor(jde - deltaT(year) / 86400 + 0.5 + 8 / 24);
const dayToYMD = (jd) => { // JD 整数(本地日 0 点 = jd-0.5)... 用儒略日转公历
  const Z = jd; const a = Math.floor((Z - 1867216.25) / 36524.25); const A = Z + 1 + a - Math.floor(a / 4);
  const B = A + 1524; const C = Math.floor((B - 122.1) / 365.25); const D = Math.floor(365.25 * C);
  const E = Math.floor((B - D) / 30.6001);
  const day = B - D - Math.floor(30.6001 * E); const month = E < 14 ? E - 1 : E - 13; const year = month > 2 ? C - 4716 : C - 4715;
  return { year, month, day };
};
const ymdToJD = (y, m, d) => { // 本地日整数：与 jdeToLocalDay 同一口径
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100); const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + 0.5; // 以正午 JD 为日序
};

function sunLongitude(jde) {
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const om = 125.04 - 1934.136 * T;
  let lon = L0 + C - 0.00569 - 0.00478 * sin(om);
  lon = ((lon % 360) + 360) % 360;
  return lon;
}
// 求太阳黄经达到 target(度) 的 JDE，near 为初值
function solarTermJDE(target, near) {
  let t = near;
  for (let i = 0; i < 40; i++) {
    const lon = sunLongitude(t);
    let diff = target - lon; diff = ((diff + 540) % 360) - 180;
    t += diff / 0.9856;
    if (Math.abs(diff) < 1e-7) break;
  }
  return t;
}

const FIRST = 1990, LAST = 2100;
// 生成 y 年冬至到 y+1 年冬至间的月序，返回 {starts:[localDay...], names:[{m,leap}]}
function monthsBetweenSolstices(y) {
  const sol0 = solarTermJDE(270, ymdToJD(y, 12, 21) - 0.5 + deltaT(y) / 86400);
  const sol1 = solarTermJDE(270, ymdToJD(y + 1, 12, 21) - 0.5 + deltaT(y + 1) / 86400);
  const d0 = jdeToLocalDay(sol0, y), d1 = jdeToLocalDay(sol1, y + 1);
  // 收集朔日
  const kStart = Math.floor((sol0 - 2451550.09766) / 29.530588861) - 2;
  const news = [];
  for (let k = kStart; k < kStart + 20; k++) {
    const jde = newMoonJDE(k);
    news.push(jdeToLocalDay(jde, y));
  }
  let a = -1; // 包含 d0 的月初索引
  for (let i = 0; i < news.length - 1; i++) if (news[i] <= d0 && d0 < news[i + 1]) { a = i; break; }
  let b = -1;
  for (let i = a; i < news.length - 1; i++) if (news[i] <= d1 && d1 < news[i + 1]) { b = i; break; }
  const count = b - a; // 12 或 13
  // 中气日（本地日）：黄经 270,300,...,630
  const zq = [];
  for (let n = 0; n <= 12; n++) {
    const target = (270 + 30 * n) % 360;
    const near = sol0 + n * 30.4369;
    zq.push(jdeToLocalDay(solarTermJDE(target, near), y + (n >= 1 ? 0 : 0)));
  }
  const names = [];
  let m = 11; let leapDone = false;
  const starts = [];
  for (let i = a; i < b; i++) {
    starts.push(news[i]);
    const hasZq = zq.some((z) => news[i] <= z && z < news[i + 1]);
    if (i === a) { names.push({ m: 11, leap: false }); continue; }
    if (count === 13 && !leapDone && !hasZq) {
      names.push({ m, leap: true }); leapDone = true;
    } else {
      m = m === 12 ? 1 : m + 1; names.push({ m, leap: false });
    }
  }
  starts.push(news[b]);
  return { starts, names };
}

const rows = new Map();
for (let y = FIRST - 1; y <= LAST; y++) {
  const { starts, names } = monthsBetweenSolstices(y);
  // 本段含：y 年十一月(,十二月) 与 y+1 年正月~十月。y+1 年的月份
  const lens = starts.slice(1).map((s, i) => s - starts[i]);
  const entries = names.map((nm, i) => ({ ...nm, len: lens[i], start: starts[i] }));
  const ly = y + 1;
  const sel = entries.filter((e) => !(e.m >= 11 && !e.leap) || (e.m === 11 || e.m === 12) === false ? true : false);
  rows.set(ly, entries);
}
// 把相邻两段拼成完整农历年：y 年 = [y-1 段中的 11、12 月] 之后？ 实际上段 y 含 y+1 年正月至十月，十一、十二月在 段 y+1 的开头。
const out = [];
for (let y = FIRST; y <= LAST; y++) {
  const cur = rows.get(y); // 段 (y-1 冬至 → y 冬至)：含 y-1 的 11/12 月，及 y 年 1..10(含闰)
  const nxt = rows.get(y + 1);
  if (!cur || !nxt) continue;
  const months = [];
  for (const e of cur) if (e.m >= 1 && e.m <= 10 && !(e.m === 11 || e.m === 12)) months.push(e);
  // 闰十月之后若出现 闰十一/十二 则在 nxt 段开头，这里统一取 nxt 中 m=11/12(含闰) 且位于 nxt 段开头的月份
  for (const e of nxt) { if (e.m === 11 || e.m === 12) months.push(e); else break; }
  // 注意：cur 里 y-1 年的 11/12 月已被排除；闰月(如闰十一、闰十二)也在上面处理
  const leapMonth = months.find((e) => e.leap)?.m ?? 0;
  const ny = months[0]; // 必为正月
  if (ny.m !== 1 || ny.leap) throw new Error('bad ny ' + y);
  const ymd = dayToYMD(ny.start);
  let bits = 0; months.forEach((e, i) => { if (e.len === 30) bits |= 1 << i; });
  out.push({ y, key: ymd.month * 100 + ymd.day, leapMonth, bits, n: months.length });
}

const body = out.map(({ y, key, leapMonth, bits, n }) => `  [${key}, ${leapMonth}, ${bits}], // ${y}${n === 13 ? ' 闰' + leapMonth : ''}`).join('\n');
writeFileSync(new URL('../src/core/lunarTable.ts', import.meta.url),
`// 由 scripts/gen-lunar-table.mjs 生成，勿手改。
// 每项：[春节公历(月*100+日), 闰月(0 无), 月长位图(第 i 位=1 表示第 i 个月 30 天，含闰月，按时间顺序)]
export const LUNAR_FIRST_YEAR = ${FIRST};
export const LUNAR_LAST_YEAR = ${out[out.length - 1].y};
export const LUNAR_TABLE: ReadonlyArray<readonly [number, number, number]> = [
${body}
];
`);
console.log('ok', out.length, out.filter(o=>o.y>=2020&&o.y<=2036).map(o=>o.y+':'+o.key).join(' '));
