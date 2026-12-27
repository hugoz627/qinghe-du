// 剧情对话的背景：对应地点的场景，由现有的建筑、树、田、水面等拼成（静态，整屏缓存成一张图）。
import { INK, Pen, rng } from './pen';
import { pal } from './palette';
import { boat, drawBuildingStatic } from './buildings';
import { drawCropStatic } from './crops';
import { drawField, FIELD } from './field';
import { fenceRun, hills, mist, river, roadPath, sky, tree, type Env } from './landscape';

export type Loc = 'field' | 'brewery' | 'dock' | 'school' | 'market' | 'temple' | 'mill' | 'shed' | 'granary' | 'house' | 'teahouse' | 'apothecary' | 'loom' | 'street';

/** 按文字里的关键字猜地点；猜不出就按说话人平时待的地方 */
const KEYS: [Loc, RegExp][] = [
  ['brewery', /酒|坛|酿|曲/], ['dock', /渡|船|码头|江|汛|篙|缆|堤/], ['school', /学堂|书|墨|字|考|榜|砚/], ['market', /集市|商|货|价|订单|账/],
  ['temple', /社庙|庙|香|祭|灶|神/], ['mill', /磨|米面|水车/], ['shed', /工棚|木料|石料|桩|锤/], ['teahouse', /茶/], ['apothecary', /药|艾/],
  ['loom', /织|麻布|布/], ['field', /田|粟|稻|麦|谷|穗|锄|种|收成|苗|垄|肥|水渠/],
];
const HOME: Record<string, Loc> = { tianbo: 'field', ashi: 'field', hantie: 'shed', lugui: 'dock', liu: 'brewery', qin: 'market', shen: 'school', guanshi: 'street' };
export function locationFor(who: string | undefined, title: string, body: string): Loc | null {
  for (const text of [title, body]) for (const [loc, re] of KEYS) if (re.test(text)) return loc;   // 标题优先，再看正文
  return who ? HOME[who] ?? null : null;
}

const BUILD: Partial<Record<Loc, string>> = { brewery: 'brewery', dock: 'dock', school: 'school', market: 'market', temple: 'temple', mill: 'mill', shed: 'shed', teahouse: 'teahouse', apothecary: 'apothecary', loom: 'loom', granary: 'granary', house: 'house' };

/** 画满 W×H 的场景。地平线在 42% 处，前景是地面和一条小路，建筑在右、树在左，把左下留给站着的人。 */
export function drawLocationScene(p: Pen, loc: Loc, W: number, H: number, e: Env): void {
  const se = pal(e), r = rng(77 + loc.length * 13 + e.season), hz = H * 0.4;
  sky(p, 0, 0, W, hz + 8, e, 0);
  hills(p, 0, hz - 130, W, 150, e, 5 + loc.length);
  for (let x = -10; x < W + 10; x += 22 + r() * 16) tree(p, x, hz + 2 + r() * 6, 0.55 + r() * 0.25, r() < 0.3 ? 1 : 0, e, Math.floor(r() * 90));
  // 地面
  p.rect(0, hz, W, H - hz, 0, p.vgrad(hz, H - hz, se.grass[0], se.grass[1], se.grass[2]));
  p.seg(0, hz, W, hz, INK, 2.2);
  for (let i = 0; i < Math.round(W / 14); i++) p.oval(r() * W, hz + 20 + r() * (H - hz - 30), 30 + r() * 60, 8 + r() * 10, 'rgba(255,255,255,0.1)');
  const bx = W * 0.72, by = H * 0.6;
  if (loc === 'dock') {
    river(p, 0, hz - 6, W, H * 0.2, e, 0);
    boat(p, W * 0.28, hz + H * 0.07, 1.9, true); boat(p, W * 0.86, hz + H * 0.03, 1.1, false);
    p.at(bx, by - 6, 2.0, () => drawBuildingStatic(p, 'dock', { L: 3, season: e.season, festive: e.festive }));
  } else if (loc === 'field') {
    // 三行田，近大远小；田里种着当季的东西
    const rows = [{ y: hz + H * 0.06, s: 1.4 }, { y: hz + H * 0.15, s: 1.9 }, { y: hz + H * 0.27, s: 2.5 }];
    const crop = ['su', 'dao', 'gua', 'mai'][e.season];
    rows.forEach((row, ri) => {
      const sz = FIELD * row.s;
      for (let x = -((ri * 29) % sz); x < W; x += sz + 4) {
        p.at(x, row.y, row.s, () => { drawField(p, { wet: (x + ri) % 3 !== 0, season: e.season, fert: 60, canal: false }); });
        if (e.season === 3 && !e.festive) continue;
        for (const [dx, dy] of [[0.3, 0.78], [0.7, 0.82]] as const) p.at(x + sz * dx, row.y + sz * dy, row.s * 0.7, () => drawCropStatic(p, crop, 3));
      }
    });
    p.at(W * 0.82, hz + 4, 0.9, () => drawBuildingStatic(p, 'house', { L: 3, season: e.season, festive: e.festive }));
  } else {
    const id = BUILD[loc] ?? 'house';
    if (loc === 'street') { p.at(W * 0.78, by - 14, 1.55, () => drawBuildingStatic(p, 'house', { L: 3, season: e.season, festive: e.festive })); p.at(W * 0.34, hz + H * 0.14, 1.2, () => drawBuildingStatic(p, 'granary', { L: 3, season: e.season, festive: e.festive })); }
    else p.at(bx, by, 2.05, () => drawBuildingStatic(p, id, { L: 3, season: e.season, festive: e.festive }));
  }
  // 小路从前景绕向建筑门口
  roadPath(p, [[W * 0.05, H * 0.78], [W * 0.4, H * 0.7], [W * 0.62, H * 0.64], [W * 0.72, by + 10]], 22, e, 9);
  fenceRun(p, W * 0.02, hz + H * 0.11, W * 0.3, e);
  tree(p, W * 0.06, hz + H * 0.2, 1.7, 0, e, 3, 0);
  mist(p, 0, hz - 30, W, 50, 0, e.festive ? 0.1 : 0.2);
  // 前景压暗一点，让对话卡和人物更突出
  p.rect(0, H * 0.55, W, H * 0.45, 0, p.vgrad(H * 0.55, H * 0.45, 'rgba(30,20,10,0)', 'rgba(30,20,10,0.28)'));
}
