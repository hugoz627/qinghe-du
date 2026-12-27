// 建筑：3/4 俯视（斜投影），正面 + 右侧面 + 屋顶三个面，光从左上来。
// 坐标：原点在建筑底边中点，向上为负 y，设计宽度约 ±60，高度 ≤ 122。
import { INK, Pen, rgba, tau } from './pen';
import { CLOTH, GOLD, RED, STONE, THATCH, TILE, WALL, WOOD } from './palette';

export interface BOpts { L: number; season: number; festive: boolean }
export const tierOf = (L: number): 1 | 2 | 3 => (L >= 5 ? 3 : L >= 3 ? 2 : 1);
export const SPRITE_BOX = { w: 160, h: 140, ox: 80, oy: 124 };
const SOFT = 'rgba(70,48,42,0.45)';

interface Roof { hi: string; mid: string; lo: string; line: string }
interface HallOpt {
  x0: number; x1: number; h: number; d: number; rise: number; over?: number; thatch?: boolean; snow?: boolean; noRoof?: boolean; noShadow?: boolean;
  red?: boolean; stepGable?: boolean; curve?: number; wall?: [string, string]; side?: [string, string]; roofCol?: Roof; planks?: boolean;
}
interface Geo { dx: number; dy: number; yb: number; ridgeY: number }

/** 墙体（正面 + 右侧面）。 */
export function wallBox(p: Pen, o: { x0: number; x1: number; h: number; d: number; wall?: [string, string]; side?: [string, string]; noShadow?: boolean; planks?: boolean }): Geo {
  const { x0, x1, h, d } = o;
  const dx = d * 0.6, dy = -d * 0.36, yb = -h;
  const wall = o.wall ?? [WALL.hi, WALL.lo], side = o.side ?? [WALL.side, WALL.sideLo];
  if (!o.noShadow) p.poly([x0 + 4, 3, x1 + dx + 12, dy + 4, x1 + dx + 18, dy + 9, x1 + 6, 7], 'rgba(36,44,30,0.22)');
  p.poly([x1, 0, x1 + dx, dy, x1 + dx, yb + dy, x1, yb], p.vgrad(yb, h, side[0], side[1]), INK, 3);
  p.rect(x0, yb, x1 - x0, h, 0, p.vgrad(yb, h, wall[0], wall[1]), INK, 3);
  if (o.planks) {
    for (let x = x0 + 7; x < x1; x += 7) p.seg(x, yb + 1, x, -1, 'rgba(90,50,25,0.45)', 1.2);
    for (let x = x1 + 7 * 0.6; x < x1 + dx - 1; x += 7 * 0.6) p.seg(x, yb + (x - x1) * (dy / dx) + 1, x, (x - x1) * (dy / dx) - 1, 'rgba(70,40,20,0.4)', 1.1);
  }
  p.seg(x0 + 2.5, yb + 3, x0 + 2.5, -9, 'rgba(255,255,255,0.6)', 2);
  p.rect(x0 + 1.5, -6, x1 - x0 - 3, 4.5, 0, p.vgrad(-6, 5, STONE.hi, STONE.mid)); // 石基
  p.seg(x0, -6, x1, -6, SOFT, 1.5);
  return { dx, dy, yb, ridgeY: 0 };
}
/** 厅 = 墙体 + 山墙 + 前坡屋面。 */
export function hall(p: Pen, o: HallOpt): Geo {
  const { x0, x1, h, d, rise } = o;
  const g = wallBox(p, o);
  const { dx, dy, yb } = g;
  const over = o.over ?? 7;
  const roof = o.roofCol ?? (o.thatch ? THATCH : TILE);
  if (o.noRoof) return g;
  const apex = { x: x1 + dx / 2, y: yb + dy / 2 - rise };
  p.poly([x1, yb, x1 + dx, yb + dy, apex.x, apex.y], o.side?.[0] ?? WALL.side, INK, 3);
  if (o.stepGable) p.poly([x1 + dx - 2, yb + dy, x1 + dx - 2, yb + dy - 7, x1 + dx - 11, yb + dy - 7, x1 + dx - 11, yb + dy - 13, x1 + dx - 20, yb + dy - 13, x1 + dx - 20, yb + dy - 19], WALL.hi, INK, 2.4, false);
  const ye = yb + 3, ridgeY = yb + dy / 2 - rise;
  const rx0 = x0 - over, rx1 = x1 + over;
  p.poly([rx0, ye, rx1, ye, rx1 + dx / 2 + 1, ridgeY, rx0 + dx / 2 + 1, ridgeY], p.vgrad(ridgeY, ye - ridgeY, roof.hi, roof.mid, roof.lo), INK, 3.2);
  const n = Math.max(6, Math.round((rx1 - rx0) / 7));
  for (let i = 1; i < n; i++) { const bx = rx0 + (rx1 - rx0) * (i / n); p.seg(bx, ye - 1, bx + dx / 2 + 1, ridgeY + 1, roof.line, 1.3); }
  if (!o.thatch) for (let i = 0; i < n; i++) { const bx = rx0 + (rx1 - rx0) * ((i + 0.5) / n); p.oval(bx, ye + 1, 2.7, 2.3, roof.lo, INK, 1.2); }
  else { p.seg(rx0, ye + 1, rx1, ye + 1, roof.line, 3); for (let i = 0; i < n * 2; i++) { const bx = rx0 + (rx1 - rx0) * ((i + 0.3) / (n * 2)); p.seg(bx, ye - 4, bx - 1, ye + 1, roof.line, 1); } }
  p.seg(rx0 + dx / 2 + 6, ridgeY + 5, rx1 + dx / 2 - 4, ridgeY + 5, 'rgba(255,255,255,0.28)', 3);
  p.seg(rx0 + dx / 2 + 1, ridgeY, rx1 + dx / 2 + 1, ridgeY, INK, 5.6);
  p.seg(rx0 + dx / 2 + 1, ridgeY, rx1 + dx / 2 + 1, ridgeY, o.red ? RED.mid : roof.hi, 2.6);
  if (o.curve) {
    p.path(`M${rx0} ${ye} Q${rx0 - 3} ${ye - o.curve} ${rx0 - 9} ${ye - o.curve - 3}`, undefined, INK, 3.2);
    p.path(`M${rx1} ${ye} Q${rx1 + 3} ${ye - o.curve} ${rx1 + 9} ${ye - o.curve - 3}`, undefined, INK, 3.2);
    p.circle(rx0 + dx / 2 + 1, ridgeY - 2, 2.6, GOLD.mid, INK, 1.5); p.circle(rx1 + dx / 2 + 1, ridgeY - 2, 2.6, GOLD.mid, INK, 1.5);
  }
  p.seg(rx1, ye, rx1 + dx / 2 + 1, ridgeY, INK, 3.2);
  if (o.snow) snowCap(p, rx0, rx1, ye, ridgeY, dx);
  return { dx, dy, yb, ridgeY };
}
function snowCap(p: Pen, rx0: number, rx1: number, ye: number, ridgeY: number, dx: number): void {
  const m = 0.5;
  const sx0 = rx0 + (dx / 2 + 1) * (1 - m), sx1 = rx1 + (dx / 2 + 1) * (1 - m);
  const sy = ridgeY + (ye - ridgeY) * m;
  const n = Math.max(4, Math.round((sx1 - sx0) / 9)), w = (sx1 - sx0) / n;
  let s = `M${rx0 + dx / 2 + 1} ${ridgeY} L${rx1 + dx / 2 + 1} ${ridgeY} L${sx1} ${sy} `;
  for (let i = 0; i < n; i++) s += `Q${sx1 - w * (i + 0.5)} ${sy + 7 + (i % 2) * 2} ${sx1 - w * (i + 1)} ${sy} `;
  p.path(s + 'Z', p.vgrad(ridgeY, sy - ridgeY + 8, '#ffffff', '#e4f0f4'), 'rgba(70,48,42,0.65)', 1.8);
}
/** 单坡披檐（重檐的下层檐）。 */
function pent(p: Pen, x0: number, x1: number, yEave: number, depth: number, d: number, roof: Roof, snow: boolean): void {
  const dx = d * 0.6, dy = -d * 0.36, o = 8;
  const rise = depth;
  p.poly([x1 + o, yEave, x1 + o + dx * 0.55, yEave + dy * 0.55, x1 + o + dx * 0.55 - 2, yEave + dy * 0.55 - rise, x1 + 2, yEave - rise], p.vgrad(yEave - rise, rise, roof.lo, roof.line), INK, 3);
  p.poly([x0 - o, yEave, x1 + o, yEave, x1 + 2, yEave - rise, x0 + 2, yEave - rise], p.vgrad(yEave - rise, rise, roof.hi, roof.mid, roof.lo), INK, 3.2);
  const n = Math.round((x1 - x0 + 2 * o) / 7);
  for (let i = 1; i < n; i++) { const bx = x0 - o + (x1 - x0 + 2 * o) * (i / n); p.seg(bx, yEave - 1, bx + (x0 + 2 - (x0 - o)) * 0.35 + 3, yEave - rise + 1, roof.line, 1.2); }
  for (let i = 0; i < n; i++) { const bx = x0 - o + (x1 - x0 + 2 * o) * ((i + 0.5) / n); p.oval(bx, yEave + 1, 2.6, 2.2, roof.lo, INK, 1.1); }
  p.path(`M${x0 - o} ${yEave} Q${x0 - o - 3} ${yEave - 7} ${x0 - o - 8} ${yEave - 9}`, undefined, INK, 3);
  p.path(`M${x1 + o} ${yEave} Q${x1 + o + 3} ${yEave - 7} ${x1 + o + 8} ${yEave - 9}`, undefined, INK, 3);
  if (snow) p.path(`M${x0 - o + 4} ${yEave - rise + 1} L${x1 + 2} ${yEave - rise + 1} L${x1} ${yEave - rise * 0.5} Q${x0 + 20} ${yEave - rise * 0.35} ${x0} ${yEave - rise * 0.5} Z`, '#f7fbfb', SOFT, 1.5);
}
export function window_(p: Pen, x: number, y: number, w: number, h: number, round = false): void {
  p.rect(x - 2, y - 2, w + 4, h + 4, round ? 5 : 1.5, WOOD.mid, INK, 2.4);
  p.rect(x, y, w, h, round ? 4 : 0.8, p.vgrad(y, h, '#3d4f5e', '#6f8798'));
  p.seg(x + w / 2, y, x + w / 2, y + h, WOOD.hi, 1.6);
  p.seg(x, y + h / 2, x + w, y + h / 2, WOOD.hi, 1.6);
  p.seg(x + 1.6, y + 2, x + w * 0.4, y + 2, 'rgba(255,255,255,0.5)', 1.4);
}
export function door(p: Pen, x: number, y0: number, w: number, h: number, curtain?: string): void {
  p.path(`M${x - w / 2} ${y0} V${y0 - h + 6} Q${x} ${y0 - h - 3} ${x + w / 2} ${y0 - h + 6} V${y0} Z`, p.hgrad(x - w / 2, w, WOOD.hi, WOOD.mid, WOOD.lo), INK, 2.6);
  p.seg(x, y0, x, y0 - h + 2, WOOD.line, 1.4);
  p.circle(x - 3, y0 - h / 2, 1.3, GOLD.mid); p.circle(x + 3, y0 - h / 2, 1.3, GOLD.mid);
  if (curtain) { p.rect(x - w / 2 - 1, y0 - h + 2, w + 2, h * 0.5, 2, curtain, INK, 2); p.seg(x - w / 2 + 2, y0 - h + 8, x + w / 2 - 2, y0 - h + 8, 'rgba(255,255,255,0.5)', 1.2); }
}
export function lantern(p: Pen, x: number, y: number, s = 1, col: string = RED.mid): void {
  p.seg(x, y - 8 * s, x, y - 3 * s, INK, 1.5);
  p.oval(x, y + 3 * s, 4.6 * s, 5.6 * s, p.radial(x, y + 2 * s, 7 * s, '#ffe9a0', col, RED.lo), INK, 1.8);
  p.seg(x - 2.6 * s, y - 2 * s, x + 2.6 * s, y - 2 * s, GOLD.mid, 1.6);
  p.seg(x - 2.6 * s, y + 8 * s, x + 2.6 * s, y + 8 * s, GOLD.mid, 1.6);
  p.seg(x, y + 9 * s, x, y + 13 * s, RED.hi, 1.4);
}
function sack(p: Pen, x: number, y: number, s = 1): void {
  p.path(`M${x - 6 * s} ${y} Q${x - 8 * s} ${y - 9 * s} ${x - 3 * s} ${y - 12 * s} L${x + 3 * s} ${y - 12 * s} Q${x + 8 * s} ${y - 9 * s} ${x + 6 * s} ${y} Z`, p.vgrad(y - 12 * s, 12 * s, '#f9edc8', '#d9c08a'), INK, 2);
  p.seg(x - 3 * s, y - 11 * s, x + 3 * s, y - 11 * s, '#b0905a', 1.6);
}
function crate(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y - h, w, h, 1, p.vgrad(y - h, h, WOOD.hi, WOOD.mid), INK, 2.2);
  p.seg(x, y - h / 2, x + w, y - h / 2, WOOD.line, 1.2); p.seg(x + w / 2, y - h, x + w / 2, y, WOOD.line, 1.2);
}
export function bush(p: Pen, x: number, y: number, s: number, season: number): void {
  const c = ['#9bd46e', '#68ba52', '#d2a044', '#f0f6f4'][season], c2 = ['#6aab52', '#3f903f', '#b07a30', '#c0d4d8'][season];
  p.oval(x, y - 6 * s, 9 * s, 7 * s, p.vgrad(y - 13 * s, 13 * s, c, c2), INK, 2);
  p.oval(x - 3 * s, y - 8 * s, 3 * s, 2 * s, 'rgba(255,255,255,0.45)');
}
function pot(p: Pen, x: number, y: number, col: string): void {
  p.path(`M${x - 4} ${y} L${x - 5} ${y - 6} H${x + 5} L${x + 4} ${y} Z`, '#c8794a', INK, 1.8);
  p.circle(x - 2, y - 9, 2.6, col, INK, 1.2); p.circle(x + 2, y - 10, 2.6, col, INK, 1.2); p.circle(x, y - 7, 2, '#7bbf5a', INK, 1);
}
function plaque(p: Pen, x: number, y: number, w: number, h: number, s: string, size = 7): void {
  p.rect(x - w / 2, y - h / 2, w, h, 2, p.vgrad(y - h / 2, h, GOLD.hi, GOLD.mid), INK, 2);
  p.text(s, x, y + 0.5, size, INK, undefined, 0, 'center', 800);
}
function sign(p: Pen, x: number, y: number, s: string, col: string = RED.mid): void { // 竖幌子
  p.seg(x, y - 22, x, y + 8, WOOD.lo, 2.6);
  p.rect(x - 6, y - 20, 12, 24, 1.5, p.vgrad(y - 20, 24, col, RED.lo), INK, 2);
  p.text(s, x, y - 8, 9, '#fff6dc', undefined, 0, 'center', 800);
}

// ============================================================== 住宅
function house(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  if (t === 1) {
    hall(p, { x0: -27, x1: 25, h: 24, d: 26, rise: 18, thatch: true, snow, wall: ['#f3e4be', '#d6c08c'], over: 6 });
    p.seg(-27, -24, -27, 0, WOOD.mid, 3.4); p.seg(25, -24, 25, 0, WOOD.mid, 3.4); p.seg(-27, -12, 25, -12, WOOD.lo, 1.6);
    p.seg(-27, -24, -2, -12, WOOD.lo, 1.4); p.seg(25, -24, 0, -12, WOOD.lo, 1.4);
    door(p, -4, 0, 12, 18);
    window_(p, 10, -19, 9, 8);
    bush(p, -35, 1, 0.8, o.season);
    p.rect(30, -9, 15, 9, 1, WOOD.mid, INK, 2); p.seg(31, -4.5, 44, -4.5, WOOD.line, 1.2); // 柴垛
    if (o.L >= 2) { p.seg(-46, 3, -46, -12, WOOD.lo, 2.6); p.seg(-46, -10, -33, -10, WOOD.lo, 2.2); pot(p, -40, 2, '#f08aa0'); p.rect(-44, -9, 9, 5, 1, '#8fc4d0', INK, 1.5); }
  } else if (t === 2) {
    hall(p, { x0: -52, x1: -28, h: 20, d: 22, rise: 12, snow, over: 4, wall: [WALL.hi, WALL.lo] });
    hall(p, { x0: -30, x1: 32, h: 34, d: 32, rise: 25, snow, stepGable: true });
    p.rect(-5, -70, 9, 18, 1, p.vgrad(-70, 18, WALL.hi, WALL.lo), INK, 2.4); p.rect(-7, -73, 13, 5, 1, STONE.mid, INK, 2);
    door(p, -4, 0, 14, 23, o.festive ? RED.mid : CLOTH.blue);
    window_(p, 14, -27, 11, 10); window_(p, -26, -27, 9, 10); window_(p, -46, -15, 9, 8);
    lantern(p, 26, -30, 0.8); pot(p, 22, 1, '#f08aa0'); pot(p, -22, 1, '#f6d15a');
    p.seg(-30, -2, 32, -2, SOFT, 0);
    bush(p, 50, 1, 0.9, o.season);
  } else {
    // 两层小楼：下层 + 披檐 + 上层 + 院墙门楼
    wallBox(p, { x0: -40, x1: 40, h: 28, d: 36 });
    door(p, 0, 0, 18, 24, RED.mid); window_(p, -31, -22, 12, 11); window_(p, 20, -22, 12, 11);
    lantern(p, -20, -23, 0.85); lantern(p, 20, -23, 0.85);
    pent(p, -40, 40, -26, 10, 36, TILE, snow);
    p.at(0, -34, 1, () => {
      hall(p, { x0: -28, x1: 28, h: 24, d: 26, rise: 24, snow, over: 10, curve: 6, stepGable: true, noShadow: true });
      window_(p, -20, -18, 11, 10); window_(p, 9, -18, 11, 10);
      p.rect(-30, -4, 60, 3.2, 1, WOOD.mid, INK, 1.8); // 栏杆
      for (let x = -28; x <= 28; x += 8) p.seg(x, -4, x, 1, WOOD.lo, 1.6);
    });
    plaque(p, 0, -34 + -1 + 8, 22, 9, '青', 7);
    bush(p, -56, 1, 0.9, o.season); bush(p, 60, 1, 1, o.season);
    p.rect(44, -14, 18, 14, 1, p.vgrad(-14, 14, WALL.hi, WALL.lo), INK, 2.2); p.rect(42, -17, 22, 4, 1, TILE.mid, INK, 2);
  }
}

// ============================================================== 粮仓
function granary(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  const stilts = (x0: number, x1: number, h: number) => {
    for (const x of [x0 + 3, x0 + (x1 - x0) / 3, x0 + (x1 - x0) * 2 / 3, x1 - 3]) p.rect(x - 2.2, -h, 4.4, h, 1, p.hgrad(x - 2, 4, WOOD.hi, WOOD.lo), INK, 2);
    p.seg(x0 + 3, -2, x1 - 3, -h + 3, WOOD.lo, 1.6);
    for (const x of [x0 + 3, x1 - 3]) p.oval(x, 0, 4, 1.6, STONE.mid, INK, 1.4);
  };
  if (t === 1) {
    p.poly([-24, 3, 32, -2, 40, 6, -18, 8], 'rgba(36,44,30,0.22)');
    stilts(-24, 24, 14);
    p.at(0, -14, 1, () => {
      hall(p, { x0: -26, x1: 26, h: 22, d: 24, rise: 18, thatch: true, snow, wall: [WOOD.hi, WOOD.mid], side: [WOOD.mid, WOOD.lo], planks: true, noShadow: true });
      p.oval(0, -15, 4, 4, '#2f2018', INK, 1.8);
    });
    p.poly([-12, 0, -6, 0, 0, -14, -6, -14], WOOD.mid, INK, 2); // 梯
    sack(p, -34, 2, 0.9); sack(p, 36, 2, 0.8);
  } else if (t === 2) {
    p.poly([-34, 3, 48, -3, 56, 6, -26, 9], 'rgba(36,44,30,0.22)');
    stilts(-34, 30, 14);
    p.at(0, -14, 1, () => {
      hall(p, { x0: -36, x1: 34, h: 26, d: 28, rise: 20, snow, wall: [WOOD.hi, WOOD.mid], side: [WOOD.mid, WOOD.lo], planks: true, noShadow: true, curve: 3 });
      p.oval(-16, -14, 4.4, 4.4, '#2f2018', INK, 1.8); p.oval(14, -14, 4.4, 4.4, '#2f2018', INK, 1.8);
      door(p, 0, 0, 14, 19);
    });
    p.poly([-6, 0, 0, 0, 6, -14, 0, -14], WOOD.mid, INK, 2);
    sack(p, -42, 2, 1); sack(p, -30, 1, 0.9); sack(p, 44, 2, 0.9);
    p.rect(40, -20, 14, 6, 1, WOOD.mid, INK, 2); // 晒谷架
  } else {
    wallBox(p, { x0: -40, x1: 40, h: 34, d: 34, planks: false });
    p.at(0, 0, 1, () => hall(p, { x0: -40, x1: 40, h: 34, d: 34, rise: 24, snow, over: 9, curve: 4, stepGable: true, noShadow: true }));
    door(p, 0, 0, 18, 24);
    for (const x of [-26, 26]) window_(p, x - 5, -26, 10, 9, true);
    plaque(p, 0, -37, 24, 10, '仓', 8);
    lantern(p, -14, -26, 0.8); lantern(p, 14, -26, 0.8);
    // 门前晒谷席
    p.poly([-34, 6, 6, 6, 14, 14, -26, 14], p.vgrad(6, 8, '#ffe28a', '#e6b84a'), INK, 2);
    for (let i = 0; i < 6; i++) p.seg(-30 + i * 7, 8, -24 + i * 7, 13, 'rgba(170,110,30,0.4)', 1.2);
    sack(p, 34, 3, 1.1); sack(p, 46, 3, 1.1); sack(p, 40, -8, 1.1); sack(p, -48, 3, 1);
  }
}

// ============================================================== 码头（静态：驳岸、栈桥、棚、牌楼；船在动画层）
function dock(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  // 驳岸：一排青石
  p.rect(-58, -6, 116, 9, 2, p.vgrad(-6, 9, STONE.hi, STONE.mid), INK, 2.6);
  for (let x = -54; x < 56; x += 14) p.seg(x, -6, x, 3, 'rgba(70,48,42,0.45)', 1.3);
  const depth = t === 1 ? 40 : t === 2 ? 54 : 66, wd = t === 3 ? 17 : 13;
  const ddx = depth * 0.6, ddy = -depth * 0.36;
  // 栈桥：由岸向水中（右上）伸出
  p.poly([wd, -4, wd + ddx, -4 + ddy, wd + ddx, 1 + ddy, wd, 2], WOOD.lo, INK, 2.4);
  p.poly([-wd, -4, wd, -4, wd + ddx, -4 + ddy, -wd + ddx, -4 + ddy], p.vgrad(-4 + ddy, -ddy, WOOD.hi, WOOD.mid), INK, 2.8);
  for (let k = 1; k < depth / 6; k++) { const f = k / (depth / 6); p.seg(-wd + ddx * f, -4 + ddy * f, wd + ddx * f, -4 + ddy * f, WOOD.line, 1.2); }
  p.seg(-wd + 3, -3, -wd + 3 + ddx, -3 + ddy, 'rgba(255,255,255,0.35)', 1.6);
  // 桩与栏
  for (const f of [0.15, 0.5, 0.88]) for (const s of [-1, 1]) { const x = s * wd + ddx * f, y = -4 + ddy * f; p.rect(x - 2.6, y - 14, 5.2, 16, 2, p.hgrad(x - 2.6, 5.2, WOOD.hi, WOOD.lo), INK, 2); p.oval(x, y - 14, 2.6, 1.6, WOOD.hi, INK, 1.4); }
  p.seg(-wd, -17, -wd + ddx * 0.88, -17 + ddy * 0.88, WOOD.mid, 2.6); p.seg(wd, -17, wd + ddx * 0.88, -17 + ddy * 0.88, WOOD.mid, 2.6);
  // 灯柱
  const lx = wd + ddx, ly = -4 + ddy;
  p.seg(lx, ly, lx, ly - 34, INK, 5); p.seg(lx, ly, lx, ly - 34, WOOD.mid, 2.6); lantern(p, lx, ly - 34, 0.95);
  if (t >= 2) { // 仓棚
    hall(p, { x0: -56, x1: -26, h: 24, d: 22, rise: 15, snow, wall: [WOOD.hi, WOOD.mid], side: [WOOD.mid, WOOD.lo], planks: true, over: 5 });
    crate(p, -22, 2, 11, 9); crate(p, -10, 2, 9, 7); sack(p, 40, 1, 0.9);
  }
  if (t >= 3) { // 牌楼
    for (const x of [-30, 30]) p.rect(x - 4, -56, 8, 58, 2, p.hgrad(x - 4, 8, RED.hi, RED.mid, RED.lo), INK, 2.4);
    p.rect(-38, -60, 76, 9, 2, p.vgrad(-60, 9, RED.hi, RED.mid), INK, 2.6);
    p.path(`M-44 -58 Q-40 -68 -28 -64 H28 Q40 -68 44 -58 Z`, p.vgrad(-68, 10, TILE.hi, TILE.mid), INK, 2.6);
    plaque(p, 0, -56, 24, 12, '渡', 9);
    lantern(p, -20, -50, 0.9); lantern(p, 20, -50, 0.9);
  }
}

// ============================================================== 集市
function awning(p: Pen, x0: number, x1: number, y: number, h: number, c1: string, c2: string): void {
  const n = Math.round((x1 - x0) / 9);
  p.poly([x0 - 4, y, x1 + 4, y, x1 - 1, y - h, x0 + 1, y - h], p.vgrad(y - h, h, '#fff', '#fff'), INK, 2.6);
  for (let i = 0; i < n; i++) {
    const a = x0 - 4 + ((x1 - x0 + 8) * i) / n, b = x0 - 4 + ((x1 - x0 + 8) * (i + 1)) / n;
    const ta = x0 + 1 + ((x1 - x0 - 2) * i) / n, tb = x0 + 1 + ((x1 - x0 - 2) * (i + 1)) / n;
    p.poly([a, y, b, y, tb, y - h, ta, y - h], i % 2 ? c2 : c1, undefined);
    p.path(`M${a} ${y} Q${(a + b) / 2} ${y + 6} ${b} ${y}`, i % 2 ? c2 : c1, INK, 2);
  }
  p.poly([x0 - 4, y, x1 + 4, y, x1 - 1, y - h, x0 + 1, y - h], undefined, INK, 2.6);
  p.seg(x0 + 1, y - h, x1 - 1, y - h, 'rgba(255,255,255,0.4)', 2);
}
function stall(p: Pen, cx: number, w: number, goods: 'veg' | 'fruit' | 'cloth', season: number): void {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  for (const x of [x0 + 3, x1 - 3]) p.rect(x - 2, -34, 4, 36, 1, p.hgrad(x - 2, 4, WOOD.hi, WOOD.lo), INK, 2);
  p.poly([x0, -2, x1, -2, x1 + 8, -8, x0 + 8, -8], p.vgrad(-8, 6, '#c98a52', WOOD.mid), INK, 2.2);
  p.rect(x0, -14, w, 12, 1, p.vgrad(-14, 12, WOOD.hi, WOOD.mid), INK, 2.4);
  p.seg(x0, -11, x1, -11, WOOD.line, 1.2);
  awning(p, x0 - 2, x1 + 2, -32, 12, RED.mid, '#fff4d8');
  // 货
  if (goods === 'veg') for (let i = 0; i < 3; i++) { const x = x0 + 8 + i * ((w - 16) / 2); p.oval(x, -19, 7, 4, '#c58a4e', INK, 1.8); p.oval(x - 2, -23, 3, 3.6, ['#7bc650', '#f08a3c', '#e8586a'][i], INK, 1.4); p.oval(x + 2.4, -23, 3, 3.6, ['#5fb04a', '#f6b04c', '#c8485c'][i], INK, 1.4); }
  else if (goods === 'fruit') for (let i = 0; i < 5; i++) p.circle(x0 + 8 + i * ((w - 16) / 4), -18 - (i % 2) * 3, 3.8, ['#f2994a', '#e8586a', '#f6c94a', '#9acb58', '#f2994a'][i], INK, 1.5);
  else { p.rect(x0 + 5, -26, w - 10, 12, 1, CLOTH.blue, INK, 1.8); p.rect(x0 + 8, -28, w - 16, 5, 1, CLOTH.cream, INK, 1.4); p.seg(x0 + 5, -20, x1 - 5, -20, CLOTH.blueLo, 1.4); }
  void season;
}
function market(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  p.poly([-50, 4, 52, 0, 60, 8, -42, 12], 'rgba(36,44,30,0.22)');
  if (t === 1) { stall(p, 0, 54, 'veg', o.season); sign(p, 40, -14, '市'); }
  else if (t === 2) {
    stall(p, -26, 50, 'veg', o.season); stall(p, 30, 50, 'fruit', o.season); sign(p, 62, -10, '市');
    crate(p, -58, 2, 11, 9); crate(p, -48, 2, 9, 7);
    p.seg(0, -2, 0, -60, WOOD.lo, 3); p.poly([0, -60, 20, -54, 0, -48], RED.mid, INK, 2); // 旗
  } else {
    // 两层店铺 + 摊
    hall(p, { x0: -42, x1: 30, h: 34, d: 30, rise: 22, snow, over: 9, curve: 5, wall: ['#f8ecd0', '#e0cca0'], stepGable: true });
    door(p, -6, 0, 24, 26, CLOTH.blue);
    window_(p, -38, -28, 10, 10); window_(p, 12, -28, 10, 10);
    p.rect(-30, -50, 48, 12, 2, p.vgrad(-50, 12, GOLD.hi, GOLD.mid), INK, 2.4); p.text('万货行', -6, -43.5, 8.5, INK, undefined, 0, 'center', 900);
    stall(p, 48, 40, 'fruit', o.season);
    sign(p, -50, -8, '市', CLOTH.blue);
    lantern(p, -22, -30, 0.8); lantern(p, 10, -30, 0.8);
  }
}

// ============================================================== 磨坊（水车在动画层）
function mill(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  // 磨坊水槽
  p.poly([-64, 4, -26, 4, -22, 12, -62, 12], p.vgrad(4, 8, '#8ad8de', '#4fa9bd'), INK, 2.4);
  if (t === 1) {
    hall(p, { x0: -22, x1: 28, h: 26, d: 28, rise: 20, thatch: true, snow, wall: ['#e8e0cc', '#c8bd9c'] });
    window_(p, 8, -20, 9, 8); door(p, -6, 0, 12, 19);
  } else if (t === 2) {
    hall(p, { x0: -24, x1: 34, h: 32, d: 30, rise: 24, snow, stepGable: true, wall: ['#efe8d4', '#cfc4a2'] });
    window_(p, 14, -25, 10, 9); window_(p, -18, -25, 9, 9); door(p, -4, 0, 14, 21, CLOTH.blue);
    p.rect(26, -56, 9, 14, 1, STONE.hi, INK, 2.2);
  } else {
    hall(p, { x0: -24, x1: 42, h: 36, d: 32, rise: 26, snow, curve: 4, stepGable: true, over: 8, wall: ['#f3ecd8', '#d4c8a4'] });
    window_(p, 20, -28, 11, 10); window_(p, -18, -28, 10, 10); door(p, 0, 0, 16, 24, CLOTH.blue);
    plaque(p, 8, -40, 22, 9, '磨', 7);
    p.rect(-2, -66, 9, 14, 1, STONE.hi, INK, 2.2);
    lantern(p, -14, -30, 0.8); lantern(p, 24, -30, 0.8);
  }
  // 石磨（门前）
  const mx = t === 1 ? 40 : 50;
  p.oval(mx, 0, 14, 5, STONE.lo, INK, 2.2); p.oval(mx, -5, 14, 5.4, p.vgrad(-10, 10, STONE.hi, STONE.mid), INK, 2.2);
  p.oval(mx, -8, 11, 4, p.vgrad(-12, 8, '#e0e2dc', STONE.hi), INK, 2); p.oval(mx, -9, 2, 1.2, INK);
  sack(p, mx + 18, 3, 0.9); if (t >= 2) sack(p, mx + 28, 2, 0.9);
}

// ============================================================== 社庙
function temple(p: Pen, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  const step = (x0: number, x1: number, y: number, h: number) => { p.poly([x0, y, x1, y, x1 + 8, y - 5, x0 + 8, y - 5], STONE.hi, INK, 2.2); p.rect(x0, y, x1 - x0, h, 0, p.vgrad(y, h, STONE.mid, STONE.lo), INK, 2.2); };
  if (t === 1) {
    step(-30, 30, 0, 6);
    p.poly([32, -4, 44, -9, 44, -33, 32, -28], RED.lo, INK, 2.4);
    hall(p, { x0: -26, x1: 26, h: 26, d: 22, rise: 16, snow, curve: 5, red: true, wall: [RED.hi, RED.lo], side: [RED.lo, '#7c1f18'], over: 8, noShadow: false });
    p.rect(-9, -20, 18, 20, 1, '#2a1a14', INK, 2); p.rect(-6, -17, 12, 17, 0, p.vgrad(-17, 17, '#4a3020', '#2a1a14'));
    p.circle(0, -9, 4, 'rgba(255,200,100,0.55)');
    for (const x of [-26, 26]) p.rect(x - 3, -26, 6, 26, 1, p.hgrad(x - 3, 6, RED.hi, RED.mid, RED.lo), INK, 2);
    // 香炉
    p.oval(46, 1, 9, 3, STONE.lo, INK, 2); p.path('M38 0 Q38 -10 46 -10 Q54 -10 54 0 Z', p.vgrad(-10, 10, GOLD.hi, GOLD.mid), INK, 2.2); p.seg(46, -10, 46, -14, INK, 1.6);
  } else if (t === 2) {
    step(-40, 40, 0, 7);
    hall(p, { x0: -36, x1: 36, h: 34, d: 28, rise: 22, snow, curve: 7, red: true, wall: [RED.hi, RED.lo], side: [RED.lo, '#7c1f18'], over: 10 });
    p.rect(-12, -26, 24, 26, 1, '#2a1a14', INK, 2); p.seg(0, -26, 0, 0, '#5a3a24', 1.6);
    for (const x of [-34, -18, 18, 34]) p.rect(x - 3, -34, 6, 34, 1, p.hgrad(x - 3, 6, RED.hi, RED.mid, RED.lo), INK, 2);
    plaque(p, 0, -39, 22, 9, '社', 7.5);
    lantern(p, -26, -30, 0.9); lantern(p, 26, -30, 0.9);
    p.oval(56, 1, 9, 3, STONE.lo, INK, 2); p.path('M48 0 Q48 -10 56 -10 Q64 -10 64 0 Z', p.vgrad(-10, 10, GOLD.hi, GOLD.mid), INK, 2.2);
  } else {
    step(-52, 52, 0, 8);
    wallBox(p, { x0: -44, x1: 44, h: 34, d: 32, wall: [RED.hi, RED.lo], side: [RED.lo, '#7c1f18'] });
    for (const x of [-40, -20, 20, 40]) p.rect(x - 3.4, -34, 6.8, 34, 1, p.hgrad(x - 3.4, 6.8, RED.hi, RED.mid, RED.lo), INK, 2.2);
    p.rect(-14, -28, 28, 28, 1, '#2a1a14', INK, 2.2); p.seg(0, -28, 0, 0, '#5a3a24', 1.6);
    for (const y of [-24, -16, -8]) for (const x of [-9, 9]) p.circle(x, y, 1.2, GOLD.mid);
    pent(p, -44, 44, -32, 10, 32, TILE, snow);
    p.at(0, -42, 1, () => {
      hall(p, { x0: -30, x1: 30, h: 22, d: 24, rise: 22, snow, curve: 8, red: true, wall: [RED.hi, RED.lo], side: [RED.lo, '#7c1f18'], over: 11, noShadow: true });
      plaque(p, 0, -11, 24, 10, '社 庙', 6.5);
    });
    for (const x of [-52, 52]) { p.rect(x - 4, -40, 8, 40, 1, p.hgrad(x - 4, 8, RED.hi, RED.mid, RED.lo), INK, 2.2); lantern(p, x, -40, 1); }
    p.oval(0, 14, 11, 3.4, STONE.lo, INK, 2); p.path('M-10 12 Q-10 0 0 0 Q10 0 10 12 Z', p.vgrad(0, 12, GOLD.hi, GOLD.mid), INK, 2.4);
  }
}

// ============================================================== 废墟（0 级）
function ruin(p: Pen, o: BOpts): void {
  p.poly([-30, 3, 32, 0, 40, 8, -24, 10], 'rgba(36,44,30,0.2)');
  p.poly([-30, 0, -30, -14, -22, -20, -14, -10, -14, 0], p.vgrad(-20, 20, WALL.mid, WALL.side), INK, 2.6);
  p.poly([8, 0, 8, -9, 18, -13, 28, -6, 28, 0], p.vgrad(-13, 13, WALL.mid, WALL.side), INK, 2.6);
  p.seg(-10, -2, 14, -8, WOOD.lo, 4); p.seg(-6, 0, 10, -14, WOOD.mid, 3.4);
  for (const [x, y, r] of [[-4, 2, 5], [20, 3, 4], [-22, 2, 4], [36, 2, 3.6]]) p.oval(x, y - r * 0.5, r, r * 0.7, STONE.mid, INK, 1.8);
  for (const x of [-34, -2, 32]) { p.seg(x, 2, x - 2, -6, '#5fa84a', 1.8); p.seg(x, 2, x + 3, -5, '#7bc058', 1.8); }
  void o;
}

type Fn = (p: Pen, o: BOpts) => void;
const REGISTRY: Record<string, Fn> = { house, granary, dock, market, mill, temple };
export const HAS_ART = (id: string): boolean => id in REGISTRY;

/** 静态部分（缓存成精灵图） */
export function drawBuildingStatic(p: Pen, id: string, o: BOpts): void {
  if (o.L <= 0) { ruin(p, o); return; }
  const f = REGISTRY[id];
  if (f) f(p, o);
  else generic(p, id, o);
}
/** 动态部分：炊烟、水车、船、旗……直接画在屏幕上（坐标系同静态部分） */
export function drawBuildingAnim(p: Pen, id: string, o: BOpts, t: number): void {
  const T = tierOf(o.L);
  if (o.L <= 0) return;
  const smoke = (x: number, y: number) => {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.35 + i / 4) % 1;
      const a = (1 - k) * 0.5;
      p.circle(x + Math.sin(k * 5 + i) * 4 + k * 8, y - k * 34, 3 + k * 6, `rgba(235,235,232,${a})`);
    }
  };
  if (id === 'house' && T >= 2) smoke(-1, -75);
  if (id === 'house' && T === 1) smoke(8, -42);
  if (id === 'mill') {
    const cx = T === 1 ? -44 : -46, cy = -16, R = 15 + T * 2;
    wheel(p, cx, cy, R, t * 1.4);
    if (T >= 2) smoke((T === 2 ? 30 : 3), T === 2 ? -58 : -68);
  }
  if (id === 'dock') {
    const bob = Math.sin(t * 1.6) * 1.6;
    boat(p, T === 1 ? -40 : -46, -28 + bob, T === 1 ? 0.62 : 0.72, T >= 3);
    if (T >= 2) boat(p, 62, -40 - bob, 0.55, false);
  }
  if (id === 'market' && T >= 2) {
    const sw = Math.sin(t * 3) * 3;
    p.poly([0, -60, 20 + sw, -56, 0, -48], RED.mid, INK, 2);
  }
  if (id === 'temple') {
    const x = T === 1 ? 46 : T === 2 ? 56 : 0, y = T === 3 ? -2 : -14;
    for (let i = 0; i < 3; i++) { const k = (t * 0.3 + i / 3) % 1; p.circle(x + Math.sin(k * 6 + i) * 3, y - k * 26, 2 + k * 4, `rgba(220,220,215,${(1 - k) * 0.55})`); }
  }
  void rgba; void tau;
}
function wheel(p: Pen, cx: number, cy: number, R: number, a: number): void {
  p.oval(cx + 3, cy + R * 0.5, R * 0.9, R * 0.3, 'rgba(36,44,30,0.2)');
  p.circle(cx, cy, R, undefined, INK, 6.4);
  p.circle(cx, cy, R, undefined, WOOD.mid, 3.6);
  p.circle(cx, cy, R * 0.28, WOOD.mid, INK, 2.4);
  for (let i = 0; i < 8; i++) {
    const t = a + (i * tau) / 8;
    const x2 = cx + Math.cos(t) * R, y2 = cy + Math.sin(t) * R;
    p.seg(cx, cy, x2, y2, INK, 3.6); p.seg(cx, cy, x2, y2, WOOD.hi, 1.6);
    p.rect(x2 - 3 + Math.cos(t) * 2, y2 - 2 + Math.sin(t) * 2, 6, 4, 1, WOOD.mid, INK, 1.4);
  }
  p.circle(cx, cy, 2.2, GOLD.hi, INK, 1.2);
}
export function boat(p: Pen, x: number, y: number, s: number, big: boolean): void {
  p.at(x, y, s, () => {
    p.oval(0, 6, 30, 5, 'rgba(255,255,255,0.35)');
    p.path('M-30 -2 Q-26 10 -10 11 H12 Q28 10 34 -6 Q16 2 -4 1 Q-22 1 -30 -2 Z', p.vgrad(-6, 18, '#d8975a', '#9a5a2c'), INK, 2.8);
    p.path('M-28 0 Q-8 4 32 -4', undefined, '#e8b070', 1.6);
    // 乌篷
    p.path('M-14 -2 Q-12 -18 4 -19 Q20 -18 22 -3 Z', p.vgrad(-19, 17, '#7a6a52', '#4e4030'), INK, 2.6);
    for (const x2 of [-6, 2, 10, 17]) p.seg(x2, -3, x2 + 0.5, -17, 'rgba(255,255,255,0.18)', 1.2);
    p.seg(-30, -2, -36, -9, INK, 2.8);
    if (big) { p.seg(6, -19, 6, -52, WOOD.lo, 3); p.poly([8, -50, 30, -42, 8, -26], '#fbf1d4', INK, 2.4); p.seg(8, -38, 28, -40, 'rgba(120,90,50,0.4)', 1.2); }
    else lantern(p, 24, -10, 0.7);
    p.seg(-4, 0, -22, 16, WOOD.lo, 2.8);
  });
}

// 尚未单独绘制的建筑：先用住宅/厅堂的通用造型占位（第二步补齐）
function generic(p: Pen, id: string, o: BOpts): void {
  const t = tierOf(o.L), snow = o.season === 3;
  const cols: Record<string, [string, string]> = { brewery: ['#f3d9c8', '#cfa88c'], loom: ['#ece0f0', '#c8b4d0'], teahouse: ['#e0efd8', '#b8d0a8'], apothecary: ['#dcece6', '#a8c8bc'], school: ['#ecebf2', '#bdbad0'], shed: [WOOD.hi, WOOD.mid], canal: [WALL.hi, WALL.lo], weir: [STONE.hi, STONE.mid] };
  hall(p, { x0: -30 - t * 4, x1: 30 + t * 4, h: 26 + t * 4, d: 28, rise: 20, snow, wall: cols[id] ?? [WALL.hi, WALL.lo], curve: t >= 3 ? 5 : 0 });
  door(p, 0, 0, 14, 21);
}
