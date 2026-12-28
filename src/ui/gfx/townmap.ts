// 渡口小镇地图：一张连贯的画，而不是格子。规则上仍是 5×6 个地块，建造状态才显示可建位置。
import { TOWN_COLS, TOWN_ROWS } from '../../core/data/buildings';
import { INK, Pen, rng, tone, rgba as rgbaOf } from './pen';
import { groundImage, tileGround } from './scenery';
import { vignette } from './festival';
import { drawGroundRoads, sampleDense, type RoadDef } from './groundroad';
import { SEASON, pal } from './palette';
import { bamboo, bridge, cloud, fenceRun, flowers, grassTuft, hills, lampPost, mist, ripple, river, rock, sky, tree, well, type Env, reeds } from './landscape';

export const PX = 76;         // 水平拉伸的基准：px / PX = 横向拉伸倍数（宽屏时把聚落铺开）
export const TOP = 92;        // 地块区域上沿（其上是远山与江面）
export const MAP_W = 390;     // 布局基准宽度
const BASE_Y = 216, ROW_DY = 92;
export const MAP_H = BASE_Y + (TOWN_ROWS - 1) * ROW_DY + 78;
export const SPRITE_SCALE = 0.86;
export const WELL_Y = 352;

/** 渡口聚落的布局：地块编号（行 × 5 + 列）、相邻关系、存档都不变，只有显示坐标按聚落来排——
 *  左边一簇（0-2 列）挨得近，主街从码头往南弯，右边一簇（3-4 列）疏一些；行与行之间前后错落。 */
const FX = [46, 120, 190, 262, 336];
const JX = [[-4, 4, -8, 8, -6], [8, -4, 8, -8, 6], [-4, 6, -10, 4, -8], [6, -4, 6, -10, 8], [-6, 4, -4, 8, -6], [4, -6, 8, -4, 4]];
const JY = [[12, -8, 20, -12, 8], [-6, 18, -14, 20, -10], [12, -14, 8, -12, 18], [-12, 14, -18, 10, -8], [16, -12, 10, -20, 14], [-8, 12, -10, 16, -6]];
/** 地块 i 的落脚点（地图坐标）。gx0 是布局区左缘，px/PX 是横向拉伸倍数。 */
export function tileGeom(i: number, gx0: number, px = PX): { cx: number; base: number; col: number; row: number } {
  const col = i % TOWN_COLS, row = Math.floor(i / TOWN_COLS), kx = px / PX;
  return { cx: gx0 + (FX[col] + JX[row][col]) * kx, base: BASE_Y + row * ROW_DY + JY[row][col], col, row };
}
/** 第 rows 行以后（未开辟）的雾从这里开始 */
export function fogY(rows: number): number { return BASE_Y + rows * ROW_DY - 74; }
/** 主街中线折点：从码头进镇，弯弯地向南，在两簇房子之间。 */
export function mainRoadPts(gx0: number, px: number, H: number): [number, number][] {
  const k = px / PX, X = (u: number): number => gx0 + u * k;
  return [[X(206), 148], [X(213), 214], [X(205), 284], [X(224), WELL_Y - 4], [X(212), 426], [X(230), 500], [X(214), 576], [X(228), 650], [X(216), H - 26]];
}
/** 沿折线（与绘制同样的二次平滑）取密集采样点 */
export function sampleRoad(pts: [number, number][], per = 8): [number, number][] { return sampleDense(pts, Math.max(2, 40 / per)); }
/** 主街在高度 y 处的 x */
export function roadXAt(samples: [number, number][], y: number): number {
  for (let i = 1; i < samples.length; i++) if (samples[i][1] >= y) { const a = samples[i - 1], b = samples[i], t = (y - a[1]) / Math.max(0.001, b[1] - a[1]); return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, t)); }
  return samples[samples.length - 1][0];
}
export function gridX0(w: number, px = PX): number { return (w - MAP_W * (px / PX)) / 2; }
export function harborX(gx0: number, px = PX): number { return gx0 + 205 * (px / PX); }

/** 建筑的门口：路通到这里；yard 画在脚下 */
export interface Door { i: number; x: number; y: number; w: number; id: string; L: number }

/** 静态底图：天、山、江、港湾、地面、路、院落、固定小品。 */
export function drawTownBg(p: Pen, W: number, H: number, e: Env, PX = 76, gridW = W, doors: Door[] = [], extra?: (p: Pen) => void): void {
  const se = pal(e);
  const gx0 = gridX0(gridW, PX), kx = PX / 76;
  sky(p, 0, 0, W, 90, e, 0);
  hills(p, 0, 22, W, 54, e, 7);
  // 对岸：小树与远屋
  const r = rng(11 + e.season);
  for (let x = 6; x < W; x += 26 + r() * 20) tree(p, x, 70 + r() * 4, 0.5 + r() * 0.2, r() < 0.3 ? 1 : 0, e, Math.floor(r() * 99));
  river(p, 0, 70, W, 26, e, 0);
  // 地面
  const gTop = 92;
  p.rect(0, gTop, W, H - gTop, 0, p.vgrad(gTop, H - gTop, se.grass[0], se.grass[1], se.grass[2]));
  if (e.season < 3 && !e.festive) tileGround(p.c, 'grass', 0, gTop, W, H - gTop, 110, e.season === 2 ? 0.36 : 0.55);   // 冬天、春节雪地用代码画的蓝白，不盖绿草纹理
  p.seg(0, gTop, W, gTop, INK, 3);
  // 水彩的晕染：地面上一团团深浅不一的淡色，边缘柔和
  { const rb = rng(500 + e.season); for (let i = 0; i < Math.round(W / 9); i++) { const x = rb() * W, y = gTop + 10 + rb() * (H - gTop - 20), rr = 24 + rb() * 54, t = rb(); p.oval(x, y, rr, rr * (0.45 + rb() * 0.3), t < 0.5 ? rgbaOf(se.grass[2], 0.16) : t < 0.8 ? rgbaOf(se.grass[0], 0.2) : rgbaOf(se.path, 0.12)); } }
  // 港湾：从江面向下凹进，在聚落正中
  const dockX = harborX(gx0, PX);
  p.path(`M${dockX - 66} 94 Q${dockX - 70} 138 ${dockX - 34} 152 Q${dockX} 162 ${dockX + 34} 152 Q${dockX + 70} 138 ${dockX + 66} 94 Z`, p.vgrad(86, 80, se.water[0], se.water[1]), INK, 3);
  p.path(`M${dockX - 52} 122 Q${dockX - 42} 114 ${dockX - 28} 120`, undefined, 'rgba(255,255,255,0.55)', 2);
  // 左侧水渠（从江面引下来）：贴着左缘
  p.rect(2, 94, 14, H - 120, 6, p.vgrad(94, H, se.water[0], se.water[1]), INK, 2.4);
  p.seg(7, 100, 7, H - 40, 'rgba(255,255,255,0.35)', 2);
  // 院落：每座房子脚下踩实的泥地（外圈渐隐），不像贴纸浮在草上
  for (const d of doors) yardPatch(p, d, e);
  // 道路：主街 + 只通到门口的支路，全部是铺在地上的土路 / 石板，没有描边
  const main = mainRoadPts(gx0, PX, H), ms = sampleRoad(main);
  const roads: RoadDef[] = [{ pts: main, width: 30, seed: 200, stone: 0.62 }];
  const byI = new Map(doors.map((d) => [d.i, d] as const));
  for (const d of doors) {
    const col = d.i % TOWN_COLS, f: [number, number] = [d.x, d.y + 1];
    let from: [number, number];
    const nb = byI.get(d.i + (col < 2 ? 1 : col > 3 ? -1 : 0));
    if (col === 2 || col === 3 || !nb) from = [roadXAt(ms, f[1] - 4), f[1] - 4];
    else from = [nb.x, nb.y + 3];
    const mid: [number, number] = [(from[0] + f[0]) / 2 + (d.i % 3 - 1) * 5, Math.max(from[1], f[1]) + 6 + (d.i % 4) * 2];
    roads.push({ pts: [from, mid, f], width: 15 + (d.id === 'dock' || d.id === 'market' ? 3 : 0), seed: 300 + d.i, door: true, join: true });
  }
  drawGroundRoads(p, roads, e);
  // 路心的小广场与水井（主街的第二个弯）：一块不规则的石板地
  { const wy = WELL_Y, wx = roadXAt(ms, wy), rr = rng(41); const blob: [number, number][] = []; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, rad = 1 + (rr() - 0.5) * 0.28; blob.push([wx + Math.cos(a) * 34 * rad * kx, wy + 8 + Math.sin(a) * 15 * rad]); }
    fillBlob(p, blob, e); well(p, wx, wy + 10, 0.9, e); }
  { const a1 = roadXAt(ms, 280), a2 = roadXAt(ms, 470); lampPost(p, a1 + 16, 284, 0.9, e.festive, 0); lampPost(p, a2 - 16, 474, 0.9, e.festive, 0); }
  const dk = doors.find((d) => d.id === 'dock');
  rock(p, W - 16, 330, 0.8); rock(p, 40, H - 30, 0.7);
  fenceRun(p, 24, H - 12, W - 48, e);
  for (let i = 0; i < 4; i++) bamboo(p, W - 14 - i * 12, 150 + i * 6, 0.7, e, i, 0);
  for (let x = 40; x < W - 20; x += 54 + r() * 30) { flowers(p, x, H - 22 + r() * 6, e, Math.floor(r() * 9)); grassTuft(p, x + 14, H - 26, e, Math.floor(r() * 9)); }
  // 岸边芦苇
  for (const x of [20, dockX - 76, dockX + 76, W - 30]) reeds(p, x, 98, 0.8, 0, e);
  void dk;
  // 小桥：左岸水渠上
  bridge(p, 0, 436, 24);
  // 夜（春节、中秋）：四周压暗的暗角——只压远处的地和水，房子和人是后画的，保持原色
  if (e.festive || e.moon) vignette(p.c, 0, gTop, W, H - gTop, e.festive ? '14,24,108' : '20,30,110', e.festive ? 0.46 : 0.24);
  extra?.(p);       // 节庆里不动的那部分（暖光、艾草、月亮……）画在暗角之后，不被压暗
}
/** 一块不规则的石板地（填石板纹理，边缘用外圈渐隐） */
function fillBlob(p: Pen, pts: [number, number][], e: Env): void {
  const c = p.c, trace = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const m = pts[i], n = pts[(i + 1) % pts.length]; c.quadraticCurveTo(m[0], m[1], (m[0] + n[0]) / 2, (m[1] + n[1]) / 2); } c.closePath(); };
  const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  for (const [k, a] of [[1.3, 0.16], [1.12, 0.3]] as const) { c.save(); c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy); trace(); c.fillStyle = `rgba(110,86,56,${a})`; c.fill(); c.restore(); }
  c.save(); trace(); c.clip();
  const im = groundImage('stone'), snowy = e.season === 3 || e.festive;
  if (im) for (let yy = cy - 40; yy < cy + 40; yy += 78) for (let xx = cx - 60; xx < cx + 60; xx += 78) c.drawImage(im, xx, yy, 78.5, 78.5); else { c.fillStyle = '#d8c9a6'; c.fillRect(cx - 60, cy - 40, 120, 80); }
  if (snowy) { c.fillStyle = e.festive ? 'rgba(226,236,255,0.5)' : 'rgba(246,249,255,0.5)'; c.fillRect(cx - 60, cy - 40, 120, 80); }
  c.restore();
}
/** 房子脚下的踩实的泥地：几层由大到小、由淡到实的椭圆，边缘渐隐，再撒几颗石子和草 */
function yardPatch(p: Pen, d: Door, e: Env): void {
  const se = pal(e), snowy = e.season === 3 || e.festive, c = p.c;
  const rx = d.w * 0.62, ry = rx * 0.26, cy = d.y + 2;
  const earth = snowy ? (e.festive ? '210,222,246' : '240,246,255') : '132,102,66';
  for (const [k, a] of [[1.35, 0.1], [1.15, 0.16], [0.95, 0.24], [0.74, 0.3]] as const) { c.beginPath(); c.save(); c.translate(d.x, cy); c.scale(k * rx, k * ry); c.arc(0, 0, 1, 0, Math.PI * 2); c.restore(); c.fillStyle = `rgba(${earth},${a})`; c.fill(); }
  const rr = rng(d.i * 13 + 5);
  for (let k = 0; k < 7; k++) { const a = rr() * Math.PI * 2, rad = 0.75 + rr() * 0.5, x = d.x + Math.cos(a) * rx * rad, y = cy + Math.sin(a) * ry * rad; if (rr() < 0.5) p.oval(x, y, 1.5 + rr() * 1.8, 1 + rr(), snowy ? 'rgba(244,248,255,0.9)' : tone('#a49c90', rr() * 0.2), 'rgba(70,52,42,0.3)', 0.5); else for (let q = -1; q <= 1; q++) p.seg(x + q * 2, y, x + q * 2.4, y - 3.5 - rr() * 2, snowy ? 'rgba(226,236,250,0.9)' : se.leaf[1], 1); }
}
/** 会动的背景：云、江面波光、水鸟、薄雾 */
export function drawTownLive(p: Pen, W: number, e: Env, t: number, gx0: number, PX = 76): void {
  const dockX = harborX(gx0, PX);
  cloud(p, ((t * 4 + 60) % (W + 120)) - 60, 14, 0.8, e); cloud(p, ((t * 2.6 + 250) % (W + 120)) - 60, 30, 0.6, e);
  const c = e.festive ? 'rgba(255,220,140,0.55)' : 'rgba(255,255,255,0.7)';
  for (let i = 0; i < Math.round(W / 40); i++) { const wx = ((i * 61 + t * 16) % (W + 30)) - 15, wy = 76 + (i * 7) % 14; p.path(`M${wx} ${wy} q5 -3 10 0 t10 0`, undefined, c, 1.8); }
  ripple(p, dockX - 20, 120, t, e); ripple(p, dockX + 24, 128, t + 0.5, e);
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
