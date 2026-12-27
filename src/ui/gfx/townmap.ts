// 渡口小镇地图：一张连贯的画，而不是格子。规则上仍是 5×6 个地块，建造状态才显示可建位置。
import { TOWN_COLS, TOWN_ROWS } from '../../core/data/buildings';
import { INK, Pen, rng, tone } from './pen';
import { SEASON } from './palette';
import { bamboo, bridge, roadPath, cloud, fenceRun, flowers, grassTuft, hills, lampPost, mist, ripple, river, rock, sky, tree, well, type Env, reeds } from './landscape';

export const PX = 76;         // 地块宽
export const PY = 72;         // 地块高
export const TOP = 92;        // 地块区域上沿（其上是远山与江面）
export const MAP_W = TOWN_COLS * PX + 10;   // 基准宽度 390
export const MAP_H = TOP + TOWN_ROWS * PY + 18;
export const SPRITE_SCALE = 0.64;

/** 地块 i 的中心偏移（地图坐标，gx0 为地块区左缘）；base 是建筑落脚点 */
export function tileGeom(i: number, gx0: number, px = PX): { cx: number; base: number; col: number; row: number } {
  const col = i % TOWN_COLS, row = Math.floor(i / TOWN_COLS);
  return { cx: gx0 + col * px + px / 2, base: TOP + row * PY + PY - 12, col, row };
}
export function gridX0(w: number, px = PX): number { return (w - TOWN_COLS * px) / 2; }

/** 静态底图：天、山、江、港湾、地面、路、固定小品。 */
export function drawTownBg(p: Pen, W: number, H: number, e: Env, PX = 76, gridW = W): void {
  const se = SEASON[e.season];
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
  p.seg(0, gTop, W, gTop, INK, 3);
  for (let i = 0; i < Math.round(W / 14); i++) { const x = r() * W, y = gTop + 8 + r() * (H - gTop - 20); p.oval(x, y, 16 + r() * 22, 5 + r() * 5, 'rgba(255,255,255,0.10)'); }
  // 港湾：从江面向下凹进，在码头（第 3 列）处
  const dockX = gx0 + 2 * PX + PX / 2;
  p.path(`M${dockX - 62} 94 Q${dockX - 64} ${TOP + 36} ${dockX - 30} ${TOP + 50} Q${dockX} ${TOP + 58} ${dockX + 30} ${TOP + 50} Q${dockX + 64} ${TOP + 36} ${dockX + 62} 94 Z`, p.vgrad(86, 70, se.water[0], se.water[1]), INK, 3);
  p.path(`M${dockX - 50} ${TOP + 16} Q${dockX - 40} ${TOP + 8} ${dockX - 26} ${TOP + 14}`, undefined, 'rgba(255,255,255,0.55)', 2);
  // 左侧水渠（从江面引下来）
  p.rect(6, 94, 18, H - 120, 6, p.vgrad(94, H, se.water[0], se.water[1]), INK, 2.6);
  p.seg(11, 100, 11, H - 40, 'rgba(255,255,255,0.35)', 2);
  // 道路：每行屋前一条略带起伏的石板路 + 中央一条竖路（绕过水井）
  const pathY = (row: number) => TOP + row * PY + PY - 8;
  const wob = (row: number, x: number) => Math.sin(x * 0.021 + row * 1.7) * 2.6;
  for (let row = 0; row < TOWN_ROWS; row++) {
    const pts: [number, number][] = [];
    for (let x = 26; x <= W - 10; x += 38) pts.push([x, pathY(row) + 5 + wob(row, x)]);
    roadPath(p, pts, 12, e, 100 + row);
  }
  const vx = gx0 + 3 * PX;
  roadPath(p, [[vx - 4, TOP + 6], [vx + 3, TOP + PY * 1.5], [vx - 3, TOP + PY * 3], [vx + 4, TOP + PY * 4.5], [vx, H - 22]], 13, e, 200);
  // 小品：桥、井、石、灯、栅栏、竹
  bridge(p, 2, pathY(2) + 12, 28);
  well(p, gx0 + 3 * PX + 1, pathY(2) + 2, 0.85);
  lampPost(p, gx0 + 3 * PX - 20, pathY(1) + 8, 0.8, e.festive, 0);
  lampPost(p, gx0 + 3 * PX + 22, pathY(4) + 8, 0.8, e.festive, 0);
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
