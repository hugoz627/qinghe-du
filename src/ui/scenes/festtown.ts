// 小镇的节庆层：春节雪夜（暖光、灯笼串、烟花、街上的人）、清明、端午、中秋。
// 夜色靠底图（天、水、地、暗角）来出，房子和人保持原色；再叠暖光、灯笼和红纸。
import type { App } from '../app';
import type { Want } from './folk';
import { bakePx, sprite, blit } from '../gfx/cache';
import { INK, Pen } from '../gfx/pen';
import { crackerBurst, dragonBoat, glow, glowOval, kite, lanternString, mooncakes, mugwort, bigMoon, fireworks } from '../gfx/festival';
import { drawFest, drawFestBox, sceneryVersion } from '../gfx/scenery';
import type { Door } from '../gfx/townmap';

export interface FestOpts { W: number; H: number; kk: number; blds: { cx: number; base: number; id: string }[]; road: [number, number][]; wellX: number; wellY: number; doors: Door[] }
const STRING_Y = [236, 330, 438, 546];

/** 春节：谁在干什么。贴春联的（主角，没有就秦若汀）、放鞭炮的（阿拾）、走亲戚的（田伯、柳三娘、其余人提着红盒子在街上走）。 */
const ACT = new Map<string, 'paste' | 'cracker' | 'gift'>();
export function festActors(): ReadonlyMap<string, 'paste' | 'cracker' | 'gift'> { return ACT; }
export function festActorWants(ids: string[], doors: Door[], FH: number, wellX: number, wellY: number): Map<string, Want> {
  ACT.clear();
  const out = new Map<string, Want>(), has = (id: string) => ids.includes(id);
  const paster = has('guanshi') ? 'guanshi' : has('qin') ? 'qin' : null;
  if (paster && doors.length) {
    const d = doors[Math.min(doors.length - 1, 1)];
    out.set(paster, { id: paster, role: 'work', sx: d.x + 16, sy: d.y + 9, sdir: -1 }); ACT.set(paster, 'paste');
  }
  if (has('ashi')) { out.set('ashi', { id: 'ashi', role: 'stand', sx: wellX + 62, sy: wellY + 26, sdir: -1 }); ACT.set('ashi', 'cracker'); }
  for (const id of ids) if (!out.has(id) && ['tianbo', 'liu', 'hantie', 'shen', 'lugui', 'qin'].includes(id) && ACT.size < 5 && (id === 'tianbo' || id === 'liu' || ACT.size < 4)) ACT.set(id, 'gift');
  void FH;
  return out;
}
/** 人身上的节日小件：红盒子（走亲戚）、手里的春联纸（贴春联）、吊着的鞭炮和炸开的火星（放鞭炮） */
export function festProp(app: App, p: Pen, f: { id: string; x: number; y: number; dir: number; pose: string }, FH: number): void {
  if (app.decor !== 'spring') return;
  const kind = ACT.get(f.id), t = app.t;
  if (kind === 'gift' && f.pose === 'walk') {
    const x = f.x + f.dir * 6, y = f.y - FH * 0.36 + Math.abs(Math.sin(t * 8)) * -1.2;
    const g = sprite('festgift', 16, 18, 8, 12, bakePx(), (pp) => {       // 红盒子：缓存成小图，每帧只一次 drawImage
      pp.rect(-5.5, -5, 11, 9, 1.2, pp.vgrad(-5, 9, '#ee5a3c', '#b8301f'), INK, 0.9);
      pp.seg(-5.5, -0.4, 5.5, -0.4, '#f6d070', 1.3); pp.seg(0, -5, 0, 4, '#f6d070', 1.3); pp.circle(0, -6, 2, '#f6d070', INK, 0.6);
    }, false);
    blit(p.c, g, x, y, 1);
  } else if (kind === 'paste') {
    const x = f.x - 9, y = f.y - FH * 0.78;
    if (!drawFestBox(p, 'couplet', x - 2.6, y, 5.2, 15)) p.rect(x - 2.6, y, 5.2, 15, 0.6, '#d8402c', INK, 0.8);
  } else if (kind === 'cracker') {
    const P = 3.4, u = (t % P) / P, x = f.x - 15, top = f.y - FH * 1.12;
    { const c = p.c; c.lineCap = 'round'; c.strokeStyle = '#7a5a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, top - 6); c.lineTo(x, f.y - 2); c.stroke(); }        // 竹竿
    if (u < 0.58) { drawFest(p, 'cracker', x, top - 4, 0.58, Math.sin(t * 9) * 0.04); if (u > 0.4) glow(p, x, top + 10, 12, 0.5, '255,230,150'); }
    else crackerBurst(p, x, top + 8, (u - 0.58) / 0.42);
  }
}

/** 节庆里不动的那部分，直接画进小镇底图（底图本来就按建筑位置缓存）：夜里地上的暖光（门前、水井、街灯、灯笼串下的红光）、
 *  清明的薄绿雾、端午门边的艾草、中秋的月亮与月饼。这样每帧不用再多铺一张整图。 */
export function festStatic(d: App['decor'], pp: Pen, o: FestOpts): void {
  if (!d) return;
  if (d === 'spring' || d === 'zhongqiu') {
    const warm = d === 'spring' ? '255,184,84' : '255,226,150';
    for (const q of o.doors) {
      glowOval(pp, q.x, q.y + 8, q.w * 0.95, q.w * 0.28, d === 'spring' ? 0.62 : 0.4, warm);       // 门前的光
      glowOval(pp, q.x, q.y + 2, q.w * 0.5, q.w * 0.14, d === 'spring' ? 0.5 : 0.3, '255,236,170');
    }
    glowOval(pp, o.wellX, o.wellY + 6, 56, 20, 0.5, warm);
    if (d === 'spring') for (const y of STRING_Y) { const x = roadX(o.road, y); for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) glowOval(pp, x + k * 70, y + 22, 22, 8, 0.34, '255,96,60'); }   // 灯笼串下面的红光
    if (d === 'zhongqiu') { bigMoon(pp, o.W * 0.72, 40, 20); mooncakes(pp, o.wellX + 30, o.wellY + 14); }
  } else if (d === 'qingming') {
    pp.rect(0, 0, o.W, o.H, 0, 'rgba(176,230,186,0.12)');
  } else if (d === 'duanwu') {
    for (const b of o.blds) mugwort(pp, b.cx + 20 * o.kk, b.base - 1);
    for (const [x, y] of [[o.wellX - 40, o.wellY - 6], [o.wellX + 40, o.wellY - 6]]) mugwort(pp, x, y);
  }
}
function roadX(road: [number, number][], y: number): number {
  for (let i = 1; i < road.length; i++) if (road[i][1] >= y) { const a = road[i - 1], b = road[i], t = (y - a[1]) / Math.max(0.001, b[1] - a[1]); return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, t)); }
  return road[road.length - 1][0];
}

/** 房子和人之上的节庆层：灯笼串（每串一张小图）、灯笼光晕的闪、风筝、龙舟、飘絮。烟花放在屏幕坐标里，见 festSky。 */
export function festivalLayer(app: App, p: Pen, o: FestOpts, px: number): void {
  const d = app.decor, t = app.t;
  if (!d) return;
  const { W, H } = o, road = o.road;
  const strings = d === 'spring' ? STRING_Y : d === 'zhongqiu' ? STRING_Y.slice(0, 3) : [];
  for (const y of strings) {
    const x = roadX(road, y), round = d === 'zhongqiu';
    const spr = sprite(`fstr:${sceneryVersion()}:${d}`, 170, 64, 85, 20, px, (pp) => { lanternString(pp, -74, 74, -6, 0, round ? 5 : 6, round); if (!round) for (let k = 1; k < 6; k++) glow(pp, -74 + k * (148 / 6), -6 + Math.sin((k / 6) * Math.PI) * 12 + 11, 17, 0.4); }, false);
    blit(p.c, spr, x, y);
    // 灯笼的光晕已经画进串的小图里
  }
  if (d === 'qingming') {
    for (let i = 0; i < 16; i++) { const x = ((i * 53 + t * 14) % (W + 20)) - 10, y = (i * 41 + t * 22) % (H - 100) + 90; p.circle(x + Math.sin(t + i) * 6, y, 1.8, 'rgba(255,255,255,0.8)'); }
    kite(p, W * 0.2, 60 + Math.sin(t) * 5, t, '#ef6a5a', W * 0.2 - 20, 150); kite(p, W * 0.55, 40 + Math.sin(t + 1) * 5, t, '#4f9ad0', W * 0.55 + 30, 140); kite(p, W * 0.82, 70 + Math.sin(t + 2) * 5, t, '#f2c14e', W * 0.82 + 10, 160);
  } else if (d === 'duanwu') {
    dragonBoat(p, ((t * 20) % (W + 220)) - 100, 86, t, 0.62);
  }
}
/** 烟花：画在屏幕坐标的地图可视区上半部（不随地图滚动），更大更密；不接收点击 */
export function festSky(app: App, p: Pen, view: { x: number; y: number; w: number; h: number }): void {
  if (app.decor !== 'spring') return;
  fireworks(p, view.x + 14, view.x + view.w - 14, view.y + 8, view.y + Math.min(view.h * 0.52, 280), app.t, 3);
}
