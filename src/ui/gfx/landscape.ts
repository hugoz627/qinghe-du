// 远景、树木、水面、路面、小品：统一描边与明暗，四季与春节夜景各一套。
import { INK, Pen, mix, rgba, rng, tau, tone } from './pen';
import { FESTIVE, SEASON, STONE, WOOD, pal } from './palette';
import { drawProp, tileGround } from './scenery';
import type { TreeKind } from './sceneryManifest';

export type Ctx = CanvasRenderingContext2D;
/** 春节夜景：festive 且 night=true 时天色换成夜空 */
export interface Env { season: number; festive: boolean; snow: boolean; moon?: boolean }

export function skyColors(e: Env): [string, string] {
  const c = pal(e).sky; return [c[0], c[1]];
}
export function sky(p: Pen, x: number, y: number, w: number, h: number, e: Env, t: number): void {
  const [a, b] = skyColors(e);
  p.rect(x, y, w, h, 0, p.vgrad(y, h, a, b));
  if (e.festive || e.moon) {
    for (let i = 0; i < 40; i++) { const sx = x + ((i * 97) % w), sy = y + ((i * 53) % (h * 0.8)); p.circle(sx, sy, 0.8 + (i % 3) * 0.5, `rgba(255,244,200,${0.4 + 0.4 * Math.sin(t * 2 + i)})`); }
    if (!e.moon) p.circle(x + w * 0.8, y + h * 0.25, 20, p.radial(x + w * 0.8, y + h * 0.25, 26, '#fff8d8', '#f6e08a', 'rgba(246,224,138,0)'));
  } else {
    const sx = x + w * 0.78, sy = y + h * 0.32;
    p.circle(sx, sy, h * 0.5, p.radial(sx, sy, h * 0.5, 'rgba(255,248,210,0.55)', 'rgba(255,248,210,0)'));
    p.circle(sx, sy, 15, p.radial(sx, sy, 16, '#fffbe0', '#ffe790'), undefined);
  }
}
export function cloud(p: Pen, x: number, y: number, s: number, e: Env): void {
  const c = e.festive || e.moon ? 'rgba(120,100,150,0.55)' : 'rgba(255,255,255,0.92)', c2 = e.festive || e.moon ? 'rgba(90,70,120,0.5)' : 'rgba(215,232,238,0.9)';
  p.at(x, y, s, () => { p.oval(0, 0, 26, 10, p.vgrad(-10, 20, c, c2)); p.oval(-14, -5, 13, 10, p.vgrad(-15, 20, c, c2)); p.oval(8, -8, 15, 12, p.vgrad(-20, 24, c, c2)); });
}
export function hills(p: Pen, x: number, y: number, w: number, h: number, e: Env, seed = 1): void {
  const se = pal(e), r = rng(seed);
  const far = se.hillFar, near = se.hillNear;
  const ridge = (base: number, amp: number, col: string, col2: string, n: number) => {
    let d = `M${x} ${y + h} L${x} ${y + base}`;
    const step = w / n;
    for (let i = 0; i < n; i++) { const a = y + base - amp * (0.4 + r() * 0.8); d += ` Q${x + step * (i + 0.5)} ${a} ${x + step * (i + 1)} ${y + base + (r() - 0.5) * amp * 0.5}`; }
    d += ` L${x + w} ${y + h} Z`;
    p.path(d, p.vgrad(y + base - amp, h - base + amp, col, col2));
  };
  ridge(h * 0.55, h * 0.5, far, mix(far, '#ffffff', 0.35), 5);
  ridge(h * 0.8, h * 0.4, near, mix(near, '#ffffff', 0.2), 4);
  if (e.snow) p.rect(x, y + h * 0.6, w, h * 0.4, 0, 'rgba(255,255,255,0.35)');
}
export function mist(p: Pen, x: number, y: number, w: number, h: number, t: number, a = 0.35): void {
  for (let i = 0; i < 3; i++) {
    const off = ((t * (6 + i * 3) + i * 120) % (w + 160)) - 80;
    p.oval(x + off, y + h * (0.3 + i * 0.3), 90 + i * 30, 7 + i * 2, `rgba(255,255,255,${a * (1 - i * 0.2)})`);
    p.oval(x + ((off + w * 0.5) % w), y + h * (0.2 + i * 0.3), 70, 6, `rgba(255,255,255,${a * 0.8})`);
  }
}
/** 水面：渐变 + 波纹线（动画）+ 岸边高光。reflect 为倒影用的天色。 */
export function river(p: Pen, x: number, y: number, w: number, h: number, e: Env, t: number): void {
  const se = pal(e);
  const a = se.water[0], b = se.water[1];
  p.rect(x, y, w, h, 0, p.vgrad(y, h, a, b));
  if (!e.festive) tileGround(p.c, 'water', x, y, w, h, 100, e.season === 3 ? 0.3 : 0.5);
  p.seg(x, y, x + w, y, INK, 3); p.seg(x, y + h, x + w, y + h, INK, 3);
  p.rect(x, y + 3, w, 5, 0, 'rgba(255,255,255,0.22)');
  const c = e.festive ? 'rgba(255,220,140,0.5)' : 'rgba(255,255,255,0.7)';
  for (let i = 0; i < Math.round(w / 38); i++) {
    const wx = x + ((i * 53 + t * 14 + (i % 3) * 20) % (w + 30)) - 15, wy = y + 10 + ((i * 29) % Math.max(8, h - 16));
    p.path(`M${wx} ${wy} q5 -3 10 0 t10 0`, undefined, c, 1.8);
  }
}
export function ripple(p: Pen, x: number, y: number, t: number, e: Env): void {
  const k = (t * 0.6) % 1;
  p.oval(x, y, 6 + k * 12, 2.2 + k * 4, undefined, e.festive ? `rgba(255,220,140,${1 - k})` : `rgba(255,255,255,${0.8 * (1 - k)})`, 1.4);
}

// ------------------------------------------------------------------ 树
export function tree(p: Pen, x: number, y: number, s: number, kind: number, e: Env, seed: number, t = 0): void {
  // 手绘插画优先：0 樟树、1 松（春节里的"梅"换成梅花）、2 柳；没有图或没加载好就用下面代码画的
  const pk: TreeKind = kind === 2 ? 'willow' : kind === 1 ? (e.festive ? 'plum' : 'pine') : 'camphor';
  if (drawProp(p, pk, e, x, y, s)) return;
  p.withInk(0.58, () => tree0(p, x, y, s, kind, e, seed, t));
}
function tree0(p: Pen, x: number, y: number, s: number, kind: number, e: Env, seed: number, t: number): void {
  const se = pal(e);
  const sway = Math.sin(t * 1.1 + seed) * 1.2;
  p.at(x, y, s, () => {
    p.shadow(4, 1, 20, 0.22);
    if (kind === 2) { // 柳
      p.path('M0 0 Q2 -18 -1 -42', undefined, INK, 9); p.path('M0 0 Q2 -18 -1 -42', undefined, '#8a6a4a', 5);
      const leaf = e.season === 3 ? '#a09080' : e.season === 2 ? '#d8c060' : '#9ad060';
      for (let i = -3; i <= 3; i++) { const bx = i * 7; p.path(`M0 -40 Q${bx * 1.4} -52 ${bx * 1.7 + sway * (i % 2 ? 1 : -1)} -22`, undefined, INK, 4.6); p.path(`M0 -40 Q${bx * 1.4} -52 ${bx * 1.7 + sway * (i % 2 ? 1 : -1)} -22`, undefined, mix(leaf, '#ffffff', (i + 3) * 0.04), 2.6); }
      p.oval(0, -44, 17, 8, p.vgrad(-52, 16, mix(leaf, '#ffffff', 0.25), leaf), INK, 2.6);
      return;
    }
    if (kind === 1 && e.season !== 3) { // 松
      p.rect(-3, -16, 6, 17, 2, WOOD.mid, INK, 2.4);
      for (let i = 0; i < 3; i++) p.path(`M-${22 - i * 5} ${-12 - i * 15} Q0 ${-30 - i * 15} ${22 - i * 5} ${-12 - i * 15} Q0 ${-18 - i * 15} -${22 - i * 5} ${-12 - i * 15} Z`, p.vgrad(-30 - i * 15, 20, '#5fae5a', '#2f7a46'), INK, 2.4);
      return;
    }
    p.rect(-3.4, -22, 6.8, 23, 2.5, p.hgrad(-3.4, 6.8, '#b0784a', '#7a4a2a'), INK, 2.6);
    if (e.season === 3 || (e.festive && kind === 1)) { // 枯枝/梅
      const bl = e.festive ? '#f06a8a' : '#f4f8f8';
      for (const [dx, dy] of [[-16, -42], [0, -50], [15, -40], [-8, -32], [9, -30]]) { p.path(`M0 -20 Q${dx * 0.4} ${dy * 0.6} ${dx} ${dy}`, undefined, INK, 4.2); p.path(`M0 -20 Q${dx * 0.4} ${dy * 0.6} ${dx} ${dy}`, undefined, '#7a5a40', 2.2); p.circle(dx, dy, 4.4, bl, INK, 1.4); p.circle(dx - 4, dy + 4, 3.2, bl, INK, 1.2); }
      if (e.season === 3 && !e.festive) p.oval(0, -22, 12, 3, '#fff', 'rgba(70,48,42,0.6)', 1.4);
      return;
    }
    const c0 = se.leaf[0], c1 = se.leaf[1];
    const blob = (bx: number, by: number, r: number) => p.circle(bx + sway * 0.4, by, r, p.radial(bx - r * 0.3, by - r * 0.4, r * 1.5, mix(c0, '#ffffff', 0.35), c0, c1), INK, 2.8);
    blob(-12, -34, 13); blob(12, -34, 13); blob(0, -46, 15); blob(0, -30, 14);
    p.circle(-5, -52, 3.4, 'rgba(255,255,255,0.45)');
    if (e.season === 0) for (const [bx, by] of [[-10, -44], [8, -50], [14, -36], [-14, -32], [2, -38]]) p.circle(bx, by, 2.6, se.bloom, INK, 1);
    if (e.season === 2) for (const [bx, by] of [[-6, -40], [10, -30]]) p.circle(bx, by, 2.4, '#e8643a', INK, 1);
  });
}
export function bamboo(p: Pen, x: number, y: number, s: number, e: Env, seed: number, t: number): void {
  if (drawProp(p, 'bamboo', e, x, y, s * 0.85)) return;
  p.at(x, y, s, () => {
    for (let i = 0; i < 3; i++) {
      const bx = (i - 1) * 8, h = 46 + ((seed + i) % 3) * 8, lean = Math.sin(t * 1.3 + i + seed) * 1.5;
      p.path(`M${bx} 0 Q${bx + lean} ${-h / 2} ${bx + lean * 2} ${-h}`, undefined, INK, 6.2); p.path(`M${bx} 0 Q${bx + lean} ${-h / 2} ${bx + lean * 2} ${-h}`, undefined, e.season === 3 ? '#b8c8a0' : '#8ed06a', 3.4);
      for (let j = 1; j < 4; j++) p.seg(bx - 3 + lean * j * 0.4, -j * h / 4, bx + 3 + lean * j * 0.4, -j * h / 4, INK, 1.4);
      for (const k of [-1, 1]) p.path(`M${bx + lean * 2} ${-h + 4} q${k * 14} -2 ${k * 16} 8 q${-k * 8} -6 ${-k * 16} -8 Z`, e.season === 3 ? '#d8e4d0' : '#6ebc58', INK, 1.6);
    }
  });
}
export function rock(p: Pen, x: number, y: number, s: number): void {
  p.at(x, y, s, () => { p.shadow(2, 1, 14, 0.2); p.path('M-13 0 Q-15 -10 -6 -14 Q4 -18 11 -10 Q15 -4 12 0 Z', p.vgrad(-18, 18, STONE.hi, STONE.lo), INK, 2.4); p.path('M-7 -12 Q0 -15 5 -11', undefined, 'rgba(255,255,255,0.6)', 1.6); });
}
export function reeds(p: Pen, x: number, y: number, s: number, t: number, e: Env): void {
  p.at(x, y, s, () => { for (let i = 0; i < 5; i++) { const lean = Math.sin(t * 1.5 + i) * 2, h = 24 + (i % 3) * 6; p.path(`M${i * 3 - 6} 0 Q${i * 3 - 6 + lean} ${-h / 2} ${i * 4 - 8 + lean * 2} ${-h}`, undefined, e.season === 3 ? '#b8b090' : '#6fb050', 2.2); if (i % 2 === 0) p.oval(i * 4 - 8 + lean * 2, -h - 3, 2, 5, e.season === 2 ? '#d8a050' : '#8a6a3a', INK, 1.2); } });
}
export function lampPost(p: Pen, x: number, y: number, s: number, lit: boolean, t: number): void {
  p.at(x, y, s, () => {
    p.rect(-2.2, -34, 4.4, 35, 1.5, p.hgrad(-2.2, 4.4, WOOD.hi, WOOD.lo), INK, 2);
    p.rect(-6, -46, 12, 13, 3, lit ? p.radial(0, -40, 10, '#fff2b0', '#f6a83a') : '#e8d8a8', INK, 2.2);
    p.path('M-8 -46 L0 -53 L8 -46 Z', WOOD.mid, INK, 2);
    if (lit) p.circle(0, -40, 16 + Math.sin(t * 3) * 1.5, 'rgba(255,220,120,0.22)');
  });
}
export function well(p: Pen, x: number, y: number, s: number, e: Env = { season: 0, festive: false, snow: false }): void {
  if (drawProp(p, 'well', e, x, y, s * 1.1)) return;
  p.at(x, y, s, () => {
    p.shadow(3, 1, 20, 0.25);
    p.oval(0, -6, 14, 6, STONE.lo, INK, 2.4); p.path('M-14 -6 V-14 Q0 -22 14 -14 V-6 Q0 2 -14 -6Z', p.vgrad(-20, 16, STONE.hi, STONE.mid), INK, 2.4); p.oval(0, -14, 11, 4.4, '#2a4a58', INK, 2);
    p.rect(-14, -34, 3, 24, 1, WOOD.mid, INK, 1.8); p.rect(11, -34, 3, 24, 1, WOOD.mid, INK, 1.8);
    p.path('M-18 -33 L0 -43 L18 -33 Z', '#4f9aa6', INK, 2.2); p.seg(0, -33, 0, -20, INK, 1.4); p.rect(-3, -22, 6, 5, 1, WOOD.hi, INK, 1.4);
  });
}
export function bridge(p: Pen, x: number, y: number, w: number): void {
  p.shadow(x + w / 2, y + 6, w * 0.5, 0.18);
  p.path(`M${x} ${y} Q${x + w / 2} ${y - 20} ${x + w} ${y} V${y + 6} Q${x + w / 2} ${y - 12} ${x} ${y + 6} Z`, p.vgrad(y - 14, 22, STONE.hi, STONE.lo), INK, 2.6);
  p.path(`M${x + 4} ${y - 3} Q${x + w / 2} ${y - 22} ${x + w - 4} ${y - 3}`, undefined, INK, 6); p.path(`M${x + 4} ${y - 3} Q${x + w / 2} ${y - 22} ${x + w - 4} ${y - 3}`, undefined, '#d8c8a0', 3.2);
  for (let i = 1; i < 6; i++) { const t = i / 6; p.seg(x + w * t, y - 20 * 4 * t * (1 - t) - 3, x + w * t, y - 20 * 4 * t * (1 - t) + 3, INK, 1); }
}
/** 石板路面：圆角石块拼成。返回前先画底色。 */
export function cobble(p: Pen, x: number, y: number, w: number, h: number, e: Env, seed: number): void {
  const se = pal(e), r = rng(seed);
  const base = e.festive || e.moon ? se.path : e.season === 3 ? '#eceae4' : se.path;
  p.rect(x, y, w, h, Math.min(8, h / 2), tone(base, -0.1), INK, 2.2);
  const cw = 13, rh = Math.max(7, Math.min(10, h / 2 - 1));
  for (let yy = y + 2, row = 0; yy + rh <= y + h - 1; yy += rh + 1, row++) {
    for (let xx = x + 3 + (row % 2) * 6; xx + cw <= x + w - 2; xx += cw + 1.4) {
      p.rect(xx, yy, cw, rh, 2.5, p.vgrad(yy, rh, tone(base, 0.12 + r() * 0.06), tone(base, -0.03)));
    }
  }
}
export interface RoadDef0 { pts: [number, number][]; width: number; seed: number }
/** 一组路一起画：先统一描边，再统一铺路面，路与路相接处没有断节。 */
export function roadSet(p: Pen, roads: RoadDef0[], e: Env): void {
  const se = pal(e);
  const base = e.festive || e.moon ? se.path : e.season === 3 ? '#eceae4' : se.path;
  const sms = roads.map((r) => smooth(r.pts));
  roads.forEach((r, i) => p.line(sms[i], INK, r.width + 5));
  roads.forEach((r, i) => p.line(sms[i], tone(base, -0.16), r.width + 1.6));
  roads.forEach((r, i) => p.line(sms[i], base, r.width - 2));
  roads.forEach((r, i) => p.line(sms[i], tone(base, 0.14), r.width - 7));
  roads.forEach((r) => {
    const rr = rng(r.seed), seg = sampleSmooth(r.pts, 12);
    for (let i = 0; i < seg.length; i++) { const [x, y] = seg[i]; p.seg(x - 1, y - r.width * 0.3 + (rr() - 0.5) * 3, x + 3, y - r.width * 0.3 + 4 + (rr() - 0.5) * 3, 'rgba(110,80,50,0.3)', 1.1); if (rr() < 0.5) p.seg(x + 2, y + r.width * 0.1, x + 4, y + r.width * 0.1 + 3, 'rgba(110,80,50,0.3)', 1); }
  });
}
export function roadPath(p: Pen, pts: [number, number][], width: number, e: Env, seed: number): void { roadSet(p, [{ pts, width, seed }], e); }
function smooth(pts: [number, number][]): string {
  let s = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; s += ` Q${pts[i][0]} ${pts[i][1]} ${mx} ${my}`; }
  const l = pts[pts.length - 1]; return s + ` L${l[0]} ${l[1]}`;
}
function sampleSmooth(pts: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return out;
}
export function fenceRun(p: Pen, x: number, y: number, w: number, e: Env): void {
  const c = e.season === 3 ? '#e6e0d0' : '#c08a52';
  p.seg(x, y - 9, x + w, y - 9, INK, 6); p.seg(x, y - 9, x + w, y - 9, c, 3);
  p.seg(x, y - 3, x + w, y - 3, INK, 6); p.seg(x, y - 3, x + w, y - 3, c, 3);
  for (let px = x; px <= x + w + 0.1; px += 14) p.rect(px - 2.4, -14 + y, 4.8, 16, 1.6, p.hgrad(px - 2.4, 4.8, mix(c, '#fff', 0.3), c), INK, 2);
}
export function flowers(p: Pen, x: number, y: number, e: Env, seed: number): void {
  if (e.season === 3) return;
  const se = pal(e);
  const cols = [se.bloom, '#ffffff', '#f6d15a'];
  for (let i = 0; i < 3; i++) { p.seg(x + i * 5, y, x + i * 5, y - 4, '#4a9a3a', 1.4); p.circle(x + i * 5, y - 5, 2.3, cols[(seed + i) % 3], INK, 1); }
}
export function grassTuft(p: Pen, x: number, y: number, e: Env, seed: number): void {
  const se = pal(e);
  for (let i = 0; i < 3; i++) p.seg(x + (i - 1) * 3, y, x + (i - 1) * 3.6 + ((seed + i) % 3 - 1), y - 6 - (i % 2) * 2, se.leaf[1], 1.8);
}
void rgba; void tau;
