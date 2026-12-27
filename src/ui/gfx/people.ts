// 人物：七位居民的地图小人（行走/干活/歇息）与半身像，共用同一套造型。
// 单位坐标：脚底中心为原点，身高约 100，头半径 17（略 Q，但不是幼儿比例）。
import { INK, Pen, rgba, tau } from './pen';
import { GOLD, RED, WOOD } from './palette';

export type Pose = 'idle' | 'walk' | 'work' | 'rest';
export type Expr = 'calm' | 'smile' | 'stern' | 'sad';

interface Look {
  skin: [string, string]; hair: string; robe: [string, string]; trim: string; pants: string; age: number;
  style: 'bald' | 'elder' | 'buns' | 'band' | 'hat' | 'bun' | 'pony' | 'cap';
  long?: boolean; beard?: 'white' | 'grey' | 'stubble'; scar?: boolean; freckles?: boolean; prop: string;
}
export const LOOKS: Record<string, Look> = {
  tianbo: { skin: ['#e9c39a', '#c99a6c'], hair: '#e8e6e0', robe: ['#9a7a4e', '#7a5c38'], trim: '#c9a870', pants: '#6a5a44', age: 63, style: 'elder', beard: 'white', prop: 'hoe' },
  ashi: { skin: ['#f6d4b0', '#e0ab82'], hair: '#2b2220', robe: ['#8fc47a', '#5f9a52'], trim: '#f0e0a0', pants: '#e8dcc0', age: 14, style: 'buns', freckles: true, prop: 'basket' },
  hantie: { skin: ['#dba87c', '#b57e54'], hair: '#2e2824', robe: ['#6f7c8c', '#4c5866'], trim: '#c04a3a', pants: '#3e444e', age: 41, style: 'band', beard: 'stubble', scar: true, prop: 'hammer' },
  lugui: { skin: ['#d5a574', '#aa7a4c'], hair: '#8a8a88', robe: ['#4f7a8c', '#37596a'], trim: '#c8d8dc', pants: '#2f4048', age: 56, style: 'hat', beard: 'grey', prop: 'pole' },
  liu: { skin: ['#f6d8bc', '#e2b08c'], hair: '#2a2024', robe: ['#c4607a', '#984058'], trim: '#f4d8a0', pants: '#7a3a4a', age: 37, style: 'bun', long: true, prop: 'jar' },
  qin: { skin: ['#f8dcc2', '#e4b690'], hair: '#2c2438', robe: ['#4aa0a0', '#2e7882'], trim: '#f2c14e', pants: '#2e5a64', age: 26, style: 'pony', long: true, prop: 'abacus' },
  shen: { skin: ['#f4d9bc', '#dcb390'], hair: '#241f2a', robe: ['#6c7fa6', '#4a5d86'], trim: '#e8e4f0', pants: '#4a5d86', age: 31, style: 'cap', long: true, prop: 'book' },
};

export interface FigOpts { pose: Pose; t: number; dir: number; expr?: Expr; prop?: boolean }

/** 地图小人。(x,y) 为脚底，h 为目标像素身高。 */
export function drawFigure(p: Pen, id: string, x: number, y: number, h: number, o: FigOpts): void {
  const look = LOOKS[id] ?? LOOKS.tianbo;
  const s = h / 100;
  const px = clampN(1.5 + s * 1.2, 1.6, 3.2); // 屏幕上的描边像素
  const U = px / s / 3;                       // 单位坐标里"标准 3"对应的线宽缩放
  p.shadow(x, y + 1, h * 0.26, 0.28);
  p.at(x, y, s, () => body(p, look, o, U));
}
/** 半身像：size 为像素边长（圆形头像或方形立绘） */
export function drawPortrait(p: Pen, id: string, x: number, y: number, size: number, expr: Expr = 'calm', t = 0): void {
  const look = LOOKS[id] ?? LOOKS.tianbo;
  const s = size / 66; // 头约占画面宽的 52%
  const U = 1 / s; // 屏幕上约 3px 描边
  p.at(x + size / 2, y + size * 0.46 + 80 * s, s, () => body(p, look, { pose: 'idle', t, dir: 1, expr, prop: false }, Math.max(0.5, U * 0.8), true));
}
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function limb(p: Pen, x1: number, y1: number, x2: number, y2: number, w: number, col: string, U: number): void {
  p.seg(x1, y1, x2, y2, INK, w + 6 * U); p.seg(x1, y1, x2, y2, col, w);
}

function body(p: Pen, L: Look, o: FigOpts, U: number, half = false): void {
  const { pose, t } = o;
  const walk = pose === 'walk', work = pose === 'work', rest = pose === 'rest';
  const ph = t * (walk ? 9 : work ? 6 : 1.6);
  const sw = walk ? Math.sin(ph) : 0;
  const bob = walk ? Math.abs(Math.sin(ph)) * -3.2 : rest ? 6 : Math.sin(ph) * 0.8;
  p.c.save();
  if (o.dir < 0) p.c.scale(-1, 1);
  const lw = (n: number) => n * U;
  // ---------- 腿 / 下摆
  if (!half) {
    if (rest) {
      p.rect(-17, -13, 34, 13, 6 * U, L.pants, INK, lw(3));
      p.oval(-12, -1, 8, 4, '#3a2c24', INK, lw(2.4)); p.oval(12, -1, 8, 4, '#3a2c24', INK, lw(2.4));
    } else if (L.long) {
      const sway = walk ? sw * 5 : 0;
      p.path(`M-15 ${-34 + bob} Q-19 -14 ${-17 + sway} -2 H${17 + sway} Q19 -14 15 ${-34 + bob} Z`, p.vgrad(-34, 34, L.robe[0], L.robe[1]), INK, lw(3));
      p.seg(-15 + sway * 0.3, -6, 15 + sway * 0.3, -6, L.trim, lw(2));
      if (walk) { p.oval(-8 + sw * 6, -1.5, 6, 3.4, '#4a3a30', INK, lw(2)); p.oval(8 - sw * 6, -1.5, 6, 3.4, '#4a3a30', INK, lw(2)); }
    } else {
      limb(p, -6, -30 + bob, -6 + sw * 9, -4, 9, L.pants, U); limb(p, 6, -30 + bob, 6 - sw * 9, -4, 9, L.pants, U);
      p.oval(-6 + sw * 9, -2, 7, 3.6, '#3a2c24', INK, lw(2.2)); p.oval(6 - sw * 9, -2, 7, 3.6, '#3a2c24', INK, lw(2.2));
    }
  }
  const by = bob + (rest ? 0 : 0);
  // ---------- 背后的物件（竹篓、斗笠）
  if (L.prop === 'basket' && !half) { p.path(`M-20 ${-58 + by} Q-30 -40 -22 ${-30 + by} H-8 L-8 ${-58 + by} Z`, p.vgrad(-58, 28, '#d9b26a', '#a67c3a'), INK, lw(2.6)); p.seg(-22, -50 + by, -9, -50 + by, '#8a6226', lw(1.4)); p.seg(-22, -42 + by, -9, -42 + by, '#8a6226', lw(1.4)); }
  // ---------- 躯干
  const tor = `M-16 ${-62 + by} Q-19 ${-44 + by} -16 ${-28 + by} H16 Q19 ${-44 + by} 16 ${-62 + by} Q0 ${-68 + by} -16 ${-62 + by} Z`;
  p.path(tor, p.vgrad(-66 + by, 40, L.robe[0], L.robe[1]), INK, lw(3));
  // 交领
  p.path(`M-8 ${-65 + by} L2 ${-44 + by} L10 ${-65 + by}`, undefined, L.trim, lw(3.4));
  p.path(`M-8 ${-65 + by} L2 ${-44 + by} L10 ${-65 + by}`, undefined, INK, lw(1.3));
  p.seg(-16, -32 + by, 16, -32 + by, L.trim, lw(3.6)); p.seg(-16, -32 + by, 16, -32 + by, INK, lw(1.2));
  p.seg(-12, -58 + by, -12, -38 + by, 'rgba(255,255,255,0.35)', lw(2.4)); // 高光
  // ---------- 手臂与手持物
  const armA = work ? Math.sin(ph) : walk ? sw : Math.sin(ph) * 0.15;
  const hand = (hx: number, hy: number) => p.circle(hx, hy, 5.2, L.skin[0], INK, lw(2.2));
  const armL = { x: -17, y: -58 + by }, armR = { x: 17, y: -58 + by };
  // 左臂（远侧）
  const lx = -22 - armA * 3, ly = -38 + by + armA * 4;
  limb(p, armL.x, armL.y, lx, ly, 8.5, L.robe[1], U); hand(lx, ly + 1);
  // 右臂：持物
  let rx = 23 + (work ? Math.cos(ph) * 3 : -armA * 3), ry = -38 + by + (work ? -Math.abs(Math.sin(ph)) * 16 : armA * 4);
  if (o.prop === false) { rx = 22; ry = -36 + by; }
  limb(p, armR.x, armR.y, rx, ry, 8.5, L.robe[0], U);
  if (o.prop !== false && !half) prop(p, L, rx, ry, ph, work, walk, lw, U);
  hand(rx, ry + 1);
  // ---------- 头
  const hy = -80 + by;
  head(p, L, o, hy, lw, U);
  p.c.restore();
}

function prop(p: Pen, L: Look, hx: number, hy: number, ph: number, work: boolean, walk: boolean, lw: (n: number) => number, U: number): void {
  const swing = work ? Math.sin(ph) : 0;
  switch (L.prop) {
    case 'hoe': { // 锄头：扛在肩上/干活时挥下
      const a = work ? -0.9 + swing * 0.8 : -0.35;
      p.at(hx, hy, 1, () => { p.c.rotate(a); p.seg(0, 14, 2, -46, INK, lw(3) + 5 * U); p.seg(0, 14, 2, -46, WOOD.mid, lw(3)); p.path('M-1 -46 L-14 -46 L-12 -38 L2 -40 Z', p.vgrad(-46, 8, '#cfd3d6', '#8a9096'), INK, lw(2.2)); });
      break;
    }
    case 'hammer': {
      const a = work ? -1.1 + swing * 1.0 : -0.5;
      p.at(hx, hy, 1, () => { p.c.rotate(a); p.seg(0, 8, 0, -34, INK, lw(3) + 5 * U); p.seg(0, 8, 0, -34, WOOD.mid, lw(3)); p.rect(-10, -42, 20, 11, 2, p.vgrad(-42, 11, '#aab0b8', '#6c7480'), INK, lw(2.4)); });
      break;
    }
    case 'pole': {
      const a = work ? -0.2 + swing * 0.25 : walk ? -0.15 : -0.05;
      p.at(hx, hy, 1, () => { p.c.rotate(a); p.seg(0, 40, 0, -74, INK, lw(3) + 5 * U); p.seg(0, 40, 0, -74, '#c8b078', lw(3)); p.seg(0, 16, 0, 13, '#8a6a3a', lw(3.4)); p.seg(0, -30, 0, -33, '#8a6a3a', lw(3.4)); });
      break;
    }
    case 'jar': {
      p.at(hx + 2, hy - 10, 1, () => { p.path('M-9 -6 Q-13 8 -7 16 H7 Q13 8 9 -6 Q4 -10 -4 -10 Z', p.vgrad(-10, 26, '#b8743a', '#7a4222'), INK, lw(2.6)); p.rect(-6, -14, 12, 6, 2, RED.mid, INK, lw(2)); p.seg(-8, 2, 8, 2, '#e8c890', lw(1.6)); });
      break;
    }
    case 'abacus': {
      p.at(hx + 3, hy - 8, 1, () => { p.rect(-12, -7, 24, 15, 2, WOOD.mid, INK, lw(2.4)); for (const x of [-7, -2, 3, 8]) { p.seg(x, -6, x, 7, INK, lw(1)); p.circle(x, -2, 2, GOLD.mid, INK, lw(1.2)); p.circle(x, 3, 2, GOLD.mid, INK, lw(1.2)); } });
      break;
    }
    case 'book': {
      p.at(hx + 2, hy - 6, 1, () => { p.rect(-9, -12, 18, 22, 2, '#5a78a8', INK, lw(2.4)); p.rect(-7, -10, 14, 18, 1, '#f6ecd0'); p.seg(-3, -6, 3, -6, '#8a7a5a', lw(1)); p.seg(-3, -2, 3, -2, '#8a7a5a', lw(1)); });
      break;
    }
    case 'basket': {
      p.at(hx, hy, 1, () => { p.path('M-8 -2 Q-10 8 -5 10 H5 Q10 8 8 -2 Z', p.vgrad(-2, 12, '#e0bc72', '#a8803c'), INK, lw(2.2)); p.circle(-3, -4, 3, '#7bc058', INK, lw(1.4)); p.circle(3, -5, 3, '#f08a8a', INK, lw(1.4)); });
      break;
    }
  }
}

function head(p: Pen, L: Look, o: FigOpts, hy: number, lw: (n: number) => number, U: number): void {
  const expr = o.expr ?? 'calm';
  const young = L.age < 20;
  const R = young ? 18 : 17;
  // 后发
  if (L.style === 'buns') { p.circle(-17, hy - 12, 8.5, L.hair, INK, lw(2.8)); p.circle(17, hy - 12, 8.5, L.hair, INK, lw(2.8)); p.circle(-17, hy - 12, 3, RED.mid, INK, lw(1.2)); p.circle(17, hy - 12, 3, RED.mid, INK, lw(1.2)); }
  if (L.style === 'pony') { p.path(`M-10 ${hy - 14} Q-30 ${hy + 4} -22 ${hy + 28} Q-16 ${hy + 18} -10 ${hy + 4} Z`, L.hair, INK, lw(2.8)); }
  if (L.style === 'bun') { p.circle(0, hy - 22, 8, L.hair, INK, lw(2.8)); p.seg(-7, hy - 22, 8, hy - 21, GOLD.mid, lw(2.2)); }
  if (L.style === 'cap') { p.path(`M-14 ${hy - 6} Q-19 ${hy + 16} -11 ${hy + 24} L-8 ${hy + 6} Z`, L.hair, INK, lw(2.6)); }
  if (L.style === 'elder') { p.path(`M-16 ${hy - 4} Q-20 ${hy + 12} -13 ${hy + 16} L-10 ${hy} Z`, L.hair, INK, lw(2.4)); p.path(`M16 ${hy - 4} Q20 ${hy + 12} 13 ${hy + 16} L10 ${hy} Z`, L.hair, INK, lw(2.4)); }
  // 耳
  p.oval(-R + 1, hy + 2, 3.6, 5, L.skin[1], INK, lw(2)); p.oval(R - 1, hy + 2, 3.6, 5, L.skin[1], INK, lw(2));
  // 脸
  p.oval(0, hy, R, R * 1.02, p.vgrad(hy - R, R * 2, L.skin[0], L.skin[1]), INK, lw(3));
  p.oval(-6, hy - 7, 6, 3.2, 'rgba(255,255,255,0.28)', undefined, 0, -0.4);
  // 腮红 / 雀斑 / 皱纹 / 疤
  if (young || L.age < 40) { p.oval(-9.5, hy + 6, 3.6, 2.3, 'rgba(240,120,110,0.38)'); p.oval(9.5, hy + 6, 3.6, 2.3, 'rgba(240,120,110,0.38)'); }
  if (L.freckles) for (const [dx, dy] of [[-10, 5], [-7, 7], [10, 5], [7, 7]]) p.circle(dx, hy + dy, 0.9, '#b87850');
  // 发
  hair(p, L, hy, R, lw, U);
  // 眼
  const eyeY = hy + 1, ex = 6.8, ey = L.age > 50 ? 2.2 : young ? 3.8 : 3.1;
  if (expr === 'smile') { p.path(`M${-ex - 3} ${eyeY + 1} Q${-ex} ${eyeY - 3} ${-ex + 3} ${eyeY + 1}`, undefined, INK, lw(2.6)); p.path(`M${ex - 3} ${eyeY + 1} Q${ex} ${eyeY - 3} ${ex + 3} ${eyeY + 1}`, undefined, INK, lw(2.6)); }
  else {
    for (const sx of [-1, 1]) {
      p.oval(sx * ex, eyeY, 2.7, ey, '#2a1e1a'); p.circle(sx * ex + 0.8, eyeY - 1.2, 0.95, '#fff');
      if (L.age > 40) p.path(`M${sx * ex - 3.4} ${eyeY - ey - 0.4} Q${sx * ex} ${eyeY - ey - 1.6} ${sx * ex + 3.4} ${eyeY - ey - 0.4}`, undefined, INK, lw(1.2));
    }
  }
  // 眉
  const bw = L.age > 40 ? lw(3.2) : lw(2.4);
  const lift = expr === 'sad' ? 2.5 : expr === 'stern' ? -2.2 : 0;
  p.seg(-ex - 4, eyeY - 7 + (expr === 'sad' ? lift : 0) - (expr === 'stern' ? lift : 0) * -1 * 0, -ex + 3.6, eyeY - 7.2 + lift, L.age > 50 ? '#d8d8d4' : L.hair === '#e8e6e0' ? '#c8c8c4' : L.hair, bw);
  p.seg(ex - 3.6, eyeY - 7.2 + lift, ex + 4, eyeY - 7 + (expr === 'sad' ? lift : 0), L.age > 50 ? '#d8d8d4' : L.hair === '#e8e6e0' ? '#c8c8c4' : L.hair, bw);
  // 鼻、嘴
  p.path(`M0 ${hy + 3} Q2.2 ${hy + 6} 0 ${hy + 7}`, undefined, 'rgba(120,70,50,0.7)', lw(1.5));
  const my = hy + 11.5;
  if (expr === 'smile') p.path(`M-4.2 ${my - 1} Q0 ${my + 4.5} 4.2 ${my - 1}`, undefined, '#8a3a30', lw(2));
  else if (expr === 'stern') p.seg(-3.6, my + 0.5, 3.6, my + 0.5, '#7a3a30', lw(2.2));
  else if (expr === 'sad') p.path(`M-3.6 ${my + 1.6} Q0 ${my - 1.6} 3.6 ${my + 1.6}`, undefined, '#7a3a30', lw(2));
  else p.path(`M-3.4 ${my} Q0 ${my + 2.2} 3.4 ${my}`, undefined, '#8a3a30', lw(1.9));
  if (L.age > 45) { p.path(`M-13 ${hy + 6} Q-11 ${hy + 9} -9 ${hy + 8}`, undefined, 'rgba(110,70,50,0.55)', lw(1.2)); p.path(`M13 ${hy + 6} Q11 ${hy + 9} 9 ${hy + 8}`, undefined, 'rgba(110,70,50,0.55)', lw(1.2)); }
  if (L.scar) { p.seg(7, hy - 6, 13, hy + 10, 'rgba(160,60,50,0.9)', lw(2)); p.seg(8.5, hy - 1, 11.5, hy, 'rgba(250,220,210,0.9)', lw(1)); }
  if (L.beard) {
    const bc = L.beard === 'white' ? '#f2f0ea' : L.beard === 'grey' ? '#b8b8b4' : 'rgba(60,50,44,0.55)';
    if (L.beard === 'stubble') p.path(`M-13 ${hy + 8} Q0 ${hy + 24} 13 ${hy + 8} Q8 ${hy + 14} 0 ${hy + 14} Q-8 ${hy + 14} -13 ${hy + 8} Z`, bc);
    else p.path(`M-12 ${hy + 8} Q-13 ${hy + 28} 0 ${hy + 34} Q13 ${hy + 28} 12 ${hy + 8} Q7 ${hy + 17} 0 ${hy + 15} Q-7 ${hy + 17} -12 ${hy + 8} Z`, bc, INK, lw(2.4));
  }
  // 头饰
  headwear(p, L, hy, R, lw, U);
  void tau; void rgba;
}
function hair(p: Pen, L: Look, hy: number, R: number, lw: (n: number) => number, _U: number): void {
  const c = L.hair;
  if (L.style === 'hat') { p.path(`M-${R} ${hy - 4} Q0 ${hy - R - 6} ${R} ${hy - 4} Q0 ${hy - 9} -${R} ${hy - 4} Z`, c, INK, lw(2.4)); return; }
  p.path(`M-${R + 0.5} ${hy - 1} Q-${R + 2} ${hy - R - 4} 0 ${hy - R - 3} Q${R + 2} ${hy - R - 4} ${R + 0.5} ${hy - 1} Q${R * 0.55} ${hy - 9} 0 ${hy - 8} Q-${R * 0.55} ${hy - 9} -${R + 0.5} ${hy - 1} Z`, c, INK, lw(3));
  p.seg(-6, hy - R + 1, 4, hy - R + 1.5, 'rgba(255,255,255,0.35)', lw(2));
  if (L.style === 'buns') p.path(`M-9 ${hy - 11} Q-2 ${hy - 6} 4 ${hy - 11}`, undefined, INK, lw(1.4));
}
function headwear(p: Pen, L: Look, hy: number, R: number, lw: (n: number) => number, _U: number): void {
  if (L.style === 'hat') { // 竹笠
    p.path(`M-30 ${hy - 6} Q0 ${hy - 34} 30 ${hy - 6} Q0 ${hy - 12} -30 ${hy - 6} Z`, p.vgrad(hy - 28, 22, '#efd690', '#c9a458'), INK, lw(3));
    for (let i = -2; i <= 2; i++) p.seg(i * 8, hy - 11, i * 4.4, hy - 25, 'rgba(120,80,30,0.45)', lw(1.2));
    p.seg(-9, hy - 8, -9, hy + 12, '#8a6a3a', lw(1.4)); p.seg(9, hy - 8, 9, hy + 12, '#8a6a3a', lw(1.4));
  } else if (L.style === 'band') {
    p.path(`M-${R} ${hy - 6} Q0 ${hy - 11} ${R} ${hy - 6} L${R} ${hy - 1} Q0 ${hy - 6} -${R} ${hy - 1} Z`, RED.mid, INK, lw(2.4));
    p.path(`M${R - 2} ${hy - 4} L${R + 10} ${hy + 4} L${R + 6} ${hy - 6}`, RED.mid, INK, lw(2));
  } else if (L.style === 'cap') { // 方巾
    p.path(`M-14 ${hy - 11} L-11 ${hy - 29} H11 L14 ${hy - 11} Q0 ${hy - 16} -14 ${hy - 11} Z`, p.vgrad(hy - 29, 18, '#4a5d86', '#2f3d5e'), INK, lw(2.8));
    p.seg(-13, hy - 12, 13, hy - 12, '#e8e4f0', lw(1.6));
  } else if (L.style === 'bun') {
    p.seg(-4, hy - 29, 8, hy - 21, '#e8c060', lw(2.4)); p.circle(8, hy - 21, 2, RED.mid, INK, lw(1));
  } else if (L.style === 'pony') {
    p.circle(-9, hy - 13, 3.2, GOLD.mid, INK, lw(1.4));
  } else if (L.style === 'elder') { // 头巾
    p.path(`M-${R + 1} ${hy - 3} Q0 ${hy - R - 9} ${R + 1} ${hy - 3} L${R} ${hy - 8} Q0 ${hy - R - 3} -${R} ${hy - 8} Z`, p.vgrad(hy - 26, 20, '#f2ead4', '#c8b98e'), INK, lw(2.6));
    p.path(`M${R - 1} ${hy - 8} Q${R + 9} ${hy - 6} ${R + 7} ${hy + 5} Q${R + 2} ${hy} ${R - 3} ${hy - 2} Z`, '#e6dcc0', INK, lw(2));
  }
}
