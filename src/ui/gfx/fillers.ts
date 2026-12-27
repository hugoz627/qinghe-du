// 空地上的景：菜畦、竹林、水塘、晒谷场、草垛、树丛。原点在落脚点中心，向上为负 y。
import { INK, Pen, mix, rng, tone } from './pen';
import { SEASON, STONE, WOOD, pal } from './palette';
import { drawProp } from './scenery';
import { bamboo, flowers, grassTuft, reeds, rock, tree, type Env } from './landscape';

export const FILLER_BOX = { w: 120, h: 84, ox: 60, oy: 66 };
export const FILLER_KINDS = 7;

export function drawFiller(p: Pen, kind: number, e: Env, seed: number): void { p.withInk(0.6, () => filler0(p, kind, e, seed)); }
function filler0(p: Pen, kind: number, e: Env, seed: number): void {
  const se = pal(e), r = rng(seed * 7 + 3), win = e.season === 3;
  switch (kind % FILLER_KINDS) {
    case 0: { // 菜畦：木框里四行菜
      p.poly([-34, 2, 30, 2, 40, -16, -24, -16], p.vgrad(-16, 18, '#9a6a3c', '#6e4526'), INK, 2.4);
      for (let row = 0; row < 4; row++) {
        const y = -2 - row * 3.6, x0 = -30 + row * 2.6;
        for (let k = 0; k < 6; k++) {
          const x = x0 + k * 10.6;
          if (win) { p.oval(x, y, 3.6, 1.6, 'rgba(255,255,255,0.85)'); continue; }
          p.oval(x, y - 1.6, 4.4, 3.8, p.vgrad(y - 5, 7, row % 2 ? '#b8e46e' : '#9ad468', row % 2 ? '#5aa845' : '#3f9a40'), INK, 1.5);
          p.seg(x - 1, y - 3, x + 1.4, y - 1, 'rgba(255,255,255,0.5)', 1);
        }
      }
      p.rect(-38, -3, 5, 8, 1.4, WOOD.mid, INK, 1.6); p.rect(34, -19, 5, 8, 1.4, WOOD.mid, INK, 1.6);
      break;
    }
    case 1: { // 竹林
      bamboo(p, -14, 2, 0.9, e, seed, 0); bamboo(p, 12, 0, 1.0, e, seed + 1, 0); bamboo(p, 0, -4, 0.75, e, seed + 2, 0);
      grassTuft(p, -26, 1, e, seed); rock(p, 26, 2, 0.5);
      break;
    }
    case 2: { // 水塘：石沿、荷叶、芦苇
      p.oval(0, -6, 38, 15, p.vgrad(-20, 30, tone(STONE.hi, 0.1), STONE.lo), INK, 2.6);
      p.oval(0, -6.5, 33, 11.6, p.vgrad(-18, 22, se.water[0], se.water[1]), INK, 2);
      p.oval(-8, -9, 11, 2.6, 'rgba(255,255,255,0.5)');
      if (!win) { for (const [x, y, rr] of [[8, -4, 4.6], [-12, -3, 3.8], [16, -8, 3.2]]) { p.oval(x, y, rr, rr * 0.5, p.vgrad(y - 3, 5, '#a8e070', '#4f9f45'), INK, 1.3); } p.circle(8, -6, 1.8, '#f8b4c8', INK, 1); }
      reeds(p, -30, -4, 0.7, 0, e);
      break;
    }
    case 3: { // 晒谷场：圆席 + 谷粒 + 木耙
      p.oval(0, -4, 36, 13, '#8a6a3a', INK, 2.4);
      p.oval(0, -5.4, 32, 10.6, p.vgrad(-16, 22, '#ffe08a', '#e3b04a'), INK, 1.6);
      for (let k = 0; k < 7; k++) p.seg(-24 + k * 8, -9 + (k % 2) * 2, -20 + k * 8, -2 + (k % 2) * 2, 'rgba(170,110,30,0.35)', 1.2);
      p.seg(14, -14, 30, 3, INK, 4.6); p.seg(14, -14, 30, 3, '#c08a52', 2.4); p.seg(10, -16, 18, -12, INK, 4); p.seg(10, -16, 18, -12, '#c08a52', 2);
      p.path('M-38 2 Q-40 -8 -34 -10 L-28 -10 Q-24 -8 -26 2 Z', p.vgrad(-10, 12, '#f9edc8', '#d9c08a'), INK, 1.8);
      break;
    }
    case 4: { // 草垛 + 篱
      if (drawProp(p, 'haystack', e, -10, 2, 1.0)) { drawProp(p, 'haystack', e, 16, 5, 0.78); for (let k = 0; k < 4; k++) p.rect(-38 + k * 8, -10, 3.4, 12, 1, WOOD.mid, INK, 1.2); p.seg(-39, -6, -8, -6, INK, 3.2); p.seg(-39, -6, -8, -6, '#c08a52', 1.4); break; }
      for (const [x, s] of [[-10, 1], [14, 0.8]] as const) {
        p.path(`M${x - 15 * s} 0 Q${x - 15 * s} ${-18 * s} ${x} ${-30 * s} Q${x + 15 * s} ${-18 * s} ${x + 15 * s} 0 Z`, p.vgrad(-30 * s, 30 * s, '#f2d684', '#c9a050'), INK, 2.4);
        p.seg(x - 8 * s, -8 * s, x + 8 * s, -12 * s, 'rgba(120,80,20,0.4)', 1.2); p.seg(x - 5 * s, -18 * s, x + 5 * s, -20 * s, 'rgba(120,80,20,0.4)', 1.2);
      }
      for (let k = 0; k < 4; k++) { p.rect(-34 + k * 8, -10, 3.4, 12, 1, WOOD.mid, INK, 1.4); }
      p.seg(-35, -6, -4, -6, INK, 3.6); p.seg(-35, -6, -4, -6, '#c08a52', 1.6);
      break;
    }
    case 5: { // 一株大树 + 花草
      tree(p, 6, 0, 0.95, seed % 4 === 1 ? 2 : 0, e, seed, 0);
      flowers(p, -26, -4, e, seed); grassTuft(p, -16, 0, e, seed + 1); flowers(p, 24, -2, e, seed + 2);
      break;
    }
    default: { // 双树 + 石
      tree(p, -14, 0, 0.78, 1, e, seed, 0); tree(p, 16, 2, 0.66, 0, e, seed + 1, 0); rock(p, 0, 4, 0.55);
      if (r() < 2) grassTuft(p, 28, 3, e, seed);
    }
  }
  void mix;
}
