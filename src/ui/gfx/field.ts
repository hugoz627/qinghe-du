// 田块：田埂、垄、湿土/干土、荒地。静态，缓存成精灵图。
import { INK, Pen } from './pen';
import { SEASON } from './palette';

export const FIELD = 56;

/** 一块田（逻辑尺寸 FIELD×FIELD，原点在左上角） */
export function drawField(p: Pen, o: { wet: boolean; season: number; fert: number; canal: boolean }): void {
  const S = FIELD, se = SEASON[o.season];
  // 田埂
  p.rect(0, 0, S, S, 7, p.vgrad(0, S, se.grass[0], se.grass[2]), INK, 2.6);
  const soilA = o.wet ? ['#6e4a30', '#4a301e'] : ['#c49a66', '#9a7044'];
  const frost = o.season === 3;
  p.rect(4, 4, S - 8, S - 8, 4, p.vgrad(4, S - 8, soilA[0], soilA[1]), INK, 2);
  // 垄
  const rows = 4, rh = (S - 12) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 6 + i * rh;
    p.rect(7, y + 1, S - 14, rh - 2.5, 3, p.vgrad(y, rh, o.wet ? '#8a5e3c' : '#dcb47e', o.wet ? '#5a3a24' : '#b88a56'));
    p.seg(10, y + 2.5, S - 11, y + 2.5, o.wet ? 'rgba(255,230,190,0.35)' : 'rgba(255,255,255,0.5)', 1.4);
    p.seg(8, y + rh - 1, S - 8, y + rh - 1, 'rgba(50,30,18,0.4)', 1.2);
    if (o.wet) p.seg(14, y + rh - 2.2, S - 16, y + rh - 2.2, 'rgba(120,200,225,0.75)', 1.6); // 沟里的水光
  }
  if (!o.wet) for (const [x, y] of [[14, 14], [38, 26], [24, 40]]) p.seg(x, y, x + 4, y + 2, 'rgba(120,80,40,0.35)', 1); // 干裂
  if (frost) p.rect(4, 4, S - 8, S - 8, 4, 'rgba(255,255,255,0.45)');
  // 肥力小标记：四角的小绿芽越多越肥
  const n = o.fert >= 75 ? 3 : o.fert >= 45 ? 2 : o.fert >= 20 ? 1 : 0;
  for (let i = 0; i < n; i++) { p.circle(S - 9 - i * 6, S - 7, 2.2, '#ffe27a', INK, 1); }
  if (o.canal) { p.rect(0, 0, 5, S, 2, p.vgrad(0, S, '#8ad8de', '#4fa9bd'), INK, 1.8); }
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
