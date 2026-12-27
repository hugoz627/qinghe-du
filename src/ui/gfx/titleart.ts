// 标题页主视觉：渡口清晨。远山、薄雾、对岸、水面与倒影、码头、乌篷船、灯笼、人物、垂柳。
import { INK, Pen, mix, rng, tone } from './pen';
import { drawBuildingStatic, boat, SPRITE_BOX } from './buildings';
import { reeds, tree, type Env } from './landscape';
import { WOOD } from './palette';

export interface TitleGeom { W: number; H: number; bank: number; water: number; dockX: number; sunX: number; sunY: number }
export function titleGeom(W: number, H: number): TitleGeom {
  const wide = W > 600;
  const bank = wide ? H * 0.76 : Math.min(H * 0.64, 560);
  const water = bank - (wide ? H * 0.34 : 205);
  return { W, H, bank, water, dockX: wide ? W * 0.2 : W * 0.28, sunX: wide ? W * 0.72 : W * 0.7, sunY: water - (wide ? 150 : 138) };
}
const E: Env = { season: 0, festive: false, snow: false };

/** 静态层（缓存成一张图）。 */
export function drawTitleStatic(p: Pen, g: TitleGeom): void {
  const { W, H, bank, water, sunX, sunY } = g, r = rng(7);
  const c = p.c;
  // 天：黎明，上青下杏
  p.rect(0, 0, W, water + 4, 0, p.vgrad(0, water, '#8fcfd8', '#cfe6d8', '#fbe6bd', '#fcd9a0'));
  p.circle(sunX, sunY, 150, p.radial(sunX, sunY, 150, 'rgba(255,238,190,0.85)', 'rgba(255,238,190,0)'));
  p.circle(sunX, sunY, 28, p.radial(sunX, sunY, 28, '#fffbe6', '#ffe08c'), '#f2b45a', 2);
  // 远山三层：越远越淡
  const ridge = (base: number, amp: number, col: string, col2: string, n: number, seed: number) => {
    const rr = rng(seed); let d = `M0 ${water + 2} L0 ${base}`; const step = W / n;
    for (let i = 0; i < n; i++) d += ` Q${step * (i + 0.5)} ${base - amp * (0.5 + rr() * 0.9)} ${step * (i + 1)} ${base + (rr() - 0.5) * amp * 0.4}`;
    p.path(d + ` L${W} ${water + 2} Z`, p.vgrad(base - amp, water - base + amp, col, col2));
  };
  ridge(water - 118, 74, '#b9cfd6', '#d6e2dc', 4, 3);
  ridge(water - 78, 58, '#97b8b6', '#c4d8cc', 5, 9);
  ridge(water - 46, 40, '#7fa896', '#a9c8a0', 6, 14);
  // 山腰云带
  for (const [yy, a] of [[water - 92, 0.32], [water - 56, 0.3]] as const) for (let i = 0; i < 4; i++) p.oval(r() * W, yy + r() * 10, 90 + r() * 70, 8 + r() * 5, `rgba(255,250,235,${a})`);
  // 对岸：林带 + 几间白墙小屋
  for (let x = -8; x < W + 10; x += 13 + r() * 12) tree(p, x, water + 2 + r() * 4, 0.5 + r() * 0.24, r() < 0.28 ? 1 : r() < 0.2 ? 2 : 0, E, Math.floor(r() * 90));
  for (const hx of [W * 0.12, W * 0.45, W * 0.82]) {
    p.rect(hx - 14, water - 12, 28, 14, 1, p.vgrad(water - 12, 14, '#fbf4e0', '#d8ccb0'), INK, 2);
    p.path(`M${hx - 19} ${water - 11} L${hx - 7} ${water - 22} H${hx + 7} L${hx + 19} ${water - 11} Z`, p.vgrad(water - 22, 12, '#5aa4ae', '#2f6e80'), INK, 2);
    p.rect(hx - 3, water - 7, 6, 9, 1, WOOD.mid, INK, 1.4);
  }
  // 水面
  p.rect(0, water, W, bank - water + 6, 0, p.vgrad(water, bank - water, '#a6dcdc', '#69b6c6', '#3f8fa8'));
  p.seg(0, water, W, water, INK, 2.6);
  c.save(); c.beginPath(); c.rect(0, water + 1.5, W, bank - water); c.clip();
  // 水中倒影：山、对岸（上下翻转，淡）
  c.save(); c.translate(0, 2 * water); c.scale(1, -1); c.globalAlpha = 0.26;
  ridge(water - 46, 40, '#4f7f78', '#6f9a86', 6, 14);
  c.restore();
  // 朝阳的碎金
  for (let i = 0; i < 18; i++) { const yy = water + 6 + i * 8.4, ww = 8 + i * 3 + r() * 14; p.oval(sunX + (r() - 0.5) * (14 + i * 4), yy, ww, 1.6, `rgba(255,244,200,${0.78 - i * 0.03})`); }
  c.restore();
  // 码头：高等级，向水中伸出
  const ds = 1.5, dx = g.dockX, dy = bank + 6;
  c.save(); c.beginPath(); c.rect(0, water + 1.5, W, bank - water + 12); c.clip();
  c.save(); c.translate(dx, 2 * bank - dy + 8); c.scale(ds, -ds * 0.6); c.globalAlpha = 0.2; drawBuildingStatic(p, 'dock', { L: 5, season: 0, festive: false }); c.restore();
  c.restore();
  // 岸：草地 + 石驳岸
  p.rect(0, bank, W, H - bank, 0, p.vgrad(bank, H - bank, '#a9d46c', '#7cba54', '#5f9c46'));
  p.rect(-4, bank - 8, W + 8, 14, 3, p.vgrad(bank - 8, 14, '#d5d8cf', '#9ea39a'), INK, 2.6);
  for (let x = 6; x < W; x += 22) p.seg(x, bank - 8, x, bank + 5, 'rgba(70,48,42,0.4)', 1.4);
  for (let i = 0; i < 26; i++) p.oval(r() * W, bank + 14 + r() * (H - bank - 20), 22 + r() * 30, 4 + r() * 4, 'rgba(255,255,255,0.1)');
  c.save(); c.translate(dx, dy); c.scale(ds, ds); drawBuildingStatic(p, 'dock', { L: 5, season: 0, festive: false }); c.restore();
  void mix; void tone; void SPRITE_BOX;
}

/** 动态层：云、水纹、薄雾、船、灯笼光、飞鸟、芦苇与垂柳。 */
export function drawTitleLive(p: Pen, g: TitleGeom, t: number, onBoat?: (bx: number, by: number) => void): { bx: number; by: number } {
  const { W, bank, water, dockX } = g;
  // 云
  for (let i = 0; i < 4; i++) { const x = ((t * (3 + i) + i * 190) % (W + 200)) - 100, y = 40 + i * 26; p.oval(x, y, 54 + i * 8, 9, 'rgba(255,255,255,0.7)'); p.oval(x + 24, y - 6, 36, 8, 'rgba(255,255,255,0.8)'); }
  // 水纹
  const c = p.c; c.save(); c.beginPath(); c.rect(0, water + 2, W, bank - water - 2); c.clip();
  for (let i = 0; i < 26; i++) { const wy = water + 8 + ((i * 17) % (bank - water - 14)), wx = ((i * 71 + t * (8 + (i % 4) * 3)) % (W + 40)) - 20, wl = 8 + (i % 4) * 4; p.path(`M${wx} ${wy} q${wl / 4} -2.4 ${wl / 2} 0 t${wl / 2} 0`, undefined, 'rgba(255,255,255,0.62)', 1.5); }
  // 船 + 倒影
  const bx = W * (g.W > 600 ? 0.6 : 0.84) + Math.sin(t * 0.35) * 10, by = water + (bank - water) * 0.52 + Math.sin(t * 1.3) * 1.6;
  c.save(); c.translate(0, 2 * (by + 12.4)); c.scale(1, -1); c.globalAlpha = 0.24; boat(p, bx + Math.sin(t * 2) * 1.2, by, 1.15, true); onBoat?.(bx + Math.sin(t * 2) * 1.2, by); c.restore();
  p.oval(bx - 2, by + 12.8, 40, 4.2, 'rgba(255,255,255,0.45)'); p.oval(bx - 2, by + 12.8, 30, 2.6, 'rgba(60,120,150,0.35)');
  boat(p, bx, by, 1.15, true); onBoat?.(bx, by);
  const bx2 = W * 0.9 - Math.sin(t * 0.3) * 8, by2 = water + 28 + Math.sin(t * 1.1 + 1) * 1.2;
  boat(p, bx2, by2, 0.7, false);
  c.restore();
  const out = { bx, by };
  // 薄雾：贴着水面
  for (let i = 0; i < 5; i++) { const x = ((t * (5 + i * 2) + i * 130) % (W + 300)) - 150; p.oval(x, water + 8 + i * 12, 130 + i * 20, 9 + i * 2, `rgba(255,255,255,${0.2 - i * 0.02})`); }
  // 灯笼光晕（码头上的两盏）
  const gl = 0.55 + 0.25 * Math.sin(t * 2.6);
  for (const [lx, ly] of [[dockX + 78, bank - 98], [dockX - 40, bank - 72]]) p.circle(lx, ly, 20, p.radial(lx, ly, 20, `rgba(255,214,120,${gl * 0.7})`, 'rgba(255,214,120,0)'));
  // 飞鸟
  for (let i = 0; i < 4; i++) { const bx3 = ((t * 22 + i * 120) % (W + 60)) - 30, by3 = 70 + Math.sin(t * 2 + i) * 5 + i * 11; p.path(`M${bx3 - 6} ${by3} q3 -4 6 0 q3 -4 6 0`, undefined, INK, 1.8); }
  // 芦苇
  for (const x of [8, W * 0.46, W * 0.8, W - 12]) reeds(p, x, bank + 4, 1.1, t, E);
  return out;
}
/** 前景垂柳：树干 + 一簇簇叶片串成的垂枝（不是粗线），画在人物之后，把画面框起来。 */
export function drawTitleWillow(p: Pen, g: TitleGeom, t: number): void {
  const { W } = g, r = rng(21);
  for (const [x0, s] of [[-4, 1], [W + 4, -1]] as const) {
    p.path(`M${x0} -10 Q${x0 + s * 16} 70 ${x0 + s * 6} 190`, undefined, INK, 15); p.path(`M${x0} -10 Q${x0 + s * 16} 70 ${x0 + s * 6} 190`, undefined, '#8a6a48', 9);
    p.path(`M${x0 + s * 2} -6 Q${x0 + s * 12} 70 ${x0 + s * 4} 170`, undefined, 'rgba(255,230,190,0.35)', 2.4);
    // 顶部叶冠
    for (let i = 0; i < 5; i++) p.oval(x0 + s * (14 + i * 15), 4 + (i % 2) * 6, 17, 9, p.vgrad(-6, 20, '#b8e880', '#5fae4e'), INK, 2.2);
    for (let i = 0; i < 11; i++) {
      const bx = x0 + s * (6 + i * 11), len = 70 + r() * 90, sw = Math.sin(t * 1.2 + i * 0.7) * 3;
      const px = (u: number) => bx + s * (6 * Math.sin(u * 2.4 + i)) + sw * u * u, py = (u: number) => 12 + u * len;
      p.path(`M${px(0)} ${py(0)} Q${px(0.5) + s * 5} ${py(0.5)} ${px(1)} ${py(1)}`, undefined, '#7a8a48', 2);
      for (let k = 1; k <= 9; k++) {
        const u = k / 9.5, lx = px(u), ly = py(u), side = k % 2 ? 1 : -1;
        p.oval(lx + side * 2.6, ly, 2, 5.6, p.vgrad(ly - 5, 10, k % 3 ? '#c4ee8a' : '#9ad060', '#5fa84a'), INK, 1.1, side * 0.5);
      }
    }
  }
}
