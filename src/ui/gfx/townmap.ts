// 渡口小镇地图：一张连贯的画，而不是格子。规则上仍是 5×6 个地块，建造状态才显示可建位置。
import { TOWN_COLS, TOWN_ROWS } from '../../core/data/buildings';
import { INK, Pen, rng, tone, rgba as rgbaOf } from './pen';
import { tileGround } from './scenery';
import { SEASON, pal } from './palette';
import { bamboo, bridge, roadSet, type RoadDef, cloud, fenceRun, flowers, grassTuft, hills, lampPost, mist, ripple, river, rock, sky, tree, well, type Env, reeds } from './landscape';

export const PX = 76;         // 地块宽
export const PY = 72;         // 地块高
export const TOP = 92;        // 地块区域上沿（其上是远山与江面）
export const MAP_W = TOWN_COLS * PX + 10;   // 基准宽度 390
export const MAP_H = TOP + TOWN_ROWS * PY + 18;
export const SPRITE_SCALE = 0.64;

/** 地块 i 的落脚点（地图坐标，gx0 为地块区左缘）：同一行里前后、左右错落，不排成一条线。 */
export function tileGeom(i: number, gx0: number, px = PX): { cx: number; base: number; col: number; row: number } {
  const col = i % TOWN_COLS, row = Math.floor(i / TOWN_COLS);
  let jx = (((i * 37 + 11) % 5) - 2) * 3.2;
  if (col === 0) jx = Math.abs(jx) + 2; else if (col === TOWN_COLS - 1) jx = -Math.abs(jx) - 2;
  const stagger = row % 2 ? (col >= 3 ? -7 : 7) * (px / PX) : 0;
  const jy = (((i * 53 + 5) % 7) - 3) * 2.8;
  return { cx: gx0 + col * px + px / 2 + jx + stagger, base: TOP + row * PY + PY - 12 + jy, col, row };
}
/** 主街中线折点：从码头前进镇，弯弯地向南，沿第 3、4 列之间。 */
export function mainRoadPts(gx0: number, px: number, H: number): [number, number][] {
  const xb = gx0 + 3 * px, d = tileGeom(2, gx0, px);
  return [[d.cx + 4, d.base + 8], [xb - 2, TOP + PY * 1.25], [xb + 12, TOP + PY * 2.0], [xb - 10, TOP + PY * 2.9], [xb + 12, TOP + PY * 3.9], [xb - 8, TOP + PY * 4.8], [xb + 6, TOP + PY * 5.5], [xb, H - 22]];
}
/** 沿折线（与绘制同样的二次平滑）取密集采样点 */
export function sampleRoad(pts: [number, number][], per = 8): [number, number][] {
  const out: [number, number][] = [];
  let [cx, cy] = pts[0];
  out.push([cx, cy]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    for (let k = 1; k <= per; k++) { const t = k / per, u = 1 - t; out.push([u * u * cx + 2 * u * t * pts[i][0] + t * t * mx, u * u * cy + 2 * u * t * pts[i][1] + t * t * my]); }
    cx = mx; cy = my;
  }
  const l = pts[pts.length - 1]; out.push([l[0], l[1]]);
  return out;
}
/** 主街在高度 y 处的 x */
export function roadXAt(samples: [number, number][], y: number): number {
  for (let i = 1; i < samples.length; i++) if (samples[i][1] >= y) { const a = samples[i - 1], b = samples[i], t = (y - a[1]) / Math.max(0.001, b[1] - a[1]); return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, t)); }
  return samples[samples.length - 1][0];
}
export function gridX0(w: number, px = PX): number { return (w - TOWN_COLS * px) / 2; }

/** 静态底图：天、山、江、港湾、地面、路、固定小品。 */
export function drawTownBg(p: Pen, W: number, H: number, e: Env, PX = 76, gridW = W): void {
  const se = pal(e);
  const gx0 = gridX0(gridW, PX);
  sky(p, 0, 0, W, 90, e, 0);
  hills(p, 0, 22, W, 54, e, 7);
  // 对岸：小树与远屋
  const r = rng(11 + e.season);
  for (let x = 6; x < W; x += 26 + r() * 20) tree(p, x, 70 + r() * 4, 0.5 + r() * 0.2, r() < 0.3 ? 1 : 0, e, Math.floor(r() * 99));
  river(p, 0, 70, W, 26, e, 0);
  // 地面
  const gTop = 92;
  p.rect(0, gTop, W, H - gTop, 0, p.vgrad(gTop, H - gTop, se.grass[0], se.grass[1], se.grass[2]));
  if (e.season < 3 && !e.festive) tileGround(p.c, 'grass', 0, gTop, W, H - gTop, 110, e.season === 2 ? 0.36 : 0.55);   // 冬天、春节雪地用代码画的蓝白，不盖绿草纹理   // 手绘草地纹理压在渐变上（没有纹理就只有渐变）
  p.seg(0, gTop, W, gTop, INK, 3);
  // 水彩的晕染：地面上一团团深浅不一的淡色，边缘柔和
  { const rb = rng(500 + e.season); for (let i = 0; i < Math.round(W / 9); i++) { const x = rb() * W, y = gTop + 10 + rb() * (H - gTop - 20), rr = 24 + rb() * 54, t = rb(); p.oval(x, y, rr, rr * (0.45 + rb() * 0.3), t < 0.5 ? rgbaOf(se.grass[2], 0.16) : t < 0.8 ? rgbaOf(se.grass[0], 0.2) : rgbaOf(se.path, 0.12)); } }
  for (let i = 0; i < Math.round(W / 14); i++) { const x = r() * W, y = gTop + 8 + r() * (H - gTop - 20); p.oval(x, y, 16 + r() * 22, 5 + r() * 5, 'rgba(255,255,255,0.10)'); }
  // 港湾：从江面向下凹进，在码头（第 3 列）处
  const dockX = gx0 + 2 * PX + PX / 2;
  p.path(`M${dockX - 62} 94 Q${dockX - 64} ${TOP + 36} ${dockX - 30} ${TOP + 50} Q${dockX} ${TOP + 58} ${dockX + 30} ${TOP + 50} Q${dockX + 64} ${TOP + 36} ${dockX + 62} 94 Z`, p.vgrad(86, 70, se.water[0], se.water[1]), INK, 3);
  p.path(`M${dockX - 50} ${TOP + 16} Q${dockX - 40} ${TOP + 8} ${dockX - 26} ${TOP + 14}`, undefined, 'rgba(255,255,255,0.55)', 2);
  // 左侧水渠（从江面引下来）
  p.rect(6, 94, 18, H - 120, 6, p.vgrad(94, H, se.water[0], se.water[1]), INK, 2.6);
  p.seg(11, 100, 11, H - 40, 'rgba(255,255,255,0.35)', 2);
  // 道路：一条弯的主街从码头进镇；支路接到各户门前（左右两侧各一路相连，不拉成平行的横街）
  const main = mainRoadPts(gx0, PX, H), ms = sampleRoad(main);
  const roads: RoadDef[] = [{ pts: main, width: 15, seed: 200 }];
  for (let i = 0; i < TOWN_COLS * TOWN_ROWS; i++) {
    const g = tileGeom(i, gx0, PX), f: [number, number] = [g.cx, g.base + 7];
    let from: [number, number];
    if (g.col === 2 || g.col === 3) from = [roadXAt(ms, f[1]), f[1] + 1];
    else { const nb = tileGeom(i + (g.col < 2 ? 1 : -1), gx0, PX); from = [nb.cx, nb.base + 7]; }
    const mid: [number, number] = [(from[0] + f[0]) / 2, Math.max(from[1], f[1]) + 5 + (i % 3) * 1.5];
    roads.push({ pts: [from, mid, f], width: 7, seed: 300 + i });
  }
  // 桥头：左岸水渠上的小桥，接到第 4 行第 1 列
  { const g = tileGeom(3 * TOWN_COLS, gx0, PX), by = g.base + 8; roads.push({ pts: [[24, by + 4], [(24 + g.cx) / 2, by + 8], [g.cx, g.base + 7]], width: 8, seed: 77 }); }
  roadSet(p, roads, e);
  // 路心小广场与水井（主街第二个弯）
  { const wy = TOP + PY * 2.45, wx = roadXAt(ms, wy); p.oval(wx, wy + 6, 30, 12, tone(se.path, -0.08), INK, 2.4); p.oval(wx, wy + 5, 25, 9, tone(se.path, 0.1)); for (let k = 0; k < 9; k++) p.seg(wx - 20 + k * 5, wy + 3 + (k % 3) * 3, wx - 16 + k * 5, wy + 4 + (k % 3) * 3, 'rgba(110,80,50,0.25)', 1); well(p, wx, wy + 8, 0.82, e); }
  const pathY = (row: number) => TOP + row * PY + PY - 8;
  bridge(p, 2, tileGeom(3 * TOWN_COLS, gx0, PX).base + 14, 28);
  { const a1 = roadXAt(ms, TOP + PY * 1.5), a2 = roadXAt(ms, TOP + PY * 4.3); lampPost(p, a1 + 14, TOP + PY * 1.5 + 4, 0.8, e.festive, 0); lampPost(p, a2 - 14, TOP + PY * 4.3 + 4, 0.8, e.festive, 0); }
  rock(p, W - 16, pathY(3) + 14, 0.8); rock(p, 40, H - 30, 0.7);
  fenceRun(p, 30, H - 12, W - 60, e);
  for (let i = 0; i < 4; i++) bamboo(p, W - 14 - i * 12, TOP + 40 + i * 6, 0.6, e, i, 0);
  for (let x = 40; x < W - 20; x += 54 + r() * 30) { flowers(p, x, H - 22 + r() * 6, e, Math.floor(r() * 9)); grassTuft(p, x + 14, H - 26, e, Math.floor(r() * 9)); }
  // 岸边芦苇
  for (const x of [20, dockX - 70, dockX + 70, W - 30]) reeds(p, x, 96, 0.8, 0, e);
}
/** 会动的背景：云、江面波光、水鸟、薄雾 */
export function drawTownLive(p: Pen, W: number, e: Env, t: number, gx0: number, PX = 76): void {
  const dockX = gx0 + 2 * PX + PX / 2;
  cloud(p, ((t * 4 + 60) % (W + 120)) - 60, 14, 0.8, e); cloud(p, ((t * 2.6 + 250) % (W + 120)) - 60, 30, 0.6, e);
  const c = e.festive ? 'rgba(255,220,140,0.55)' : 'rgba(255,255,255,0.7)';
  for (let i = 0; i < Math.round(W / 40); i++) { const wx = ((i * 61 + t * 16) % (W + 30)) - 15, wy = 76 + (i * 7) % 14; p.path(`M${wx} ${wy} q5 -3 10 0 t10 0`, undefined, c, 1.8); }
  ripple(p, dockX - 20, TOP + 28, t, e); ripple(p, dockX + 24, TOP + 34, t + 0.5, e);
  // 江上帆影
  const bx = ((t * 8) % (W + 100)) - 50;
  p.path(`M${bx - 18} 82 L${bx + 18} 82 L${bx + 12} 89 L${bx - 12} 89 Z`, '#a8683a', INK, 2.2);
  p.seg(bx, 82, bx, 62, INK, 2.2); p.poly([bx + 1, 63, bx + 15, 76, bx + 1, 78], '#fbf1d4', INK, 2);
  mist(p, 0, 60, W, 40, t, 0.28);
  if (!e.festive && e.season !== 3) for (let i = 0; i < 3; i++) { const bxx = ((t * 20 + i * 110) % (W + 60)) - 30, by = 40 + Math.sin(t * 2 + i) * 4 + i * 6; p.path(`M${bxx - 5} ${by} q3 -3 5 0 q2 -3 5 0`, undefined, INK, 1.6); }
}
export function drawLockedFog(p: Pen, W: number, y0: number, H: number, t: number): void {
  const g = p.vgrad(y0, H - y0, 'rgba(235,240,238,0.88)', 'rgba(220,230,228,0.78)');
  p.rect(0, y0, W, H - y0, 0, g);
  for (let i = 0; i < 5; i++) p.oval(((t * 6 + i * 90) % (W + 100)) - 50, y0 + 12 + i * 8, 70, 9, 'rgba(255,255,255,0.7)');
}
void tone;
