// 作物：每种 4 个阶段（0 出苗 / 1 幼苗 / 2 长成 / 3 成熟），外形各不相同。
// 坐标：原点在植株根部，向上为负 y，设计高度 ≤ 60。精灵图缓存后，运行时只做微小的摆动旋转。
import { INK, Pen } from './pen';

export const CROP_BOX = { w: 64, h: 72, ox: 32, oy: 64 };
type St = 0 | 1 | 2 | 3;
const G = { leaf: ['#b8e46e', '#6cc04e'], leafD: ['#8fd05a', '#3f9a3f'], gold: ['#ffe27a', '#e8a838'], stem: '#5aa045' };

function leaf(p: Pen, x: number, y: number, len: number, ang: number, w = 5, cols: string[] = G.leaf, line = 1.5): void {
  p.at(x, y, 1, () => {
    p.c.rotate(ang);
    p.path(`M0 0 Q${-w} ${-len * 0.45} 0 ${-len} Q${w} ${-len * 0.45} 0 0 Z`, p.vgrad(-len, len, cols[0], cols[1]), INK, line);
    p.seg(0, -2, 0, -len * 0.8, 'rgba(255,255,255,0.4)', 1.1);
  });
}
function mound(p: Pen): void { p.oval(0, 1, 15, 4.6, '#8a5a36', INK, 2.2); p.oval(-3, -0.2, 8, 2, 'rgba(255,220,170,0.4)'); }

function millet(p: Pen, s: St): void {
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 9, -0.5, 2.6); leaf(p, 2, 0, 9, 0.5, 2.6); return; }
  const n = s === 1 ? 2 : 3, h = s === 1 ? 18 : s === 2 ? 32 : 42;
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * 6.5, lean = (i - (n - 1) / 2) * 0.1;
    p.path(`M${dx} 0 Q${dx + lean * 20} ${-h * 0.6} ${dx + lean * 44} ${-h}`, undefined, INK, 3.6);
    p.path(`M${dx} 0 Q${dx + lean * 20} ${-h * 0.6} ${dx + lean * 44} ${-h}`, undefined, s === 3 ? '#cfc060' : G.stem, 2.4);
    leaf(p, dx, -h * 0.35, h * 0.55, -0.9 + lean * 2, 3.2, s === 3 ? ['#e0d27a', '#b8a846'] : G.leaf, 1.8);
    const tx = dx + lean * 44;
    if (s >= 2) {
      if (s === 2) p.oval(tx, -h - 4, 2.8, 7, p.vgrad(-h - 11, 14, '#c8e07a', '#7cb850'), INK, 2);
      else { p.path(`M${tx} ${-h} Q${tx + 7} ${-h - 3} ${tx + 8} ${-h + 10}`, undefined, INK, 8.2); p.path(`M${tx} ${-h} Q${tx + 7} ${-h - 3} ${tx + 8} ${-h + 10}`, p.vgrad(-h, 14, '#ffe27a', '#e8a838'), '#e8a838', 6); p.path(`M${tx + 1} ${-h - 1} Q${tx + 6} ${-h - 2} ${tx + 7} ${-h + 4}`, undefined, 'rgba(255,255,255,0.6)', 1.6); }
    }
  }
  if (s === 3) for (const [x, y] of [[-16, -30], [14, -38], [4, -52]]) p.star(x, y, 3.6, '#fff6b8', undefined, 0, 4, 0.4);
}
function greens(p: Pen, s: St): void {
  mound(p);
  if (s === 0) { leaf(p, -2.5, 0, 8, -0.6, 2.4); leaf(p, 2.5, 0, 8, 0.6, 2.4); return; }
  const rings = s === 3 ? 2 : 1;
  const base = s === 1 ? 14 : s === 2 ? 20 : 27;
  for (let r = rings; r >= 1; r--) {
    const n = 3 + r * 2, len = base * (0.55 + r * 0.25) * (s === 1 ? 1 : 1.1);
    for (let i = 0; i < n; i++) {
      const a = -1.45 + (i / (n - 1)) * 2.9;
      if (s === 3) { // 白梗 + 深绿叶
        p.at(0, 0, 1, () => { p.c.rotate(a * 0.55); p.path(`M-3 0 Q-4 ${-len * 0.5} -2.6 ${-len * 0.62} L2.6 ${-len * 0.62} Q4 ${-len * 0.5} 3 0 Z`, p.vgrad(-len * 0.6, len * 0.6, '#f6fbe8', '#cfe0a8'), INK, 1.8); });
        leaf(p, Math.sin(a * 0.55) * len * 0.5, -Math.cos(a * 0.55) * len * 0.5, len * 0.62, a * 0.8, len * 0.2, ['#8fd05a', '#2f8a3a'], 2);
      } else leaf(p, 0, -1, len, a * 0.78, len * 0.22 + 1.5, r % 2 ? G.leaf : G.leafD, 2);
    }
  }
  if (s === 3) { p.oval(-8, -40, 4, 2, 'rgba(255,255,255,0.55)', undefined, 0, -0.5); }
}
function melon(p: Pen, s: St): void {
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 8, -0.7, 2.4); leaf(p, 2, 0, 8, 0.7, 2.4); return; }
  // 藤
  p.path('M-22 -2 Q-12 -22 0 -8 Q10 6 24 -10', undefined, INK, 3.6);
  p.path('M-22 -2 Q-12 -22 0 -8 Q10 6 24 -10', undefined, '#5aa045', 2.4);
  const lv = s === 1 ? 2 : 3;
  for (let i = 0; i < lv; i++) {
    const x = -18 + i * (40 / Math.max(1, lv - 1)), y = -10 + (i % 2) * -10;
    p.at(x, y, 1, () => { p.c.rotate(-0.5 + (i % 3) * 0.5); p.path('M0 0 Q-9 -4 -10 -12 Q-4 -9 0 -13 Q4 -9 10 -12 Q9 -4 0 0 Z', p.vgrad(-13, 13, '#b8e46e', '#4fa845'), INK, 2); p.seg(0, -1, 0, -10, 'rgba(255,255,255,0.4)', 1); });
  }
  if (s === 1) { p.circle(8, -20, 4.4, '#ffe95a', INK, 2); p.circle(8, -20, 1.6, '#f08a2a'); return; }
  const R = s === 2 ? 9 : 15;
  const mx = 2, my = -R * 0.8 + 3;
  p.oval(mx + 3, 2, R + 3, 3.6, 'rgba(36,44,30,0.25)');
  p.oval(mx, my, R * 1.15, R, p.vgrad(my - R, R * 2, s === 3 ? '#9ae06a' : '#6cbf58', s === 3 ? '#3f9a40' : '#2f8a3a'), INK, 2.8);
  for (const k of [-0.62, -0.2, 0.22, 0.62]) p.path(`M${mx + k * R * 1.1} ${my - R * 0.95} Q${mx + k * R * 1.5} ${my} ${mx + k * R * 1.1} ${my + R * 0.95}`, undefined, s === 3 ? '#2f8040' : '#245f2c', 2);
  p.oval(mx - R * 0.4, my - R * 0.45, R * 0.28, R * 0.16, 'rgba(255,255,255,0.55)', undefined, 0, -0.5);
  p.seg(mx + 1, my - R, mx + 3, my - R - 5, '#6a8a3a', 2.4);
  if (s === 3) p.star(mx + R + 2, my - R, 4, '#fff6b8', undefined, 0, 4, 0.4);
}

// ----- 其余作物（第二步细化）：按科属给出各自外形，仍是四阶段
function grain2(p: Pen, s: St, gold: string[], awn: boolean): void { // 稻、麦
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 9, -0.5, 2.6); leaf(p, 2, 0, 9, 0.5, 2.6); return; }
  const n = s === 1 ? 3 : 4, h = s === 1 ? 17 : s === 2 ? 30 : 40;
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * 5.6, lean = (i - (n - 1) / 2) * 0.09;
    p.path(`M${dx} 0 Q${dx + lean * 18} ${-h * 0.6} ${dx + lean * 40} ${-h}`, undefined, INK, 3.4);
    p.path(`M${dx} 0 Q${dx + lean * 18} ${-h * 0.6} ${dx + lean * 40} ${-h}`, undefined, s === 3 ? '#d8cc70' : G.stem, 2.2);
    leaf(p, dx, -h * 0.3, h * 0.6, -0.8 + lean * 2, 3, s === 3 ? ['#e8dc88', '#c0b050'] : G.leaf, 1.7);
    const tx = dx + lean * 40;
    if (s >= 2) {
      const ear = s === 3 ? gold : ['#c8e07a', '#7cb850'];
      p.oval(tx + (s === 3 && !awn ? 3 : 0), -h - 5, 3, awn ? 8 : 7, p.vgrad(-h - 13, 16, ear[0], ear[1]), INK, 1.8);
      if (awn && s === 3) for (let k = 0; k < 4; k++) p.seg(tx, -h - 8 + k * 3, tx + 4, -h - 16 + k * 3, '#e8a838', 1.1);
    }
  }
  if (s === 3) for (const [x, y] of [[-16, -28], [15, -36]]) p.star(x, y, 3.4, '#fff6b8', undefined, 0, 4, 0.4);
}
function bean(p: Pen, s: St): void {
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 8, -0.7, 2.4); leaf(p, 2, 0, 8, 0.7, 2.4); return; }
  const h = s === 1 ? 16 : s === 2 ? 28 : 34;
  p.path(`M0 0 Q4 ${-h * 0.5} 0 ${-h}`, undefined, INK, 3.4); p.path(`M0 0 Q4 ${-h * 0.5} 0 ${-h}`, undefined, G.stem, 2.2);
  for (let i = 0; i < (s === 1 ? 2 : 4); i++) leaf(p, 1, -h * (0.25 + i * 0.2), 12, i % 2 ? 1.1 : -1.1, 5.5, G.leaf, 2);
  if (s >= 2) for (let i = 0; i < 3; i++) { const x = -10 + i * 10, y = -h * 0.5 - i * 2; p.path(`M${x} ${y} Q${x + 3} ${y + 9} ${x + 1} ${y + 18}`, undefined, INK, 6); p.path(`M${x} ${y} Q${x + 3} ${y + 9} ${x + 1} ${y + 18}`, undefined, s === 3 ? '#d4e880' : '#7cb850', 3.4); }
  if (s === 2) p.circle(6, -h - 2, 3.4, '#f6b6d0', INK, 1.6);
}
function radish(p: Pen, s: St): void {
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 8, -0.7, 2.4); leaf(p, 2, 0, 8, 0.7, 2.4); return; }
  const n = s === 1 ? 3 : 5, len = s === 1 ? 14 : 24;
  for (let i = 0; i < n; i++) { const a = -1.1 + (i / (n - 1)) * 2.2; leaf(p, 0, -2, len, a, 5, i % 2 ? G.leaf : G.leafD, 2); }
  if (s >= 2) { const r = s === 2 ? 7 : 10; p.path(`M${-r} -1 Q${-r} ${r * 1.5} 0 ${r * 2.4} Q${r} ${r * 1.5} ${r} -1 Z`, p.vgrad(-1, r * 2.4, '#ffffff', s === 3 ? '#e8e0d0' : '#d8e8c8'), INK, 2.2); p.oval(-r * 0.4, 2, r * 0.18, r * 0.5, 'rgba(255,255,255,0.8)'); }
}
function fiber(p: Pen, s: St, tea = false): void { // 麻 / 艾 / 茶：直立多叶或灌木
  mound(p);
  if (s === 0) { leaf(p, -2, 0, 9, -0.5, 2.6); leaf(p, 2, 0, 9, 0.5, 2.6); return; }
  if (tea) {
    const r = s === 1 ? 10 : s === 2 ? 17 : 22;
    p.oval(0, -r * 0.7, r * 1.1, r * 0.85, p.vgrad(-r * 1.6, r * 1.8, '#7fcf5e', '#2f7f3a'), INK, 2.6);
    for (let i = 0; i < (s === 1 ? 3 : 6); i++) { const a = i * 2.3; p.oval(Math.cos(a) * r * 0.7, -r * 0.8 + Math.sin(a) * r * 0.5, 3, 5, s === 3 ? '#c8f080' : '#9ad468', INK, 1.4, a); }
    if (s === 3) p.circle(r * 0.5, -r * 1.2, 3.4, '#fff', INK, 1.4);
    return;
  }
  const h = s === 1 ? 16 : s === 2 ? 32 : 46;
  for (let i = -1; i <= 1; i++) {
    p.path(`M${i * 7} 0 L${i * 7 + i * 2} ${-h + Math.abs(i) * 5}`, undefined, INK, 3.4); p.path(`M${i * 7} 0 L${i * 7 + i * 2} ${-h + Math.abs(i) * 5}`, undefined, s === 3 ? '#b8c070' : G.stem, 2.2);
    for (let j = 0; j < (s === 1 ? 2 : 3); j++) leaf(p, i * 7 + i * 0.4 * j, -4 - j * (h / 6), 11, (j % 2 ? 1 : -1) * 1.2, 3.2, s === 3 ? ['#c8d890', '#8aa850'] : G.leaf, 1.6);
  }
}

const MAKERS: Record<string, (p: Pen, s: St) => void> = {
  su: millet, cai: greens, gua: melon,
  dao: (p, s) => grain2(p, s, ['#ffe27a', '#e8a838'], false), mai: (p, s) => grain2(p, s, ['#f6d86a', '#d9a030'], true),
  dou: bean, luo: radish, ma: (p, s) => fiber(p, s), ai: (p, s) => fiber(p, s), cha: (p, s) => fiber(p, s, true),
};
export function drawCropStatic(p: Pen, cropId: string, stage: number): void {
  (MAKERS[cropId] ?? millet)(p, Math.max(0, Math.min(3, stage)) as St);
}
/** 作物阶段：由生长进度和是否成熟换算 */
export function cropStage(progress: number, ripe: boolean): St { return ripe ? 3 : progress < 0.25 ? 0 : progress < 0.6 ? 1 : 2; }
