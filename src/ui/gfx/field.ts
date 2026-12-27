// 田块：田埂、垄、湿土/干土、荒地。静态，缓存成精灵图。
import { INK, Pen } from './pen';
import { SEASON } from './palette';

export const FIELD = 56;

/** 一块田（逻辑尺寸 FIELD×FIELD，原点在左上角）：田埂 + 4 条垄。湿土深褐、沟里有水光；干土浅黄、有裂纹。 */
export function drawField(p: Pen, o: { wet: boolean; season: number; fert: number; canal: boolean }): void {
  const S = FIELD, se = SEASON[o.season];
  // 田埂（草沿）
  p.rect(0, 0, S, S, 8, p.vgrad(0, S, se.grass[0], se.grass[2]), INK, 2.6);
  p.seg(6, 2.6, S - 6, 2.6, 'rgba(255,255,255,0.45)', 1.6);
  const frost = o.season === 3;
  // 土床
  const bed = o.wet ? ['#7a5236', '#4a2f1d'] : ['#d2a870', '#a87c4a'];
  p.rect(4, 4, S - 8, S - 8, 5, p.vgrad(4, S - 8, bed[0], bed[1]), INK, 2);
  // 垄：圆头的土垄，顶亮、底暗；沟在垄间
  const rows = 4, rh = (S - 10) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 5.5 + i * rh;
    // 沟
    if (o.wet) p.rect(6, y + rh - 4.6, S - 12, 4, 2, p.hgrad(6, S - 12, '#6fb8d8', '#a8e0f0', '#6fb8d8'));
    else p.rect(6, y + rh - 4.4, S - 12, 3.6, 2, 'rgba(70,40,20,0.55)');
    // 垄
    const x0 = 6 + (i % 2) * 1.5, w = S - 12 - (i % 2) * 1.5;
    p.rect(x0, y + 0.6, w, rh - 4.2, (rh - 4.2) / 2, p.vgrad(y, rh - 3, o.wet ? '#9a6a44' : '#ecc88e', o.wet ? '#5e3c24' : '#c4955c'), 'rgba(50,28,14,0.7)', 1.2);
    p.seg(x0 + 5, y + 2.6, x0 + w - 6, y + 2.6, o.wet ? 'rgba(255,225,185,0.4)' : 'rgba(255,255,255,0.65)', 1.4);
  }
  if (!o.wet) for (const [x, y, l] of [[12, 12, 5], [34, 20, 6], [20, 36, 5], [40, 44, 5], [10, 48, 4]]) { p.seg(x, y, x + l, y + 1.6, 'rgba(110,70,36,0.55)', 0.9); p.seg(x + l * 0.5, y + 0.8, x + l * 0.4, y + 4, 'rgba(110,70,36,0.45)', 0.8); }
  else for (const [x, y] of [[16, 14], [38, 26], [26, 42]]) p.circle(x, y, 0.9, 'rgba(255,230,190,0.5)');
  if (frost) p.rect(4, 4, S - 8, S - 8, 5, 'rgba(255,255,255,0.5)');
  // 肥力：右下角的小金豆
  const n = o.fert >= 75 ? 3 : o.fert >= 45 ? 2 : o.fert >= 20 ? 1 : 0;
  for (let i = 0; i < n; i++) p.circle(S - 9 - i * 6.4, S - 7, 2.4, '#ffe27a', INK, 1.1);
  if (o.canal) p.rect(0, 5, 4.4, S - 10, 2, p.vgrad(0, S, '#8ad8de', '#4fa9bd'), INK, 1.6);
}
/** 荒地：杂草与碎石 */
export function drawWild(p: Pen, o: { season: number; seed: number }): void {
  const S = FIELD, se = SEASON[o.season];
  p.rect(0, 0, S, S, 7, p.vgrad(0, S, se.grass[1], se.grass[2]), INK, 2.2);
  let k = o.seed * 7 + 3;
  const r = () => { k = (k * 1103515245 + 12345) & 0x7fffffff; return k / 0x7fffffff; };
  for (let i = 0; i < 6; i++) { const x = 8 + r() * (S - 16), y = 14 + r() * (S - 20); p.seg(x, y, x - 2, y - 8, se.leaf[1], 2.2); p.seg(x, y, x + 3, y - 7, se.leaf[0], 2.2); p.seg(x, y, x + 6, y - 5, se.leaf[1], 2); }
  for (let i = 0; i < 2; i++) { const x = 10 + r() * (S - 20), y = 12 + r() * (S - 20); p.oval(x, y, 6, 4, p.vgrad(y - 4, 8, '#c8ccc4', '#8a9088'), INK, 1.8); }
  if (o.season < 3) for (let i = 0; i < 2; i++) p.circle(10 + r() * (S - 20), 10 + r() * (S - 20), 1.8, se.bloom, INK, 0.8);
  if (o.season === 3) p.rect(0, 0, S, S, 7, 'rgba(255,255,255,0.35)');
}
