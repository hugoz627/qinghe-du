// 田块：田埂、垄、湿土/干土、荒地。静态，缓存成精灵图。
import { INK, Pen, roundRectPath } from './pen';
import { SEASON } from './palette';
import { soilImage } from './scenery';

export const FIELD = 56;

/** 一块田（逻辑尺寸 FIELD×FIELD，原点在左上角）：田埂 + 4 条垄。湿土深褐、沟里有水光；干土浅黄、有裂纹。 */
export function drawField(p: Pen, o: { wet: boolean; season: number; fert: number; canal: boolean }): void {
  const S = FIELD, se = SEASON[o.season];
  // 手绘田块图（干/湿/肥）：有就整块盖上，再补肥力小豆和渠水；没有就用下面代码画的
  const kind = o.fert >= 75 ? 'fert' : o.wet ? 'wet' : 'dry', art = soilImage(kind);
  if (art) { soilTile(p, art, kind, o); fieldMarks(p, o); return; }
  // 田埂（草沿）
  p.rect(0, 0, S, S, 8, p.vgrad(0, S, se.grass[0], se.grass[2]), INK, 2.6);
  p.seg(6, 2.6, S - 6, 2.6, 'rgba(255,255,255,0.45)', 1.6);
  const frost = o.season === 3;
  // 土床：松软的泥，一团团翻起的土块，边缘用半透明的深褐线勾，不用硬描边
  const bed = o.wet ? ['#86593a', '#5a3822'] : ['#d9ae78', '#b98a56'];
  p.rect(4, 4, S - 8, S - 8, 6, p.vgrad(4, S - 8, bed[0], bed[1]), 'rgba(60,34,18,0.75)', 1.8);
  const soft = o.wet ? 'rgba(40,22,12,0.22)' : 'rgba(110,70,36,0.18)';
  const hiC = o.wet ? 'rgba(255,214,170,0.3)' : 'rgba(255,244,214,0.6)';
  for (let row = 0; row < 4; row++) {
    const y = 12 + row * 11.2;
    for (let k = 0; k < 4; k++) {
      const x = 10 + k * 12.8 + (row % 2) * 6 + ((row * 7 + k * 3) % 3) - 1;
      p.oval(x, y + 1.8, 9.4, 5.4, soft);                                         // 土块的影
      p.oval(x, y, 8.8, 5.2, p.vgrad(y - 5, 10, o.wet ? '#946745' : '#ecc48c', o.wet ? '#74492c' : '#d3a46e'));
      p.oval(x - 2.6, y - 2, 3.6, 1.3, hiC);
    }
  }
  if (o.wet) { for (const [x, y] of [[18, 17], [38, 28], [24, 44], [42, 12]]) p.oval(x, y, 4.4, 1.1, 'rgba(190,225,235,0.32)'); } // 湿土泛一点水光
  else for (const [x, y, l] of [[14, 14, 5], [34, 24, 6], [20, 40, 5], [40, 46, 5]]) { p.seg(x, y, x + l, y + 1.4, 'rgba(100,62,30,0.5)', 0.9); p.seg(x + l * 0.5, y + 0.7, x + l * 0.4, y + 3.6, 'rgba(100,62,30,0.4)', 0.8); }
  if (frost) p.rect(4, 4, S - 8, S - 8, 5, 'rgba(255,255,255,0.5)');
  fieldMarks(p, o);
}
/** 手绘田块：圆角裁一格，细线描边；肥田按干湿补一点提示（湿 = 偏蓝的水光，干 = 偏黄），冬天盖一层霜 */
function soilTile(p: Pen, art: CanvasImageSource, kind: string, o: { wet: boolean; season: number }): void {
  const c = p.c, S = FIELD;
  c.save(); roundRectPath(c, 0, 0, S, S, 6); c.clip();
  c.drawImage(art, 0, 0, S, S);
  if (kind === 'fert') {
    if (o.wet) { p.rect(0, 0, S, S, 0, 'rgba(96,156,196,0.20)'); for (const [x, y, w] of [[14, 16, 9], [34, 28, 8], [20, 42, 10], [42, 12, 7]]) p.oval(x, y, w, 1.6, 'rgba(190,226,240,0.45)'); }
    else p.rect(0, 0, S, S, 0, 'rgba(214,176,110,0.16)');
  }
  if (o.season === 3) p.rect(0, 0, S, S, 0, 'rgba(255,255,255,0.4)');
  c.restore();
  p.rect(0, 0, S, S, 6, undefined, 'rgba(70,42,24,0.7)', 1.6);
}
/** 肥力小金豆与渠水边（手绘田块和代码田块共用） */
function fieldMarks(p: Pen, o: { fert: number; canal: boolean }): void {
  const S = FIELD;
  const n = o.fert >= 75 ? 3 : o.fert >= 45 ? 2 : o.fert >= 20 ? 1 : 0;
  for (let i = 0; i < n; i++) p.circle(S - 9 - i * 6.4, S - 7, 2.4, '#ffe27a', INK, 1.1);
  if (o.canal) p.rect(0, 5, 4.4, S - 10, 2, p.vgrad(0, S, '#8ad8de', '#4fa9bd'), INK, 1.6);
}
/** 荒地：杂草与碎石 */
export function drawWild(p: Pen, o: { season: number; seed: number }): void {
  const S = FIELD, se = SEASON[o.season];
  const art = soilImage('wild');
  if (art) { soilTile(p, art, 'wild', { wet: false, season: o.season }); return; }
  p.rect(0, 0, S, S, 7, p.vgrad(0, S, se.grass[1], se.grass[2]), INK, 2.2);
  let k = o.seed * 7 + 3;
  const r = () => { k = (k * 1103515245 + 12345) & 0x7fffffff; return k / 0x7fffffff; };
  for (let i = 0; i < 6; i++) { const x = 8 + r() * (S - 16), y = 14 + r() * (S - 20); p.seg(x, y, x - 2, y - 8, se.leaf[1], 2.2); p.seg(x, y, x + 3, y - 7, se.leaf[0], 2.2); p.seg(x, y, x + 6, y - 5, se.leaf[1], 2); }
  for (let i = 0; i < 2; i++) { const x = 10 + r() * (S - 20), y = 12 + r() * (S - 20); p.oval(x, y, 6, 4, p.vgrad(y - 4, 8, '#c8ccc4', '#8a9088'), INK, 1.8); }
  if (o.season < 3) for (let i = 0; i < 2; i++) p.circle(10 + r() * (S - 20), 10 + r() * (S - 20), 1.8, se.bloom, INK, 0.8);
  if (o.season === 3) p.rect(0, 0, S, S, 7, 'rgba(255,255,255,0.35)');
}
