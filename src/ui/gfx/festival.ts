// 节庆装扮：春节（雪夜、灯笼、烟花、窗花春联在建筑里）、清明、端午、中秋。全部用 Pen 画。
import { INK, Pen, tau } from './pen';
import { blit, newCanvas, sprite } from './cache';
import { drawFest } from './scenery';
import { GOLD, RED, WOOD } from './palette';
import { lantern } from './buildings';

export type Decor = 'spring' | 'qingming' | 'duanwu' | 'zhongqiu';

/** 夜色：整片罩一层靛蓝，之后再画的灯光才亮得起来。 */
export function nightWash(p: Pen, x: number, y: number, w: number, h: number, a = 0.36, col = '18,22,64'): void {
  p.rect(x, y, w, h, 0, p.vgrad(y, h, `rgba(${col},${a * 0.8})`, `rgba(${col},${a})`));
}
/** 椭圆形光斑（地面上的一摊光）：用缩放把圆形径向渐变压扁，边缘渐隐到全透明 */
export function glowOval(p: Pen, x: number, y: number, rx: number, ry: number, a = 0.4, col = '255,196,100'): void {
  const c = p.c; c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.45})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, tau); c.fill(); c.restore();
}
/** 四周压暗的暗角（只压远处，中间不动）：夜色靠它和天、水、地的底色来出，不在房子和人身上罩一层 */
export function vignette(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col = '14,22,92', a = 0.34): void {
  const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2;
  const g = c.createRadialGradient(cx, cy, R * 0.42, cx, cy, R); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`);
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
/** 鞭炮炸开：短促的亮闪 + 一圈火星 + 随后飘起的青烟。u 是炸开后的进度 0~1 */
export function crackerBurst(p: Pen, x: number, y: number, u: number): void {
  const c = p.c, tex = sparkTexture(1), tex2 = sparkTexture(0);
  if (u < 0.35 && tex) { const k = 1 - u / 0.35; c.globalAlpha = k; c.drawImage(tex, x - 16, y - 16, 32, 32); c.globalAlpha = 1; for (let i = 0; i < 10; i++) { const a = i * 0.63 + u * 2, r = 6 + u * 46; if (tex2) { c.globalAlpha = k; c.drawImage(tex2, x + Math.cos(a) * r - 3, y + Math.sin(a) * r * 0.8 - 3 + u * 10, 6, 6); c.globalAlpha = 1; } } }
  for (let i = 0; i < 3; i++) { const k = Math.max(0, Math.min(1, (u - 0.1 - i * 0.08) / 0.7)); if (k <= 0 || k >= 1) continue; p.circle(x + Math.sin(k * 4 + i) * 5, y - k * 26, 4 + k * 8, `rgba(236,236,232,${0.5 * (1 - k)})`); }
}
const glowTex = new Map<string, HTMLCanvasElement | null>();
/** 光晕：每种颜色预先画一张柔和的径向渐变小图，之后每次只是一次 drawImage（每帧要画几十个，现建渐变太贵） */
function glowTexture(col = '255,196,100'): HTMLCanvasElement | null {
  if (glowTex.has(col)) return glowTex.get(col)!;
  const cv = newCanvas(64, 64);
  if (cv) { const c = cv.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.35, `rgba(${col},0.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  glowTex.set(col, cv); return cv;
}
export function glow(p: Pen, x: number, y: number, r: number, a = 0.4, col = '255,196,100'): void {
  const tex = glowTexture(col), c = p.c;
  if (!tex) { p.circle(x, y, r, p.radial(x, y, r, `rgba(${col},${a})`, `rgba(${col},0)`)); return; }
  const ga = c.globalAlpha; c.globalAlpha = ga * Math.min(1, a); c.drawImage(tex, x - r, y - r, r * 2, r * 2); c.globalAlpha = ga;
}
const SPARK = ['#ff6a4a', '#ffd25a', '#ff9ad0', '#7ad8ff', '#a8ff8a', '#ffffff'];
/** 每种颜色预先画好一颗火星（亮芯 + 柔边），烟花里的每个粒子只做一次 drawImage */
const sparkTex: (HTMLCanvasElement | null)[] = [];
function sparkTexture(i: number): HTMLCanvasElement | null {
  if (sparkTex[i] !== undefined) return sparkTex[i];
  const cv = newCanvas(24, 24); if (!cv) return (sparkTex[i] = null);
  const c = cv.getContext('2d')!, g = c.createRadialGradient(12, 12, 0, 12, 12, 12);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, '#ffffff'); g.addColorStop(0.42, SPARK[i]); g.addColorStop(0.78, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 24, 24); return (sparkTex[i] = cv);
}
const FW_R = 80, FW_FRAMES = 14;
/** 一朵烟花在进度 u 时的样子，画在以 (0,0) 为中心的坐标里：中心一团光晕、放射的火星尾巴、火星头。 */
function drawBurst(p: Pen, u: number, ci: number, cj: number, rot: number): void {
  const c = p.c, fade = Math.max(0, 1 - u * u), tex = glowTexture('255,210,140');
  if (fade <= 0.02) return;
  if (tex && fade > 0.35) { const gr = FW_R * 0.62 * (0.5 + u * 0.6); c.globalAlpha = Math.min(1, 0.3 * fade * 1.6); c.drawImage(tex, -gr, -gr, gr * 2, gr * 2); }
  const N = 28, e = Math.min(1, u * 1.6), ease = 1 - (1 - e) * (1 - e), sz = 7 * fade + 3.5;
  const ta = sparkTexture(ci), tb = sparkTexture(cj), tip = (i: number) => { const a = (i / N) * tau + rot, sp = 0.7 + ((i * 7) % 5) * 0.08, rr = FW_R * sp * ease; return [Math.cos(a) * rr, Math.sin(a) * rr + u * u * 26, a, rr] as const; };
  c.lineCap = 'round'; c.lineWidth = 1.7; c.globalAlpha = fade * 0.7; c.strokeStyle = SPARK[ci]; c.beginPath();
  for (let i = 0; i < N; i++) { const [x, y, a, rr] = tip(i), tl = Math.min(rr, 8 + 20 * fade); c.moveTo(x - Math.cos(a) * tl, y - Math.sin(a) * tl); c.lineTo(x, y); }
  c.stroke();
  c.globalAlpha = fade;
  for (let i = 0; i < N; i++) { const [x, y] = tip(i), tx = i % 2 ? ta : tb; if (tx) c.drawImage(tx, x - sz / 2, y - sz / 2, sz, sz); }
  c.globalAlpha = 1;
}
/** 烟花：每枚周期约 3.4 秒，升空一道光，再炸成一圈火星，向下垂落、渐隐。
 *  炸开之后的每一帧都是预先画好的小图（6 种颜色 × 14 帧，用到才画），每帧每朵只一次 drawImage——手机上不卡。 */
export function fireworks(p: Pen, x0: number, x1: number, yTop: number, yBot: number, t: number, n = 3): void {
  const c = p.c;
  for (let b = 0; b < n; b++) {
    const P = 3.4, off = b * (P / n) + b * 0.37, cyc = Math.floor((t + off) / P), k = ((t + off) % P) / P;
    const rnd = (s: number) => { const v = Math.sin((cyc * 7 + b * 13 + s) * 91.7) * 43758.5; return v - Math.floor(v); };
    const cx = x0 + (x1 - x0) * (0.12 + rnd(1) * 0.76), cy = yTop + (yBot - yTop) * (0.1 + rnd(2) * 0.6), ci = Math.floor(rnd(3) * SPARK.length), cj = (ci + 2) % SPARK.length;
    if (k < 0.16) { const u = k / 0.16, yy = yBot + (cy - yBot) * (1 - (1 - u) * (1 - u)); const st = sparkTexture(1); if (st) { c.drawImage(st, cx - 6, yy - 6, 12, 12); c.globalAlpha = 0.5; c.drawImage(st, cx - 3, yy + 6, 6, 18); c.globalAlpha = 1; } continue; }
    const u = (k - 0.16) / 0.84, fi = Math.min(FW_FRAMES - 1, Math.floor(u * FW_FRAMES)), R = 64 + rnd(5) * 44, sc = R / FW_R, S = FW_R * 1.5;
    const spr = sprite(`fwb:${ci}:${fi}`, S * 2, S * 2, S, S, 1.5, (pp) => drawBurst(pp, (fi + 0.5) / FW_FRAMES, ci, cj, ci * 0.7), false);
    blit(c, spr, cx, cy, sc);
  }
}
function hex(c: string): string { const n = parseInt(c.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; }

/** 一串灯笼：两头系住，中间下垂，随风轻摆。 */
export function lanternString(p: Pen, xa: number, xb: number, y: number, t: number, n = 6, round = false): void {
  const sag = 12, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([xa + (xb - xa) * u, y + Math.sin(u * Math.PI) * sag]); }
  p.path(`M${xa} ${y} Q${(xa + xb) / 2} ${y + sag * 2} ${xb} ${y}`, undefined, INK, 2.2);
  for (let i = 1; i < n; i++) {
    const [x, yy] = pts[i], sw = Math.sin(t * 1.8 + i) * 1.6;
    glow(p, x + sw, yy + 10, 20, 0.5 + 0.08 * Math.sin(t * 3 + i));
    if (round) { p.circle(x + sw, yy + 8, 5.4, p.radial(x + sw - 1, yy + 7, 8, '#fff2a8', '#f6c14e', '#c98a22'), INK, 1.6); p.seg(x + sw, yy + 2.6, x + sw, yy, INK, 1.2); }
    else lantern(p, x + sw, yy + 3, 0.78);
  }
}
export function kite(p: Pen, x: number, y: number, t: number, col: string, ax: number, ay: number): void {
  const a = Math.sin(t * 1.4 + x) * 0.18;
  p.path(`M${ax} ${ay} Q${(ax + x) / 2 + 6} ${(ay + y) / 2 + 14} ${x} ${y + 8}`, undefined, 'rgba(70,48,42,0.6)', 1);
  if (drawFest(p, 'kite', x, y, 1.15, a * 0.8 - 0.1)) return;    // 手绘的燕子风筝
  p.at(x, y, 1, () => { p.c.rotate(a); p.poly([0, -11, 8, 0, 0, 11, -8, 0], p.vgrad(-11, 22, col, '#fff6dc'), INK, 1.8); p.seg(0, -11, 0, 11, INK, 1); p.seg(-8, 0, 8, 0, INK, 1); p.path('M0 11 q-4 6 0 11 q4 5 0 10', undefined, col, 2); });
}
/** 龙舟：长船，龙头龙尾，一排桨手，随划桨起伏。 */
export function dragonBoat(p: Pen, x: number, y: number, t: number, s = 1): void {
  const bob = Math.sin(t * 2.6) * 1.2;
  p.at(x, y + bob, s, () => {
    p.oval(0, 7, 56, 5, 'rgba(255,255,255,0.45)');
    p.path('M-52 -4 Q-48 8 -30 9 H30 Q50 8 58 -6 Q36 3 0 2 Q-36 3 -52 -4 Z', p.vgrad(-6, 16, '#e8553a', '#a82c20'), INK, 2.4);
    p.path('M-50 -1 Q0 6 56 -4', undefined, GOLD.hi, 1.6);
    p.path('M56 -4 Q64 -12 60 -22 q-1 -4 4 -4 q6 0 6 5 q0 5 -6 4', '#3f9a5a', INK, 2.2); p.circle(66, -21, 1.6, '#fff', INK, 1);
    p.path('M-52 -4 Q-60 -8 -58 -16 l5 4 Z', '#3f9a5a', INK, 2);
    for (let i = 0; i < 6; i++) { const rx = -36 + i * 14, sw = Math.sin(t * 5 + i * 0.5); p.circle(rx, -9, 4, '#f2d0a8', INK, 1.4); p.rect(rx - 4, -6, 8, 8, 2, i % 2 ? '#2f7a86' : '#e8a43c', INK, 1.4); p.seg(rx + 3, -2, rx + 12 + sw * 3, 10, INK, 3.4); p.seg(rx + 3, -2, rx + 12 + sw * 3, 10, WOOD.hi, 1.6); }
    p.seg(0, 0, 0, -26, INK, 3); p.poly([1, -26, 16, -22, 1, -17], RED.mid, INK, 1.6);
  });
}
/** 艾草/菖蒲束：绑红绳，挂在门边。 */
export function mugwort(p: Pen, x: number, y: number): void {
  if (drawFest(p, 'mugwort', x, y, 0.62)) return;
  for (const [dx, a] of [[-3, -0.34], [0, 0], [3, 0.34]] as const) p.at(x + dx * 0.4, y, 1, () => { p.c.rotate(a); p.path('M0 0 Q-3 -8 0 -15 Q3 -8 0 0 Z', p.vgrad(-15, 15, '#9ad468', '#3f8f40'), INK, 1.1); });
  p.rect(x - 2.6, y - 4, 5.2, 2.4, 1, '#d8402c', INK, 0.9);
}
export function bigMoon(p: Pen, x: number, y: number, r: number): void {
  glow(p, x, y, r * 3.2, 0.34, '255,236,170');
  p.circle(x, y, r, p.radial(x - r * 0.3, y - r * 0.3, r * 1.4, '#fffbe6', '#ffe9a0', '#f2c85a'), '#e0b04a', 1.8);
  for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.1, 0.4, 0.16]] as const) p.circle(x + dx * r, y + dy * r, rr * r, 'rgba(210,170,80,0.28)');
}
export function mooncakes(p: Pen, x: number, y: number): void {
  if (drawFest(p, 'mooncake', x, y, 1.0)) return;
  p.oval(x, y, 14, 5, p.vgrad(y - 5, 10, '#e8d8b8', '#b8a07a'), INK, 1.8);
  for (const [dx, dy] of [[-5, -2], [5, -2], [0, -5]] as const) { p.circle(x + dx, y + dy, 4.2, p.radial(x + dx - 1, y + dy - 1, 6, '#e8b060', '#b8742c'), INK, 1.4); p.circle(x + dx, y + dy, 1.4, 'rgba(120,70,20,0.5)'); }
}
