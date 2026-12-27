// 农田场景：远山、农舍、仓、水渠、田埂；以及会飞向仓库的收成。
import { INK, Pen, mix, rng, tone } from './pen';
import { SEASON } from './palette';
import { cloud, fenceRun, hills, mist, sky, tree, type Env } from './landscape';

/** 田地上方的风景带（静态，缓存）。H 是带高，地平线在 H-14。 */
export function drawFarmBg(p: Pen, W: number, H: number, e: Env): void {
  const se = SEASON[e.season], r = rng(31 + e.season);
  sky(p, 0, 0, W, H, e, 0);
  hills(p, 0, 12, W, H * 0.6, e, 3);
  // 远处林带
  for (let x = -6; x < W + 10; x += 20 + r() * 12) tree(p, x, H * 0.62 + r() * 5, 0.46 + r() * 0.18, r() < 0.3 ? 1 : 0, e, Math.floor(r() * 90));
  // 近地
  const gy = H - 20;
  p.rect(0, gy, W, H - gy + 2, 0, p.vgrad(gy, H - gy, se.grass[0], se.grass[2]));
  p.seg(0, gy, W, gy, INK, 3);
  for (let i = 0; i < 9; i++) p.oval(r() * W, gy + 4 + r() * 10, 14 + r() * 16, 3 + r() * 3, 'rgba(255,255,255,0.12)');
  fenceRun(p, 108, gy + 8, W - 216, e);
}
/** 宽屏时非地图页的背景：上半是山水远景，下半是田野与篱笆，整屏铺满。 */
export function drawWideBg(p: Pen, W: number, H: number, e: Env): void {
  const se = SEASON[e.season], r = rng(5 + e.season), hz = Math.min(H * 0.34, 240);
  drawFarmBg(p, W, hz, e);
  p.rect(0, hz - 20, W, H - hz + 20, 0, p.vgrad(hz - 20, H - hz + 20, se.grass[0], se.grass[1], se.grass[2]));
  p.seg(0, hz - 20, W, hz - 20, INK, 3);
  for (let i = 0; i < Math.round(W / 36); i++) p.oval(r() * W, hz + r() * (H - hz), 24 + r() * 40, 5 + r() * 6, 'rgba(255,255,255,0.08)');
  // 田垄的纹理：远处一片整齐的田
  for (let k = 0; k < 7; k++) { const y = hz + 14 + k * 26; for (let x = (k % 2) * 24; x < W; x += 52) p.oval(x + 20, y, 20 - k, 4, 'rgba(70,48,20,0.07)'); }
}
/** 会动的部分：云、飞鸟、薄雾 */
export function drawFarmLive(p: Pen, W: number, H: number, e: Env, t: number): void {
  cloud(p, ((t * 4 + 60) % (W + 120)) - 60, 18, 0.7, e); cloud(p, ((t * 2.4 + 250) % (W + 120)) - 60, 40, 0.5, e);
  if (!e.festive && e.season !== 3) for (let i = 0; i < 3; i++) { const bx = ((t * 18 + i * 130) % (W + 60)) - 30, by = 22 + Math.sin(t * 2 + i) * 4 + i * 7; p.path(`M${bx - 5} ${by} q3 -3 5 0 q2 -3 5 0`, undefined, INK, 1.6); }
  mist(p, 0, H * 0.5, W, 30, t, e.festive ? 0.12 : 0.22);
}

/** 田边水渠：竖向，水带流动的高光。 */
export function drawCanal(p: Pen, x: number, y: number, w: number, h: number, e: Env, t: number): void {
  const se = SEASON[e.season];
  p.rect(x - 3, y - 3, w + 6, h + 6, 7, p.vgrad(y, h, '#d6d0c0', '#a8a290'), INK, 2.4);
  p.rect(x, y, w, h, 5, p.hgrad(x, w, e.festive ? '#3a4a8a' : se.water[0], e.festive ? '#1f2a5a' : se.water[1]), INK, 2);
  const c = p.c; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < Math.ceil(h / 26); i++) { const yy = y + ((i * 26 + t * 22) % (h + 26)) - 10; p.path(`M${x + 3} ${yy} q${w / 3} -3 ${w / 2 - 2} 0 t${w / 3} 0`, undefined, 'rgba(255,255,255,0.75)', 1.6); }
  c.restore();
  p.seg(x + 2, y + 4, x + 2, y + h - 4, 'rgba(255,255,255,0.25)', 2);
}

/** 水滴图标 */
export function drop(p: Pen, x: number, y: number, s: number, fill = '#7ccdf0'): void {
  p.path(`M${x} ${y - s * 1.1} Q${x + s} ${y + s * 0.1} ${x} ${y + s * 0.95} Q${x - s} ${y + s * 0.1} ${x} ${y - s * 1.1} Z`, p.vgrad(y - s, s * 2, tone(fill, 0.4), fill), INK, 1.6);
  p.oval(x - s * 0.3, y, s * 0.18, s * 0.34, 'rgba(255,255,255,0.8)');
}
/** 熟了的闪光 */
export function glint(p: Pen, x: number, y: number, t: number, seed: number): void {
  const k = 0.5 + 0.5 * Math.sin(t * 3 + seed);
  p.star(x, y, 2.6 + k * 2.4, '#fff4b0', 'rgba(150,100,20,0.7)', 1, 4, 0.34);
}

export interface Fly { x: number; y: number; tx: number; ty: number; t0: number; color: string; label: string; dur: number }
/** 收获飞入仓库：弧线飞行，到点后冒出"+N"。返回是否仍然存活。 */
export function drawFly(p: Pen, f: Fly, t: number): boolean {
  const k = (t - f.t0) / f.dur;
  if (k < 0) return true;
  if (k < 1) {
    const e = k * k * (3 - 2 * k);
    const x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(e * Math.PI) * 46;
    p.circle(x, y, 5.2 - k * 1.6, p.radial(x - 1.5, y - 2, 7, '#fffbe0', f.color), INK, 1.8);
    return true;
  }
  const a = 1 - (k - 1) / 0.6;
  if (a <= 0) return false;
  const rise = (k - 1) * 22;
  p.c.save(); p.c.globalAlpha = Math.min(1, a * 1.4);
  p.text(f.label, f.tx, f.ty - 8 - rise, 14, '#fff4c8', INK, 3.6, 'center', 900);
  p.c.restore();
  return true;
}
void mix;
