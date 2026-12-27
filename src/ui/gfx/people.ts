// 人物：七位居民的地图小人（行走/干活/歇息）与胸像，共用同一套骨架和脸。
// 每个人的身高、肩宽、脸型、眉眼、站姿都不同；年纪、经历写在脸和姿势上，不靠衣服颜色区分。
// 单位坐标：脚底中心为原点，向上为负 y，身高约 100×H。
import { INK, Pen, tone, tracePath } from './pen';
import { GOLD, RED, WOOD } from './palette';
import { blit, sprite } from './cache';
import { walkPhase } from './artManifest';
import { bustPath, drawArt, fullPath, getImage, hasMap, mapFrames, personArt } from './portraits';

export type Pose = 'idle' | 'walk' | 'work' | 'rest';
export type Expr = 'calm' | 'smile' | 'stern' | 'sad' | 'kind' | 'sly' | 'bright' | 'joy';
/** 每个人平时的神态：田伯慈和、阿拾机灵、柳三娘爽利。 */
export const DEFAULT_EXPR: Record<string, Expr> = { tianbo: 'kind', ashi: 'sly', hantie: 'calm', lugui: 'calm', liu: 'bright', qin: 'smile', shen: 'calm', guanshi: 'smile' };

interface Face { w: number; top: number; jaw: number; chin: number; flat: number }
interface Look {
  age: number;
  skin: [string, string]; hair: string; robe: [string, string]; trim: string; pants: string; sash: string; shoe: string;
  H: number; sw: number; hw: number; stoop: number; hs: number;     // 身高系数、肩半宽、腰/下摆半宽、驼背、头大小
  face: Face; eye: 'almond' | 'narrow' | 'round' | 'tired' | 'sharp'; eyeGap: number; eyeW: number;
  brow: number; browTilt: number; browCol?: string; nose: number; mouthW: number;
  hairStyle: 'elder' | 'buns' | 'band' | 'hat' | 'bun' | 'pony' | 'cap' | 'futou';
  garb: 'short' | 'long' | 'jacket';
  beard?: 'goatee' | 'long' | 'stubble'; wrinkles?: number; bags?: boolean; scar?: boolean; freckles?: boolean; limp?: boolean; bare?: boolean; patch?: boolean;
  prop: 'hoe' | 'basket' | 'hammer' | 'pole' | 'jar' | 'abacus' | 'book' | 'scroll';
  bg: [string, string];   // 头像底色
}
export const LOOKS: Record<string, Look> = {
  // 田伯：63 岁老农。矮、瘦、微驼，脸长而颧骨高，眼窝深，白须。
  tianbo: { age: 63, skin: ['#dcae82', '#b98557'], hair: '#ece9e2', robe: ['#9d7d52', '#765a38'], trim: '#c9ab74', pants: '#6a5a44', sash: '#8a6a3a', shoe: '#5a4636',
    H: 0.9, sw: 14.5, hw: 12, stoop: 6, hs: 0.95, face: { w: 14.2, top: 16.5, jaw: 9, chin: 19.5, flat: 0.2 }, eye: 'narrow', eyeGap: 6.6, eyeW: 3.4,
    brow: 3.6, browTilt: 0.12, browCol: '#d8d6d0', nose: 1.25, mouthW: 3.6, hairStyle: 'elder', garb: 'short', beard: 'long', wrinkles: 3, bare: true, patch: true, prop: 'hoe', bg: ['#e6efd2', '#bcd49a'] },
  // 阿拾：14 岁孤女。瘦小，脸窄下巴尖，眼神警觉，不是娃娃脸；补丁衣。
  ashi: { age: 14, skin: ['#f1cda8', '#d9a67e'], hair: '#2e2622', robe: ['#86b072', '#5d8750'], trim: '#e6d79a', pants: '#cfc2a0', sash: '#b55a4a', shoe: '#6a5240',
    H: 0.76, sw: 10.5, hw: 9.5, stoop: 1.5, hs: 1.12, face: { w: 13.4, top: 15.5, jaw: 8, chin: 17.2, flat: 0 }, eye: 'round', eyeGap: 6.4, eyeW: 3.2,
    brow: 2.4, browTilt: 0.18, nose: 0.9, mouthW: 3.1, hairStyle: 'buns', garb: 'jacket', freckles: true, patch: true, bare: true, prop: 'basket', bg: ['#f5ead0', '#e6cf9c'] },
  // 韩铁：41 岁老卒。高、宽肩、方颌，粗眉，左腿有伤，脸上一道疤。
  hantie: { age: 41, skin: ['#d7a075', '#a8714a'], hair: '#2e2824', robe: ['#707d8e', '#4b5766'], trim: '#c04a3a', pants: '#3e444e', sash: '#6b3c2a', shoe: '#2e2a26',
    H: 1.1, sw: 21, hw: 15, stoop: 0, hs: 0.97, face: { w: 16.8, top: 16.5, jaw: 15, chin: 16.2, flat: 0.9 }, eye: 'sharp', eyeGap: 7.4, eyeW: 3.3,
    brow: 4.2, browTilt: 0.25, nose: 1.5, mouthW: 4.6, hairStyle: 'band', garb: 'short', beard: 'stubble', wrinkles: 1, scar: true, limp: true, prop: 'hammer', bg: ['#dfe4ea', '#aab6c4'] },
  // 陆归舟：56 岁老艄公。高而精瘦，脸被江风吹得又黑又深，眯眼，稀疏灰须，竹笠。
  lugui: { age: 56, skin: ['#c99970', '#9a6b44'], hair: '#9a9a96', robe: ['#4f7c8e', '#36596a'], trim: '#bcd0d4', pants: '#34454c', sash: '#7a6a4a', shoe: '#6a5640',
    H: 1.06, sw: 16.5, hw: 12.5, stoop: 3, hs: 0.93, face: { w: 13.4, top: 17, jaw: 8.4, chin: 21, flat: 0.1 }, eye: 'narrow', eyeGap: 6.4, eyeW: 3.5,
    brow: 3.2, browTilt: 0.05, browCol: '#8a8a86', nose: 1.6, mouthW: 3.8, hairStyle: 'hat', garb: 'short', beard: 'goatee', wrinkles: 3, bare: true, prop: 'pole', bg: ['#d6e8ec', '#9cc4cc'] },
  // 柳三娘：37 岁寡妇。身段匀称偏丰，脸盘端正，眼下有倦色，素净。
  liu: { age: 37, skin: ['#f3d3b6', '#d9aa86'], hair: '#2a2024', robe: ['#b0607a', '#82405a'], trim: '#efe2c8', pants: '#6a3a4a', sash: '#efe2c8', shoe: '#4a3a34',
    H: 0.97, sw: 15, hw: 19, stoop: 0, hs: 0.98, face: { w: 15.2, top: 16.5, jaw: 11.2, chin: 18.4, flat: 0.3 }, eye: 'tired', eyeGap: 6.6, eyeW: 3.6,
    brow: 2.2, browTilt: -0.05, nose: 1.1, mouthW: 3.5, hairStyle: 'bun', garb: 'long', bags: true, prop: 'jar', bg: ['#f3dfe2', '#dcaebb'] },
  // 秦若汀：26 岁行商之女。修长，下巴略尖，眼神利，嘴角带一点笑。
  qin: { age: 26, skin: ['#f6d9bf', '#dfb18c'], hair: '#2e2638', robe: ['#4ea3a3', '#2f7781'], trim: '#f0c24e', pants: '#2e5a64', sash: '#d9a73a', shoe: '#3a3040',
    H: 1.04, sw: 14, hw: 16, stoop: 0, hs: 0.96, face: { w: 14.2, top: 16.8, jaw: 8, chin: 20.4, flat: 0 }, eye: 'sharp', eyeGap: 6.8, eyeW: 3.7,
    brow: 2.2, browTilt: 0.3, nose: 1.1, mouthW: 3.7, hairStyle: 'pony', garb: 'jacket', prop: 'abacus', bg: ['#d8eeea', '#9fcfcb'] },
  // 沈砚秋：31 岁落第书生。瘦长微驼，脸窄长，眼下青，神情疲而不颓。
  shen: { age: 31, skin: ['#f1d9bd', '#d3ae8a'], hair: '#252030', robe: ['#7385ad', '#4f618a'], trim: '#e8e4f0', pants: '#4a5d86', sash: '#3a4a70', shoe: '#2c2c34',
    H: 1.03, sw: 14, hw: 14.5, stoop: 3.5, hs: 0.95, face: { w: 13.2, top: 18, jaw: 9.6, chin: 21.5, flat: 0.15 }, eye: 'tired', eyeGap: 6.4, eyeW: 3.3,
    brow: 2, browTilt: -0.08, nose: 1.3, mouthW: 3.2, hairStyle: 'cap', garb: 'long', bags: true, wrinkles: 1, prop: 'book', bg: ['#e2e4f0', '#b4b9d8'] },
  // 管事（主角）：郡府新派来的渡口管事。青碧官衫、幞头，一纸文书、一把旧钥匙。
  guanshi: { age: 28, skin: ['#f3d6b8', '#d6ad88'], hair: '#26202a', robe: ['#4a9a8e', '#2c6c6a'], trim: '#f4ead0', pants: '#2f4a4c', sash: '#b8402e', shoe: '#2a2428',
    H: 1.2, sw: 16, hw: 15, stoop: 0, hs: 0.8, face: { w: 14.6, top: 17, jaw: 10.8, chin: 20.4, flat: 0.35 }, eye: 'almond', eyeGap: 6.6, eyeW: 3.6,
    brow: 2.8, browTilt: 0.12, nose: 1.2, mouthW: 3.6, hairStyle: 'futou', garb: 'long', prop: 'scroll', bg: ['#d6ece6', '#9cccc2'] },
};

export interface FigOpts { pose: Pose; t: number; dir: number; expr?: Expr; prop?: boolean; seed?: number; blink?: boolean; /** 走过的路程（逻辑像素）：给了就按路程换帧，脚不滑 */ step?: number; /** -1..1：朝向的连续值，用于转身（绝对值小于 1 时人被横向压扁）；不给则按 dir */ facing?: number }
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

let figPx = 2;
/** 每帧由界面层告知"每逻辑像素对应的设备像素数"，缓存的人物图按它取清晰度。 */
export function setFigurePx(v: number): void { figPx = v; }
const TAU = Math.PI * 2;
/** 地图小人。(x,y) 为脚底，h 为目标像素身高（以 H=1 的人为准，高矮由各人 H 决定）。
 *  走、干活按相位量化成 10/12 帧缓存成精灵图；站、坐只有 1 帧（外加眨眼一帧）。 */
export function drawFigure(p: Pen, id: string, x: number, y: number, h: number, o: FigOpts): void {
  const look = LOOKS[id] ?? LOOKS.tianbo;
  const s = h / 100;
  const expr = o.expr && o.expr !== 'calm' ? o.expr : DEFAULT_EXPR[id] ?? 'calm';
  const facing = o.facing ?? o.dir, dir = facing < 0 ? -1 : 1, squash = o.facing === undefined ? 1 : Math.max(0.05, Math.min(1, Math.abs(o.facing)));
  const c = p.c;
  if (squash < 1) { c.save(); c.translate(x, 0); c.scale(squash, 1); c.translate(-x, 0); }
  p.shadow(x, y + 1, h * 0.3 * (0.8 + look.sw / 40), 0.34);
  if (!drawFigureArt(p, id, x, y, h, { ...o, dir, expr })) {
    const px = clampN(1.4 + s * 1.3, 1.5, 3.2);
    const U = px / s / 3;
    const walk = o.pose === 'walk', work = o.pose === 'work';
    const N = walk ? 10 : work ? 12 : 1, rate = walk ? 8.5 : work ? 5.2 : 1.5;
    const phase = (((o.t * rate + (o.seed ?? 0)) % TAU) + TAU) % TAU;
    const f = N === 1 ? 0 : Math.floor((phase / TAU) * N) % N;
    const blink = N === 1 && ((o.t * 0.8 + (o.seed ?? 0) * 0.37) % 4.2) > 4.08;
    const key = `fig:${id}:${o.pose}:${expr}:${dir < 0 ? 'L' : 'R'}:${f}:${blink ? 1 : 0}:${o.prop === false ? 0 : 1}:${Math.round(h)}`;
    const spr = sprite(key, 100, 150, 50, 138, figPx * s, (pp) => body(pp, look, { pose: o.pose, t: ((f / N) * TAU) / rate, seed: 0, dir, expr, prop: o.prop, blink }, U, false));
    blit(c, spr, x, y, s);
  }
  if (squash < 1) c.restore();
}
/** 用插画画人：大尺寸用全身立绘（轻微呼吸），小尺寸用地图小人的帧（走路起伏、干活摆动）。没有图返回 false。 */
function drawFigureArt(p: Pen, id: string, x: number, y: number, h: number, o: FigOpts & { expr: Expr; dir: number }): boolean {
  const flip = o.dir < 0, t = o.t, seed = o.seed ?? 0;
  if (h >= 110) {
    const fp = fullPath(id, o.expr);
    if (getImage(fp)) { const br = Math.sin(t * 1.6 + seed); return drawArt(p, id, fp, x, y, h, figPx, { flip, sy: 1 + 0.01 * br, sx: 1 - 0.005 * br }); }
  }
  const art = personArt(id);
  if (!art) return false;
  const pose = o.pose;
  // 地图小人：有专门的动作帧就用；还没有时，用全身立绘缩小凑数（走路有起伏、干活有摆动，转身照常）
  const fpath = fullPath(id, o.expr);
  const mapped = hasMap(id), frames = mapped ? mapFrames(id, pose) : fpath ? [fpath] : undefined;
  if (!frames) return false;
  if (!mapped && !getImage(fpath)) return false;
  const hh = mapped ? h * art.mapScale : h, dir = flip ? -1 : 1, lift = 0.13;
  let dy = 0, rot = 0, sx = 1, sy = 1, idx = 0;
  const N = frames.length;
  if (pose === 'walk' && o.step !== undefined) {
    // 步频跟着走过的路程：每 0.2 倍身高换一个半步，脚不滑。跨步—交错交替，交错时身体最高。
    const wp = walkPhase(o.step, h, N), sp = Math.max(0, o.step) / (0.2 * h), fr = wp.frac;
    idx = wp.idx;
    dy = -Math.sin(Math.PI * fr) * h * (idx % 2 ? 0.04 : 0.022); rot = Math.sin(Math.PI * sp) * 0.012 * dir;
  } else {
    const rate = pose === 'walk' ? 8.5 : pose === 'work' ? 5.2 : 1.5;
    const ph = t * rate + seed, c1 = Math.cos(ph), s1 = Math.sin(ph);
    idx = N === 1 ? 0 : Math.floor((((ph % TAU) + TAU) % TAU) / TAU * N) % N;
    if (pose === 'walk') { dy = -Math.abs(s1) * h * 0.045; rot = s1 * 0.04 * dir; sy = 1 + 0.03 * c1 * c1 - 0.012; sx = 1 - 0.015 * c1 * c1; }
    else if (pose === 'work') { if (N === 1) { rot = s1 * (mapped ? 0.035 : 0.075) * dir; sy = 1 - 0.02 * Math.max(0, s1); } else dy = -Math.abs(s1) * h * 0.012; }
    else { const br = Math.sin(t * 1.6 + seed); sy = 1 + 0.01 * br; sx = 1 - 0.005 * br; }
  }
  return drawArt(p, id, frames[idx], x, y + dy, hh, figPx, { flip, rot, sx, sy, lift });
}
/** 胸像：在 (x,y,size,size) 的方块里构图，底边对齐方块底边；帽、髻可以探出上沿（见 drawPortraitCard）。双手在胸前拿着东西。 */
export function drawPortrait(p: Pen, id: string, x: number, y: number, size: number, expr: Expr = DEFAULT_EXPR[id] ?? 'calm', t = 0, still = false): void {
  const look = LOOKS[id] ?? LOOKS.tianbo;
  const rig = rigOf(look, { pose: 'idle', t, dir: 1 }, false);
  const T = look.face.top * look.hs;
  const ex = look.hairStyle === 'hat' ? T * 0.95 : look.hairStyle === 'cap' ? T * 0.6 + 3 : look.hairStyle === 'futou' ? T * 0.72 + 3 : look.hairStyle === 'bun' ? 17 : look.hairStyle === 'buns' ? 10 : 8;
  const bottom = rig.ny + 30, top = rig.hy - T - ex;
  const s = Math.min((size * 0.9) / (2 * look.sw + 10), (size * 1.06) / (bottom - top));
  p.at(x + size / 2, y + size, s, () => { p.c.translate(0, -bottom); body(p, look, { pose: 'idle', t, dir: 1, expr, prop: true, blink: still ? false : undefined }, 1 / s * 0.9, true); });
}
/** 带底的头像卡：圆角方块，帽子和发髻可以探出上沿和两侧。 */
/** 头像卡（缓存成图；不眨眼，列表里 7 张同时画也不费力）。 */
export function drawPortraitCard(p: Pen, id: string, x: number, y: number, size: number, expr: Expr = DEFAULT_EXPR[id] ?? 'calm', t = 0): void {
  const m = size * 0.2;
  const bp = bustPath(id, expr), art = getImage(bp) ? bp : undefined;
  const spr = sprite(`card:${id}:${expr}:${Math.round(size)}:${art ?? ''}`, size + m * 2, size * 1.5, m, size * 0.4, figPx, (pp) => portraitCardRaw(pp, id, 0, 0, size, expr, 0.0, INK, art));
  blit(p.c, spr, x, y);
  void t;
}
function portraitCardRaw(p: Pen, id: string, x: number, y: number, size: number, expr: Expr, t: number, ring = INK, art?: string): void {
  const look = LOOKS[id] ?? LOOKS.tianbo;
  const c = p.c, r = size * 0.16;
  p.rect(x, y, size, size, r, p.vgrad(y, size, look.bg[0], look.bg[1]), ring, 2.4);
  c.save();
  // 裁剪区：卡片本身 ∪ 卡片上方（含左右各探出 12%）
  c.beginPath();
  c.rect(x - size * 0.12, y - size * 0.34, size * 1.24, size * 0.34 + size * 0.5);
  c.moveTo(x, y + size * 0.5); c.lineTo(x, y + size - r); c.arcTo(x, y + size, x + r, y + size, r); c.lineTo(x + size - r, y + size); c.arcTo(x + size, y + size, x + size, y + size - r, r); c.lineTo(x + size, y + size * 0.5); c.closePath();
  c.clip();
  const bi = art ? getImage(art) : null;
  if (bi) { const ih = Math.min(size * 1.2, size * 1.06 * bi.height / bi.width); drawArt(p, id, art, x + size / 2, y + size, ih, figPx, { foot: [0.5, 1], flip: false }); }
  else drawPortrait(p, id, x, y, size, expr, t, true);
  c.restore();
  p.rect(x, y, size, size, r, undefined, ring, 2.4);
}

// ============================================================ 骨架
interface V { x: number; y: number }
/** 两节骨 IK：肩/髋 S 到 目标 T，返回关节（肘/膝）。bend=±1 决定关节朝哪边弯。 */
function ik(S: V, T: V, l1: number, l2: number, bend: number): V {
  let dx = T.x - S.x, dy = T.y - S.y;
  let d = Math.hypot(dx, dy);
  const maxD = (l1 + l2) * 0.998;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < 0.01) return { x: S.x, y: S.y + l1 };
  const a = clampN((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = Math.atan2(dy, dx) + bend * Math.acos(a);
  return { x: S.x + Math.cos(ang) * l1, y: S.y + Math.sin(ang) * l1 };
}
interface Rig { ny: number; hip: number; legL: number; torsoL: number; hy: number }
function rigOf(L: Look, o: { pose: Pose; t: number; dir: number }, bust: boolean): Rig {
  const legL = 35 * L.H, torsoL = 30 * L.H - L.stoop * 0.6;
  const hip = o.pose === 'rest' && !bust ? -17 * L.H : -legL;
  const ny = hip - torsoL;
  const hy = ny - 3 - L.face.chin * L.hs * 0.98;     // 眼线高度
  return { ny, hip, legL, torsoL, hy };
}

function limb(p: Pen, a: V, b: V, w: number, col: string, U: number, hi = true): void {
  p.seg(a.x, a.y, b.x, b.y, INK, w + 5.2 * U); p.seg(a.x, a.y, b.x, b.y, col, w);
  if (hi) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d * w * 0.22, ny = dx / d * w * 0.22; p.seg(a.x + nx, a.y + ny, b.x + nx, b.y + ny, 'rgba(255,255,255,0.22)', w * 0.3); }
}
const hand = (p: Pen, L: Look, v: V, U: number, r = 4.3) => { p.circle(v.x, v.y, r, p.vgrad(v.y - r, r * 2, L.skin[0], L.skin[1]), INK, 2.1 * U); };

function body(p: Pen, L: Look, o: FigOpts, U: number, bust: boolean): void {
  const { pose, t } = o;
  const walk = pose === 'walk', work = pose === 'work', rest = pose === 'rest';
  const ph = t * (walk ? 8.5 : work ? 5.2 : 1.5) + (o.seed ?? 0);
  const s1 = Math.sin(ph), c1 = Math.cos(ph);
  const R = rigOf(L, o, bust);
  const lw = (n: number) => n * U;
  const bob = walk ? -Math.abs(s1) * 2.2 : rest ? 0 : Math.sin(ph) * 0.5 * (pose === 'idle' ? 1 : 0);
  const limp = L.limp && walk ? (s1 > 0 ? 1 : 0.4) : 1;
  const c = p.c;
  c.save();
  if (o.dir < 0) c.scale(-1, 1);
  const sw = L.sw, hw = L.hw, ny = R.ny + bob, hip = R.hip + bob * 0.6;
  const S0: V = { x: -sw + 1.5, y: ny + 5 }, S1: V = { x: sw - 1.5, y: ny + 5 };
  const lean = rest ? 2.5 : 0;           // 蹲下时头略前探，用 x 偏移表现
  const hpv = { l: { x: -hw * 0.38, y: hip }, r: { x: hw * 0.38, y: hip } };

  // ---------- 背后物件
  if (L.prop === 'basket' && !bust) {
    const by = ny + 6;
    p.path(`M-19 ${by - 2} Q-23 ${by + 14} -16 ${by + 26} H4 Q9 ${by + 14} 6 ${by - 2} Z`, p.vgrad(by, 28, '#e0bc72', '#a07838'), INK, lw(2.4));
    for (let k = 0; k < 4; k++) p.seg(-21 + k * 1.2, by + 4 + k * 6, 7, by + 4 + k * 6, 'rgba(110,70,20,0.5)', lw(1.2));
    p.path(`M-14 ${by - 2} q-3 -9 2 -11 M-6 ${by - 2} q1 -10 6 -8`, undefined, '#6fb04e', lw(2.6));
    p.circle(-10, by - 12, 2.6, '#f2a0a8', INK, lw(1.1));
  }
  if (L.hairStyle === 'pony') { // 马尾（脑后，随身摆）
    const sway = Math.sin(ph * 0.7) * 3 + (walk ? s1 * 3 : 0);
    const hx = 10, hyy = R.hy - 12;
    p.path(`M${hx - 2} ${hyy} Q${hx + 14 + sway} ${hyy + 6} ${hx + 10 + sway * 1.4} ${hyy + 30} Q${hx + 4 + sway} ${hyy + 22} ${hx - 3} ${hyy + 10} Z`, p.vgrad(hyy, 30, tone(L.hair, 0.12), L.hair), INK, lw(2.4));
  }

  // ---------- 腿
  const footY = 0;
  if (!bust) {
    const stride = walk ? 6 : 0;
    const lf: V = { x: -hw * 0.4 - (rest ? 8 : 0) + (walk ? s1 * stride : 0), y: footY - (walk ? Math.max(0, -s1) * 5 * limp : 0) };
    const rf: V = { x: hw * 0.4 + (rest ? 8 : 0) + (walk ? -s1 * stride : 0), y: footY - (walk ? Math.max(0, s1) * 5 : 0) };
    if (L.limp && !walk && !rest) { lf.x -= 1.5; rf.x += 2.5; rf.y -= 0; }
    const lk = ik(hpv.l, lf, 17 * L.H, 18 * L.H, rest ? -1 : -0.5), rk = ik(hpv.r, rf, 17 * L.H, 18 * L.H, rest ? 1 : 0.5);
    const shoe = (f: V) => { p.oval(f.x + (f.x > 0 ? 1.5 : -1.5), f.y - 0.5, 6.4, 3.6, L.bare ? p.vgrad(f.y - 4, 8, L.skin[0], L.skin[1]) : p.vgrad(f.y - 4, 8, tone(L.shoe, 0.2), L.shoe), INK, lw(2)); };
    if (L.garb !== 'long' || rest) {
      const wleg = L.garb === 'long' ? 8.5 : 9.5;
      const legCol = L.garb === 'long' ? L.pants : L.pants;
      limb(p, hpv.l, lk, wleg, legCol, U); limb(p, lk, lf, wleg - 1.2, L.bare && L.garb === 'short' ? L.skin[1] : legCol, U);
      limb(p, hpv.r, rk, wleg, legCol, U); limb(p, rk, rf, wleg - 1.2, L.bare && L.garb === 'short' ? L.skin[1] : legCol, U);
      if (L.bare && L.garb === 'short') { p.seg(lk.x, lk.y + 1, lk.x + (lf.x - lk.x) * 0.3, lk.y + (lf.y - lk.y) * 0.3, L.pants, wleg - 0.6); p.seg(rk.x, rk.y + 1, rk.x + (rf.x - rk.x) * 0.3, rk.y + (rf.y - rk.y) * 0.3, L.pants, wleg - 0.6); }
    }
    shoe(lf); shoe(rf);
    if (L.garb === 'long' && !rest && walk) { /* 脚尖从裙下探出 */ }
  }

  // ---------- 远侧手臂（左，躯干之后）
  const prop = L.prop;
  const hands = handTargets(L, o, R, ph, bust, ny);
  const wide = L.garb !== 'short';
  const armW = wide ? 9.2 : 8.4;
  const eL = ik(S0, hands.l, 15 * L.H, 14.5 * L.H, -1);
  limb(p, S0, eL, armW, L.robe[1], U); limb(p, eL, hands.l, armW - (wide ? -1.2 : 1), L.robe[1], U);
  if (!bust) hand(p, L, hands.l, U);

  // ---------- 颈（先画，躯干领口盖住下端，头盖住上端）
  p.path(`M-5.4 ${ny - 10} L-5.8 ${ny + 4} Q0 ${ny + 8} 5.8 ${ny + 4} L5.4 ${ny - 10} Z`, p.hgrad(-6, 12, tone(L.skin[0], 0.05), L.skin[1]), INK, lw(2));
  // ---------- 躯干与衣
  const waist = hip - 1;
  const hemY = L.garb === 'long' ? -5 : hip + 10;
  const hem = L.garb === 'long' ? hw * (rest ? 1.9 : 1.35) : hw * 0.95;
  const sidesUp = (k: number) => `${k * (sw + 0.8)} ${ny + 3}`;
  const tor = L.garb === 'long'
    ? `M${-sw} ${ny + 3} Q${-sw - 1} ${ny + 14} ${-hw * 0.78} ${waist} Q${-hem * 0.95} ${hemY - 16} ${-hem} ${hemY} Q0 ${hemY + 3.4} ${hem} ${hemY} Q${hem * 0.95} ${hemY - 16} ${hw * 0.78} ${waist} Q${sw + 1} ${ny + 14} ${sw} ${ny + 3} Q0 ${ny - 3} ${-sw} ${ny + 3} Z`
    : `M${-sw} ${ny + 3} Q${-sw - 1.5} ${ny + 14} ${-hw * 0.9} ${waist} Q${-hem - 1} ${hemY - 3} ${-hem} ${hemY} Q0 ${hemY + 2.4} ${hem} ${hemY} Q${hem + 1} ${hemY - 3} ${hw * 0.9} ${waist} Q${sw + 1.5} ${ny + 14} ${sw} ${ny + 3} Q0 ${ny - 3} ${-sw} ${ny + 3} Z`;
  p.path(tor, p.hgrad(-sw, sw * 2, tone(L.robe[0], 0.12), L.robe[0], L.robe[1]), INK, lw(2.8));
  // 右侧阴影与左侧高光
  p.path(`M${sw * 0.45} ${ny + 2} Q${sw * 0.6} ${ny + 16} ${hw * 0.6} ${waist} L${hem * 0.95} ${hemY - 1} Q${hem + 1} ${hemY - 3} ${hw * 0.9} ${waist} Q${sw + 1.5} ${ny + 14} ${sw} ${ny + 3} Z`, 'rgba(30,20,40,0.13)');
  p.seg(-sw + 3.2, ny + 10, -hw * 0.7, waist - 2, 'rgba(255,255,255,0.3)', lw(2));
  if (L.garb === 'long') for (const k of [-0.55, 0.0, 0.55]) p.seg(k * hem, waist + 6, k * hem * 1.05, hemY - 2, 'rgba(60,30,40,0.14)', lw(1.3)); // 衣褶
  // 下摆镶边
  p.path(`M${-hem + 0.6} ${hemY - 2.2} Q0 ${hemY + 1.4} ${hem - 0.6} ${hemY - 2.2}`, undefined, L.trim, lw(2.4));
  // 补丁
  if (L.patch) { p.rect(sw * 0.2, waist - 12, 8.5, 8.5, 1, tone(L.robe[0], 0.3), INK, lw(1.3)); p.seg(sw * 0.2 + 1.5, waist - 10, sw * 0.2 + 7, waist - 10, 'rgba(60,40,20,0.6)', lw(0.9)); p.rect(-hw * 0.8, hemY - 10, 7, 6, 1, '#b98a5a', INK, lw(1.1)); }
  // 交领与腰带
  p.poly([-7.4, ny + 0.2, 1.5, ny + 15, 8.4, ny - 0.2], L.skin[1]);
  const cl = (k: number) => `M${k * 7} ${ny - 0.4} L${k * -1.5} ${ny + 15}`;
  p.path(`M${-8} ${ny + 0.4} L${1.5} ${ny + 16} L${9} ${ny - 0.4}`, undefined, L.trim, lw(4.4));
  p.path(`M${-8} ${ny + 0.4} L${1.5} ${ny + 16} L${9} ${ny - 0.4}`, undefined, INK, lw(1.1));
  void cl; void sidesUp;
  p.path(`M${-hw * 0.9} ${waist - 3.5} Q0 ${waist + 0.5} ${hw * 0.9} ${waist - 3.5} L${hw * 0.9} ${waist + 2} Q0 ${waist + 5.4} ${-hw * 0.9} ${waist + 2} Z`, L.sash, INK, lw(2));
  if (L.garb !== 'long') p.path(`M-2 ${waist + 2.4} Q-4 ${waist + 10} -7 ${waist + 12} M2 ${waist + 2.4} Q3 ${waist + 9} 6 ${waist + 11}`, undefined, L.sash, lw(2.4));
  if (L.hairStyle === 'cap') p.path(`M${-hw * 0.7} ${waist + 2} L${-hw * 0.7} ${waist + 4}`, undefined, INK, 0);

  // ---------- 头
  const hx = (L.stoop > 0 ? 1.2 : 0) + lean * 0.2;
  p.at(hx, R.hy + (L.stoop > 0 ? 1 : 0), L.hs, () => head(p, L, o, lw, U / L.hs, bust, ph));

  // ---------- 近侧手臂与手持物
  const eR = ik(S1, hands.r, 15 * L.H, 14.5 * L.H, 1);
  if (hands.front) drawProp(p, L, hands, o, U, ph, bust);
  limb(p, S1, eR, armW, L.robe[0], U); limb(p, eR, hands.r, armW - (wide ? -1.2 : 1), L.robe[0], U);
  // 袖口镶边
  const cuff = (e: V, h: V) => { const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy) || 1; const cx = h.x - dx / d * 3.6, cy = h.y - dy / d * 3.6; p.seg(cx - dy / d * 4.8, cy + dx / d * 4.8, cx + dy / d * 4.8, cy - dx / d * 4.8, INK, lw(2) + 2.6); p.seg(cx - dy / d * 4.6, cy + dx / d * 4.6, cx + dy / d * 4.6, cy - dx / d * 4.6, L.trim, lw(2)); };
  if (!(L.garb === 'short' && L.bare)) { cuff(eR, hands.r); if (bust) cuff(eL, hands.l); }
  else if (L.garb === 'short') { /* 短褐：袖口卷到肘下 */ }
  hand(p, L, hands.r, U);
  if (bust) hand(p, L, hands.l, U);
  if (!hands.front) drawProp(p, L, hands, o, U, ph, bust);
  void prop; void s1; void c1; void work;
  c.restore();
}

interface Hands { l: V; r: V; front: boolean; grip: V; ang: number; second?: V }
/** 每个人、每种姿势的手位。胸像里双手收到胸前，不再垂在两边。 */
function handTargets(L: Look, o: FigOpts, R: Rig, ph: number, bust: boolean, ny: number): Hands {
  const { pose } = o, walk = pose === 'walk', work = pose === 'work', rest = pose === 'rest';
  const s1 = Math.sin(ph), c1 = Math.cos(ph);
  const sw = L.sw, hip = R.hip;
  const sh = ny + 5;
  const hang = sh + 29.5 * L.H * 0.92;                 // 自然下垂：肩到腕几乎伸直，肘微弯
  let l: V = { x: -sw - 2.5 - (walk ? s1 * 2 : 0), y: hang + (walk ? s1 * 5 : 0) }, r: V = { x: sw + 2.5 + (walk ? s1 * 2 : 0), y: hang - (walk ? s1 * 5 : 0) };
  let front = false, grip = { x: sw + 8, y: ny + 20 }, ang = 0.1;
  const k = (a: number) => a * L.H;
  const prop = L.prop === 'scroll' ? 'book' : L.prop;
  if (L.prop === 'scroll' && !work) {
    // 管事：左手自然下垂，右手在腰侧托着账册（肩、肘、腕顺着身侧走）
    const ledger: V = bust ? { x: sw - 6, y: ny + 27 } : { x: sw - 1, y: hip - 3 };
    return { l: { x: -sw - 2, y: hang + (walk ? s1 * 4 : 0) }, r: ledger, front: true, grip: { x: ledger.x + 1, y: ledger.y - 1 }, ang: 0 };
  }
  if (bust) {
    // 胸像：双手在胸前拿着各自的东西
    switch (prop) {
      case 'hoe': l = { x: -5, y: ny + 22 }; r = { x: 6, y: ny + 23 }; grip = { x: sw - 1, y: ny + 20 }; ang = 0.32; front = false; return { l, r, front, grip, ang }; // 袖手，锄头靠在肩后
      case 'hammer': l = { x: 9, y: ny + 21 }; r = { x: -8, y: ny + 24 }; return { l: { x: 10, y: ny + 22 }, r: { x: -9, y: ny + 25 }, front: true, grip: { x: 0, y: 0 }, ang: 0 }; // 抱臂
      case 'basket': return { l: { x: -sw + 3, y: ny + 24 }, r: { x: 7, y: ny + 22 }, front: true, grip: { x: 8, y: ny + 22 }, ang: 0 };
      case 'pole': return { l: { x: -5, y: ny + 26 }, r: { x: sw + 1, y: ny + 15 }, front: false, grip: { x: sw + 1, y: ny + 15 }, ang: 0.02 };
      case 'jar': return { l: { x: -8, y: ny + 25 }, r: { x: sw - 2, y: ny + 24 }, front: true, grip: { x: sw - 2, y: ny + 24 }, ang: 0 };
      case 'abacus': return { l: { x: -10, y: ny + 26 }, r: { x: 9, y: ny + 27 }, front: true, grip: { x: 0, y: ny + 26 }, ang: 0 };
      case 'book': return { l: { x: -9, y: ny + 27 }, r: { x: 9, y: ny + 27 }, front: true, grip: { x: 0, y: ny + 22 }, ang: 0 };
    }
  }
  switch (prop) {
    case 'hoe': {
      const sw2 = work ? Math.sin(ph) : 0;
      if (walk) { grip = { x: sw + 1, y: sh + 4 }; ang = 1.15; r = { x: grip.x, y: grip.y }; l = { x: -sw - 3 + s1, y: ny + 31 * L.H }; }
      else if (work) { ang = -0.5 + (sw2 * 0.5 + 0.5) * 1.55; grip = { x: sw + 6, y: ny + 16 + Math.max(0, sw2) * 6 }; r = grip; l = { x: grip.x - Math.sin(ang) * 0, y: grip.y + 12 * Math.cos(ang) + 2 }; }
      else if (rest) { grip = { x: sw + 10, y: -4 }; ang = 0.1; r = { x: 7, y: hip - 6 }; l = { x: -7, y: hip - 6 }; }
      else { grip = { x: sw + 5, y: ny + 22 }; ang = 0.12; r = { x: grip.x, y: grip.y }; l = { x: grip.x - 1, y: grip.y + 13 }; }
      return { l, r, front: false, grip, ang };
    }
    case 'hammer': {
      const a = work ? (Math.sin(ph) * 0.5 + 0.5) : 0;
      if (work) { ang = -1.3 + a * 1.3; grip = { x: sw + 4, y: ny + 10 + a * 9 }; r = grip; l = { x: grip.x - 4, y: grip.y + 10 }; return { l, r, front: true, grip, ang }; }
      if (walk) { grip = { x: sw + 4, y: sh + 6 }; ang = 1.0; r = grip; l = { x: -sw - 3 + s1, y: ny + 31 * L.H }; return { l, r, front: false, grip, ang }; }
      if (rest) { return { l: { x: -8, y: hip - 8 }, r: { x: 9, y: hip - 8 }, front: false, grip: { x: sw + 12, y: -2 }, ang: 0.3 }; }
      // 立：抱臂，锤放脚边
      return { l: { x: 9, y: ny + 23 }, r: { x: -9, y: ny + 26 }, front: true, grip: { x: sw + 12, y: ny + 40 }, ang: 0.0 };
    }
    case 'basket': {
      if (work) { const dn = Math.sin(ph) * 0.5 + 0.5; r = { x: 10 + dn * 6, y: hip + 2 + dn * 4 - (1 - dn) * 14 }; l = { x: -9, y: ny + 28 }; return { l, r, front: true, grip: r, ang: 0 }; }
      if (rest) { return { l: { x: -9, y: hip - 6 }, r: { x: 11, y: hip - 10 }, front: true, grip: { x: 12, y: hip - 12 }, ang: 0 }; }
      return { l, r, front: false, grip: { x: 0, y: 0 }, ang: 0 };
    }
    case 'pole': {
      if (work) { ang = Math.sin(ph) * 0.28 - 0.1; grip = { x: sw + 3 + Math.sin(ph) * 3, y: ny + 12 }; r = grip; l = { x: grip.x - 3 + Math.sin(ph) * 3, y: ny + 33 }; return { l, r, front: true, grip, ang }; }
      if (rest) { return { l: { x: -9, y: hip - 9 }, r: { x: sw + 4, y: ny + 26 }, front: false, grip: { x: sw + 4, y: ny + 26 }, ang: 0.04 }; }
      grip = { x: sw + 3, y: ny + 16 }; ang = walk ? 0.12 + s1 * 0.06 : 0.02; r = grip; l = { x: -sw - 3 + (walk ? s1 * 3 : 0), y: ny + 31 * L.H };
      return { l, r, front: false, grip, ang };
    }
    case 'jar': {
      if (work) { const k2 = Math.sin(ph); l = { x: -sw + 2, y: hip - 2 }; r = { x: 6 + k2 * 5, y: ny + 22 + Math.abs(k2) * 2 }; return { l, r, front: true, grip: { x: sw - 1, y: hip - 6 }, ang: 0.0, second: { x: sw + 6, y: hip } }; }
      if (rest) return { l: { x: -8, y: hip - 6 }, r: { x: 9, y: hip - 6 }, front: true, grip: { x: sw + 4, y: hip - 2 }, ang: 0, second: { x: sw + 4, y: hip - 2 } };
      l = { x: -sw - 2, y: ny + 29 * L.H + (walk ? s1 * 5 : 0) }; r = { x: sw + 1, y: hip + 4 - (walk ? Math.abs(s1) : 0) };
      return { l, r, front: true, grip: { x: sw + 5, y: hip + 2 }, ang: 0, second: { x: sw + 5, y: hip + 2 } };
    }
    case 'abacus': {
      const fl = work ? Math.sin(ph * 2.2) * 4 : 0;
      if (rest) return { l: { x: -7, y: hip - 10 }, r: { x: 8 + fl, y: hip - 9 }, front: true, grip: { x: 0, y: hip - 10 }, ang: 0 };
      l = { x: -9, y: ny + 27 }; r = { x: 4 + fl, y: ny + 26 };
      if (walk || (!work)) { l = { x: -8, y: ny + 27 + (walk ? s1 * 1.5 : 0) }; r = { x: 8, y: ny + 28 }; }
      return { l, r, front: true, grip: { x: 0, y: ny + 27 }, ang: 0 };
    }
    case 'book': {
      const fl = work ? Math.sin(ph * 0.9) * 1.5 : 0;
      if (rest) return { l: { x: -7, y: hip - 12 }, r: { x: 8, y: hip - 12 }, front: true, grip: { x: 0, y: hip - 13 }, ang: 0 };
      if (walk) return { l: { x: -sw - 3 + s1 * 2, y: ny + 31 * L.H }, r: { x: 7, y: ny + 27 }, front: true, grip: { x: 3, y: ny + 27 }, ang: 0 };
      return { l: { x: -8, y: ny + 27 + fl }, r: { x: 9, y: ny + 27 }, front: true, grip: { x: 0, y: ny + 25 }, ang: 0 };
    }
  }
  void c1; void k;
  return { l, r, front, grip, ang };
}

function drawProp(p: Pen, L: Look, h: Hands, o: FigOpts, U: number, ph: number, bust: boolean): void {
  if (o.prop === false) return;
  const lw = (n: number) => n * U;
  const { grip, ang } = h;
  const stick = (len0: number, len1: number, col: string, w: number) => { p.seg(0, len0, 0, len1, INK, w + 4.6 * U); p.seg(0, len0, 0, len1, col, w); p.seg(-w * 0.2, len0, -w * 0.2, len1, 'rgba(255,255,255,0.3)', w * 0.3); };
  switch (L.prop) {
    case 'hoe':
      p.at(grip.x, grip.y, 1, () => { p.c.rotate(ang); stick(24, bust ? -50 : -26, '#b88650', 3.2);
        // 锄头刃：在手柄下端
        p.path('M-2 24 L-17 22 L-15 30 L2 31 Z', p.vgrad(22, 9, '#d6dadc', '#7f878e'), INK, lw(2)); p.seg(-16, 23, -4, 24, 'rgba(255,255,255,0.7)', lw(1.2)); });
      break;
    case 'hammer':
      p.at(grip.x, grip.y, 1, () => { p.c.rotate(ang); stick(12, -22, '#b0763f', 3.4); p.rect(-10, -34, 20, 12, 2.4, p.vgrad(-34, 12, '#b8bec6', '#69727c'), INK, lw(2.4)); p.seg(-8, -32, 8, -32, 'rgba(255,255,255,0.6)', lw(1.4)); });
      break;
    case 'pole':
      p.at(grip.x, grip.y, 1, () => { p.c.rotate(ang); stick(bust ? 30 : 46, bust ? -58 : -64, '#d3bd82', 3); for (const yy of [14, -20, -46]) p.seg(-1.6, yy, 1.6, yy, '#8a6a3a', lw(2)); });
      break;
    case 'basket': {
      const g = h.r;
      if (!bust && o.pose !== 'work') { p.at(g.x, g.y + 1, 1, () => { p.path('M-2 2 q-4 -8 -1 -13 M0 2 q1 -9 5 -11 M1 2 q5 -5 8 -8', undefined, '#4f9f45', lw(2.6)); p.path('M-2 2 q-4 -8 -1 -13 M0 2 q1 -9 5 -11 M1 2 q5 -5 8 -8', undefined, '#8fd05a', lw(1.2)); p.circle(-3, -12, 2.2, '#f2a0a8', INK, lw(1)); }); break; }
      if (o.pose === 'work') p.at(g.x + 2, g.y + 2, 1, () => { p.c.rotate(0); p.path('M-3 -4 q4 -8 8 -2 q1 4 -2 6 Z', undefined, '#6fb04e', lw(3)); });
      if (bust) { p.at(g.x - 5, g.y + 2, 1, () => { p.path('M-9 0 Q-11 10 -5 12 H6 Q12 10 10 0 Z', p.vgrad(0, 12, '#e6c47c', '#a88040'), INK, lw(2.2)); p.path('M-5 0 q-2 -9 3 -10 M2 0 q1 -9 6 -7', undefined, '#6fb04e', lw(2.6)); p.circle(-1, -3, 2.4, '#f2a0a8', INK, lw(1)); }); }
      break;
    }
    case 'jar': {
      const g = h.second ?? h.grip;
      p.at(g.x + (bust ? 0 : 3), g.y - 7 + (bust ? 6 : 0), bust ? 1.18 : 1, () => {
        p.path('M-9 -8 Q-14 6 -8 17 H8 Q14 6 9 -8 Q4 -12 -4 -12 Z', p.vgrad(-12, 29, '#c0804a', '#7e4624'), INK, lw(2.4));
        p.rect(-6.5, -17, 13, 7, 2, RED.mid, INK, lw(2)); p.seg(-9, 2, 9, 2, '#ecd29a', lw(1.8)); p.seg(-7, -3, -7, 8, 'rgba(255,255,255,0.28)', lw(2)); });
      break;
    }
    case 'abacus': {
      const g = h.grip;
      p.at(g.x, g.y - (bust ? 1 : 3), bust ? 1.35 : 1.05, () => { p.rect(-14, -7, 28, 15, 2, p.vgrad(-7, 15, '#c48a50', WOOD.lo), INK, lw(2.2)); p.rect(-12.2, -5.2, 24.4, 11.4, 1, '#e6c188'); p.seg(-12, 0.4, 12, 0.4, INK, lw(1.2));
        for (const x of [-9, -4.5, 0, 4.5, 9]) { p.seg(x, -5, x, 6, 'rgba(70,40,20,0.75)', lw(0.9)); p.circle(x, -2.6, 1.9, GOLD.mid, INK, lw(1)); p.circle(x + (x > 0 ? -0.4 : 0.4), 3, 1.9, GOLD.hi, INK, lw(1)); } });
      break;
    }
    case 'scroll': { // 账册：窄长的线装册，拿在手里，另挂一把旧钥匙
      const g = h.r;
      p.at(g.x + 1, g.y - 4, bust ? 1.25 : 1, () => { p.rect(-5.4, -8, 10.8, 15, 1.6, p.vgrad(-8, 15, '#6a8fa8', '#41647c'), INK, lw(1.8)); p.rect(-4, -6.4, 7.4, 12, 1, '#f3e8c8'); p.seg(-4, -2, 3.4, -2, '#8a7a5a', lw(0.9)); p.seg(-4, 1.4, 3.4, 1.4, '#8a7a5a', lw(0.9)); p.seg(-5.4, -4, -5.4, 4, '#e8d9b0', lw(1.6)); });
      break;
    }
    case 'book': {
      const g = h.grip;
      p.at(g.x, g.y - 1, bust ? 1.3 : 1, () => { p.path('M-13 -9 L-1 -7 L-1 11 L-13 9 Z', '#f6ecd0', INK, lw(2)); p.path('M13 -9 L1 -7 L1 11 L13 9 Z', '#efe0bc', INK, lw(2)); p.seg(0, -7, 0, 11, INK, lw(1.8));
        for (let k = 0; k < 3; k++) { p.seg(-11, -4 + k * 4, -3, -3 + k * 4, '#8a7a5a', lw(0.9)); p.seg(3, -3 + k * 4, 11, -4 + k * 4, '#8a7a5a', lw(0.9)); } p.rect(-14, 8, 28, 3, 1, '#4f618a', INK, lw(1.6)); });
      break;
    }
  }
}

// ============================================================ 头
function facePath(f: Face): string {
  const { w, top, jaw, chin, flat } = f;
  const cj = jaw * (0.3 + 0.5 * flat), jc = chin * (0.7 + 0.04 * flat);
  const half = (s: number) => `C${s * w * 0.62} ${-top} ${s * w} ${-top * 0.55} ${s * w} 0 C${s * w} ${chin * 0.34} ${s * (jaw + (w - jaw) * 0.32)} ${chin * 0.5} ${s * jaw} ${jc} C${s * jaw * (0.82 + 0.12 * flat)} ${chin * 0.94} ${s * cj} ${chin} 0 ${chin}`;
  // 右半边从头顶到下巴，左半边反向回去
  const right = half(1);
  const left = `C${-cj} ${chin} ${-jaw * (0.82 + 0.12 * flat)} ${chin * 0.94} ${-jaw} ${jc} C${-(jaw + (w - jaw) * 0.32)} ${chin * 0.5} ${-w} ${chin * 0.34} ${-w} 0 C${-w} ${-top * 0.55} ${-w * 0.62} ${-top} 0 ${-top}`;
  return `M0 ${-top} ${right} ${left} Z`;
}

function head(p: Pen, L: Look, o: FigOpts, lw: (n: number) => number, Uh: number, bust: boolean, ph: number): void {
  const expr = o.expr ?? 'calm';
  const f = L.face, lwh = (n: number) => n * Uh * 0.82;
  const EG = L.eyeGap * 1.05, EW = L.eyeW * 1.2;      // 五官放大一档，小尺寸也读得出
  const sk0 = tone(L.skin[0], 0.1), sk1 = tone(L.skin[1], 0.07);
  const blink = o.blink ?? ((o.t * 0.8 + (o.seed ?? 0) * 0.37) % 4.2) > 4.08;
  void lw;
  // ---- 后发 / 后饰
  hairBack(p, L, lwh, ph);
  // ---- 耳
  for (const s of [-1, 1]) p.oval(s * (f.w - 0.4), 2.2, 3, 4.8, sk1, INK, lwh(1.8));
  // ---- 脸
  const fp = facePath(f);
  p.path(fp, p.vgrad(-f.top, f.top + f.chin, tone(L.skin[0], 0.15), sk0, sk1), INK, lwh(2.6));
  // 脸侧阴影（右）与额头高光（左上）
  const c = p.c;
  c.save(); tracePath(c, fp); c.clip();
  p.oval(f.w * 0.95, 4, f.w * 0.45, f.chin * 0.95, 'rgba(120,60,40,0.16)');
  p.oval(-f.w * 0.3, -f.top * 0.55, f.w * 0.42, f.top * 0.26, 'rgba(255,255,255,0.22)', undefined, 0, -0.2);
  if (L.age < 45) { p.oval(-f.w * 0.55, f.chin * 0.38, 3.4, 2.2, 'rgba(236,120,110,0.26)'); p.oval(f.w * 0.55, f.chin * 0.38, 3.4, 2.2, 'rgba(236,120,110,0.26)'); }
  c.restore();
  // ---- 皱纹 / 眼袋 / 雀斑 / 疤
  const wr = L.wrinkles ?? 0;
  const wc = 'rgba(110,70,50,0.32)';
  if (wr >= 1) { p.path(`M${-f.w * 0.55} ${f.chin * 0.28} Q${-f.w * 0.42} ${f.chin * 0.5} ${-f.w * 0.3} ${f.chin * 0.54}`, undefined, wc, lwh(1.2)); p.path(`M${f.w * 0.55} ${f.chin * 0.28} Q${f.w * 0.42} ${f.chin * 0.5} ${f.w * 0.3} ${f.chin * 0.54}`, undefined, wc, lwh(1.2)); }
  if (wr >= 2) { for (let k = 0; k < 3; k++) p.path(`M${-f.w * 0.5} ${-f.top * (0.5 - k * 0.14)} Q0 ${-f.top * (0.58 - k * 0.14)} ${f.w * 0.5} ${-f.top * (0.5 - k * 0.14)}`, undefined, 'rgba(110,70,50,0.2)', lwh(1)); }
  if (wr >= 3) p.path(`M${-f.w * 0.5} ${f.chin * 0.2} Q${-f.w * 0.62} ${f.chin * 0.4} ${-f.w * 0.46} ${f.chin * 0.62}`, undefined, 'rgba(110,70,50,0.2)', lwh(1));
  if (L.bags) for (const s of [-1, 1]) p.path(`M${s * (EG - EW)} ${EW * 0.9 + 1.4} Q${s * EG} ${EW * 0.9 + 3.6} ${s * (EG + EW)} ${EW * 0.9 + 1.4}`, undefined, 'rgba(120,90,120,0.26)', lwh(1.2));
  if (L.freckles) for (const [dx, dy] of [[-10, 5], [-7.4, 6.8], [-11.4, 7.4], [10, 5], [7.4, 6.8], [11.4, 7.4]]) p.circle(dx, dy, 0.85, '#a8683e');
  // ---- 眼
  const ey = 0;
  const eyeP = (s: number) => {
    const x = s * EG, w = EW;
    const tilt = L.eye === 'sharp' ? -1.4 : L.eye === 'tired' ? 0.9 : 0;
    const hgt = (L.eye === 'narrow' ? 1.4 : L.eye === 'tired' ? 1.8 : L.eye === 'round' ? 2.8 : L.eye === 'sharp' ? 2.0 : 2.3) * (expr === 'bright' || expr === 'sly' ? 1.12 : expr === 'kind' || expr === 'smile' ? 0.86 : 1);
    const ox = x + s * w, oy = ey + tilt * 0.9, ix = x - s * w, iy = ey - tilt * 0.2;
    if (blink || expr === 'joy') { // 闭眼 / 笑眼：一道弧
      const up = expr === 'joy' ? -1.8 : 0.9;
      p.path(`M${ix} ${iy + 0.6} Q${x} ${ey + up * 1.4} ${ox} ${oy + 0.6}`, undefined, INK, lwh(2));
      return;
    }
    // 眼白 + 眼珠
    p.path(`M${ix} ${iy} Q${x} ${ey - hgt * 2.1} ${ox} ${oy} Q${x} ${ey + hgt * 1.2} ${ix} ${iy} Z`, '#f8f0e4');
    const irR = Math.min(hgt * 1.15, w * 0.62);
    c.save(); c.beginPath(); c.moveTo(ix, iy); c.quadraticCurveTo(x, ey - hgt * 2.1, ox, oy); c.quadraticCurveTo(x, ey + hgt * 1.2, ix, iy); c.clip();
    p.circle(x + (expr === 'sad' ? 0 : -s * 0.2), ey - 0.2 + (expr === 'sad' ? 0.6 : 0), irR, '#2a1e1a'); p.circle(x - 0.5 - s * 0.1, ey - irR * 0.5, irR * 0.32, '#fff');
    if (L.eye === 'tired' || L.eye === 'narrow') p.rect(x - w - 1, ey - hgt * 2.3, w * 2 + 2, hgt * 1.15, 0, sk0); // 半垂的上眼睑
    c.restore();
    // 上睑线（粗）+ 外眼角小挑
    p.path(`M${ix} ${iy} Q${x} ${ey - hgt * 2.1 + (L.eye === 'tired' || L.eye === 'narrow' ? hgt * 1.1 : 0)} ${ox} ${oy}`, undefined, INK, lwh(1.6));
    if (L.age < 45 && L.hairStyle !== 'buns') p.seg(ox, oy, ox + s * 1.8, oy - 1.2, INK, lwh(1.4));
    p.path(`M${ix} ${iy} Q${x} ${ey + hgt * 1.1} ${ox} ${oy}`, undefined, 'rgba(60,30,20,0.4)', lwh(0.9));
  };
  eyeP(-1); eyeP(1);
  // ---- 眉：抬高、变细，不压眼
  const lift = expr === 'sad' ? 1.4 : expr === 'stern' ? -0.6 : expr === 'bright' ? 1.2 : expr === 'sly' ? 0.4 : expr === 'kind' ? 0.8 : 0.4;
  const tl = L.browTilt * 0.7 + (expr === 'sad' ? 0.28 : expr === 'stern' ? -0.14 : expr === 'kind' ? 0.22 : expr === 'bright' ? 0.05 : 0);
  const bcol = L.browCol ?? tone(L.hair, 0.12);
  for (const s of [-1, 1]) {
    const x0 = s * (EG - EW - 0.8), x1 = s * (EG + EW + 1.6);
    const yb = -EW * 1.12 - 2.3 - lift * 0.7 - (expr === 'sly' && s === 1 ? 1.6 : 0);
    const y0 = yb + tl * 3, y1 = yb - tl * 3 + (L.age > 50 ? 1 : 0);
    p.path(`M${x0} ${y0} Q${(x0 + x1) / 2} ${Math.min(y0, y1) - 1.8} ${x1} ${y1}`, undefined, bcol, lwh(Math.min(L.brow, 3.2) * 0.72));
  }
  // ---- 鼻、嘴
  const ny2 = f.chin * 0.34;
  p.path(`M${-0.4} ${ny2 - f.chin * 0.2} Q${L.nose + 0.6} ${ny2 - 1} ${L.nose * 0.5} ${ny2 + 0.8}`, undefined, 'rgba(110,60,40,0.65)', lwh(1.4));
  p.path(`M${-L.nose * 1.4} ${ny2 + 1.2} Q${-L.nose * 0.6} ${ny2 + 2.4} ${L.nose * 0.4} ${ny2 + 1.8}`, undefined, 'rgba(110,60,40,0.4)', lwh(1));
  const my = f.chin * 0.66, mw = L.mouthW;
  if (expr === 'smile' || expr === 'joy') p.path(`M${-mw - 0.6} ${my - 0.6} Q0 ${my + 4.4} ${mw + 0.6} ${my - 0.6}`, undefined, '#7e3228', lwh(1.8));
  else if (expr === 'kind') p.path(`M${-mw - 0.2} ${my - 0.2} Q0 ${my + 3.2} ${mw + 0.2} ${my - 0.2}`, undefined, '#8a3a30', lwh(1.7));
  else if (expr === 'bright') { p.path(`M${-mw - 1} ${my - 0.8} Q0 ${my + 5.6} ${mw + 1} ${my - 0.8} Q0 ${my + 0.6} ${-mw - 1} ${my - 0.8} Z`, '#fff6ea', '#7e3228', lwh(1.5)); }
  else if (expr === 'sly') p.path(`M${-mw} ${my + 1.2} Q${mw * 0.2} ${my + 2} ${mw + 0.8} ${my - 1.4}`, undefined, '#7e3228', lwh(1.8));
  else if (expr === 'stern') p.path(`M${-mw} ${my + 0.6} L${mw} ${my + 0.1}`, undefined, '#6e2e26', lwh(2.2));
  else if (expr === 'sad') p.path(`M${-mw} ${my + 1.4} Q0 ${my - 1.6} ${mw} ${my + 1.4}`, undefined, '#7a3a30', lwh(1.9));
  else p.path(`M${-mw} ${my + 0.2} Q0 ${my + 1.6} ${mw} ${my + 0.2}`, undefined, '#82382e', lwh(1.7));
  if (L.age > 45 && L.age < 70) p.seg(-mw - 1.6, my - 1.2, -mw - 2.4, my + 2.4, wc, lwh(1));
  if (L.scar) { p.seg(f.w * 0.42, -f.top * 0.5, f.w * 0.78, f.chin * 0.55, 'rgba(150,50,46,0.95)', lwh(2)); p.seg(f.w * 0.5, -f.top * 0.15, f.w * 0.68, f.chin * 0.02, 'rgba(250,220,210,0.9)', lwh(1)); p.seg(f.w * 0.56, f.chin * 0.22, f.w * 0.72, f.chin * 0.3, 'rgba(250,220,210,0.9)', lwh(1)); }
  // ---- 须
  if (L.beard) {
    const bc = L.beard === 'stubble' ? 'rgba(55,45,40,0.5)' : L.beard === 'long' ? '#f4f2ec' : '#b9b9b4';
    if (L.beard === 'stubble') p.path(`M${-f.jaw - 1.6} ${f.chin * 0.3} Q${-f.jaw} ${f.chin * 0.8} 0 ${f.chin + 0.6} Q${f.jaw} ${f.chin * 0.8} ${f.jaw + 1.6} ${f.chin * 0.3} Q${f.jaw * 0.7} ${my + 3} 0 ${my + 3.6} Q${-f.jaw * 0.7} ${my + 3} ${-f.jaw - 1.6} ${f.chin * 0.3} Z`, bc);
    else if (L.beard === 'long') { // 田伯：髭 + 垂到胸前的长须
      p.path(`M${-f.w * 0.72} ${f.chin * 0.34} Q${-f.w * 0.8} ${f.chin * 1.2} ${-3} ${f.chin * 1.62} Q0 ${f.chin * 1.78} 3 ${f.chin * 1.62} Q${f.w * 0.8} ${f.chin * 1.2} ${f.w * 0.72} ${f.chin * 0.34} Q${f.w * 0.4} ${my + 1} 0 ${my - 1.2} Q${-f.w * 0.4} ${my + 1} ${-f.w * 0.72} ${f.chin * 0.34} Z`, p.vgrad(my, f.chin * 0.9, '#fbfaf6', '#d9d6cc'), INK, lwh(2.2));
      p.path(`M${-mw - 2.5} ${my - 1} Q${-mw * 0.4} ${my - 4} 0 ${my - 2.4} Q${mw * 0.4} ${my - 4} ${mw + 2.5} ${my - 1}`, '#fbfaf6', INK, lwh(1.6));
      for (const k of [-0.3, 0.1, 0.4]) p.seg(k * f.w, my + 4, k * f.w * 1.1, f.chin * 1.5, 'rgba(120,110,100,0.35)', lwh(0.9));
    } else { // goatee：下巴一撮疏须
      p.path(`M${-3.4} ${f.chin * 0.8} Q${-4} ${f.chin * 1.5} 0 ${f.chin * 1.7} Q4 ${f.chin * 1.5} 3.4 ${f.chin * 0.8} Q0 ${f.chin * 0.95} ${-3.4} ${f.chin * 0.8} Z`, bc, INK, lwh(1.8));
      p.path(`M${-mw - 2} ${my - 1.4} Q${-mw * 0.4} ${my - 3.4} 0 ${my - 2} Q${mw * 0.4} ${my - 3.4} ${mw + 2} ${my - 1.4}`, undefined, bc, lwh(2));
    }
  }
  hairFront(p, L, lwh, ph, expr);
  void bust;
}

function hairBack(p: Pen, L: Look, lwh: (n: number) => number, ph: number): void {
  const f = L.face, hc = L.hair, c2 = tone(hc, L.age > 50 ? -0.12 : -0.2);
  if (L.hairStyle === 'buns') for (const s of [-1, 1]) { p.circle(s * (f.w + 3.6), -f.top * 0.78, 8, p.radial(s * (f.w + 1.6), -f.top * 0.9, 10, tone(hc, 0.22), hc, c2), INK, lwh(2.6)); p.path(`M${s * (f.w + 2)} ${-f.top * 0.78 - 5} q${s * 4} 3 0 8`, undefined, 'rgba(255,255,255,0.25)', lwh(1.2)); p.circle(s * (f.w + 1), -f.top * 0.5, 2.6, RED.mid, INK, lwh(1.2)); }
  if (L.hairStyle === 'elder') for (const s of [-1, 1]) p.path(`M${s * (f.w - 0.5)} ${-f.top * 0.2} Q${s * (f.w + 4)} ${f.chin * 0.3} ${s * (f.w - 1.4)} ${f.chin * 0.62} Q${s * (f.w - 3)} ${f.chin * 0.3} ${s * (f.w - 3)} ${-f.top * 0.1} Z`, hc, INK, lwh(2));
  if (L.hairStyle === 'cap') for (const s of [-1, 1]) p.path(`M${s * (f.w - 1)} ${-f.top * 0.3} Q${s * (f.w + 3.4)} ${f.chin * 0.5} ${s * (f.w - 0.4)} ${f.chin * 0.95} Q${s * (f.w - 3)} ${f.chin * 0.5} ${s * (f.w - 3.4)} ${-f.top * 0.1} Z`, hc, INK, lwh(2));
  if (L.hairStyle === 'bun') { // 脑后挽髻：从头顶露出圆髻 + 木簪 + 一朵素花
    p.circle(0, -f.top - 4, 9.4, p.radial(-3, -f.top - 7, 12, tone(hc, 0.26), hc, c2), INK, lwh(2.6)); p.path(`M-6 ${-f.top - 6} Q0 ${-f.top - 11} 6 ${-f.top - 6}`, undefined, 'rgba(255,255,255,0.25)', lwh(1.4));
    p.seg(-9, -f.top - 5, 11, -f.top - 2, '#d7a560', lwh(2.4)); p.circle(11.4, -f.top - 1.8, 1.9, '#efe2c8', INK, lwh(1)); p.circle(-8, -f.top - 1, 2.6, '#fbf6ea', INK, lwh(1)); p.circle(-8, -f.top - 1, 0.9, '#e8c24a');
  }
  void ph;
}
function hairFront(p: Pen, L: Look, lwh: (n: number) => number, ph: number, expr: Expr): void {
  const f = L.face, hc = L.hair, hi = tone(hc, L.age > 50 ? -0.05 : 0.3), c2 = tone(hc, -0.18);
  const T = f.top, W = f.w;
  const cap = (hl: number, vol = 1.6, extra = '') => {
    // 头发盖住头顶：发际线在 hl（相对 T 的比例，越大越低）
    const hlY = -T * (1 - hl);
    p.path(`M${-W - 0.6} ${-1} C${-W - vol} ${-T * 0.95} ${-W * 0.5} ${-T - vol * 1.6} 0 ${-T - vol * 1.8} C${W * 0.5} ${-T - vol * 1.6} ${W + vol} ${-T * 0.95} ${W + 0.6} ${-1} C${W + 0.2} ${hlY * 0.8 - 2} ${W * 0.8} ${hlY - 1} ${W * 0.55} ${hlY} ${extra} C${W * 0.3} ${hlY + 1.6} ${-W * 0.3} ${hlY + 1.6} ${-W * 0.55} ${hlY} C${-W * 0.8} ${hlY - 1} ${-W - 0.2} ${hlY * 0.8 - 2} ${-W - 0.6} ${-1} Z`, p.vgrad(-T - 6, T + 6, hi, hc, c2), INK, lwh(2.6));
    p.path(`M${-W * 0.62} ${-T * 0.78} Q${-W * 0.2} ${-T - 0.4} ${W * 0.3} ${-T * 0.92}`, undefined, 'rgba(255,255,255,0.34)', lwh(1.8));
  };
  switch (L.hairStyle) {
    case 'elder': { // 老农：头顶稀疏、两鬓白发，包着旧头巾
      cap(0.3);
      p.path(`M${-W - 1.2} ${-T * 0.32} Q0 ${-T * 1.12} ${W + 1.2} ${-T * 0.32} L${W + 0.4} ${-T * 0.62} Q0 ${-T * 1.34} ${-W - 0.4} ${-T * 0.62} Z`, p.vgrad(-T * 1.3, T, '#f4ecd6', '#c9ba8e'), INK, lwh(2.4));
      p.path(`M${-W * 0.6} ${-T * 0.5} Q0 ${-T * 0.74} ${W * 0.6} ${-T * 0.5}`, undefined, 'rgba(120,100,60,0.45)', lwh(1.2));
      p.path(`M${W - 1} ${-T * 0.5} Q${W + 9} ${-T * 0.52} ${W + 8} ${T * 0.2} Q${W + 3} ${-T * 0.1} ${W - 2} ${-T * 0.2} Z`, '#eadfc2', INK, lwh(1.8)); // 头巾结
      break;
    }
    case 'buns': { // 阿拾：参差的刘海，两侧碎发
      cap(0.34);
      for (const s of [-1, 1]) p.path(`M${s * (W - 1)} ${-T * 0.2} Q${s * (W + 1.4)} ${T * 0.2} ${s * (W - 0.6)} ${T * 0.5} Q${s * (W - 2.6)} ${T * 0.2} ${s * (W - 3)} ${-T * 0.1} Z`, hc, INK, lwh(1.6));
      p.path(`M-4 ${-T * 0.66} l-2 5 M3 ${-T * 0.66} l2 5 M9 ${-T * 0.55} l2.6 4`, undefined, c2, lwh(1.3));
      break;
    }
    case 'band': { // 韩铁：短发，红布额带，带尾随风
      cap(0.2);
      const fl = Math.sin(ph * 1.3) * 2.2;
      p.path(`M${-W - 0.8} ${-T * 0.34} Q0 ${-T * 0.62} ${W + 0.8} ${-T * 0.34} L${W + 0.8} ${-T * 0.08} Q0 ${-T * 0.36} ${-W - 0.8} ${-T * 0.08} Z`, p.vgrad(-T * 0.5, T * 0.4, '#e0594a', '#a8301f'), INK, lwh(2.2));
      p.path(`M${W - 1.4} ${-T * 0.22} Q${W + 8} ${-T * 0.1 + fl} ${W + 14} ${T * 0.2 + fl} L${W + 9} ${T * 0.1 + fl} L${W + 10} ${T * 0.42 + fl} Q${W + 4} ${T * 0.14} ${W - 1.4} ${-T * 0.02} Z`, '#c8402e', INK, lwh(1.8));
      break;
    }
    case 'hat': { // 陆归舟：竹笠，下面露出灰白的鬓发
      p.path(`M${-W - 0.4} ${-T * 0.1} Q${-W - 1} ${-T * 0.6} 0 ${-T * 0.7} Q${W + 1} ${-T * 0.6} ${W + 0.4} ${-T * 0.1} Q${W * 0.6} ${-T * 0.5} 0 ${-T * 0.5} Q${-W * 0.6} ${-T * 0.5} ${-W - 0.4} ${-T * 0.1} Z`, hc, INK, lwh(2));
      const hw = W * 2.45, hy = -T * 0.4, ht = T * 1.02;
      p.path(`M${-hw} ${hy} Q${-hw * 0.5} ${hy - ht * 0.34} 0 ${hy - ht * 1.1} Q${hw * 0.5} ${hy - ht * 0.34} ${hw} ${hy} Q0 ${hy + 5.4} ${-hw} ${hy} Z`, p.vgrad(hy - ht * 1.1, ht * 1.4, '#f4dd9a', '#d8b562', '#b58e42'), INK, lwh(2.8));
      for (let i = -3; i <= 3; i++) p.seg(i * hw * 0.3, hy + 1.4, i * hw * 0.3 * 0.12, hy - ht * (0.96 - Math.abs(i) * 0.06), 'rgba(130,90,30,0.4)', lwh(1));
      p.path(`M${-hw * 0.85} ${hy - 0.6} Q0 ${hy + 3.6} ${hw * 0.85} ${hy - 0.6}`, undefined, 'rgba(110,70,20,0.5)', lwh(1.3));
      p.path(`M${-W * 0.92} ${hy + 2} Q${-W * 1.0} ${T * 0.5} ${-W * 0.6} ${f.chin * 0.8} M${W * 0.92} ${hy + 2} Q${W * 1.0} ${T * 0.5} ${W * 0.6} ${f.chin * 0.8}`, undefined, '#7a5a30', lwh(1.3)); // 系带
      break;
    }
    case 'bun': { // 柳三娘：中分、梳得紧，两鬓各一缕
      cap(0.22, 1.1);
      p.path(`M0 ${-T - 1.6} Q-1 ${-T * 0.8} 0 ${-T * 0.5}`, undefined, 'rgba(40,20,30,0.7)', lwh(1.3));
      for (const s of [-1, 1]) p.path(`M${s * (W - 0.4)} ${-T * 0.3} Q${s * (W + 1.2)} ${T * 0.3} ${s * (W - 1)} ${T * 0.6} Q${s * (W - 2.4)} ${T * 0.2} ${s * (W - 3)} ${-T * 0.1} Z`, hc, INK, lwh(1.6));
      break;
    }
    case 'pony': { // 秦若汀：高束，额前一缕碎发，金色发带
      cap(0.18, 1.3);
      p.path(`M${-W * 0.1} ${-T * 0.78} Q${W * 0.05} ${-T * 0.5} ${W * 0.3} ${-T * 0.3} L${W * 0.46} ${-T * 0.5} Q${W * 0.3} ${-T * 0.7} ${W * 0.1} ${-T * 0.88} Z`, hc, INK, lwh(1.4));
      p.path(`M${W * 0.98} ${-T * 0.6} Q${W + 3} ${-T * 0.78} ${W + 1} ${-T * 1.05} L${W - 2.8} ${-T * 1.0} Z`, '#e6b43c', INK, lwh(1.6));
      break;
    }
    case 'futou': { // 管事：幞头（软脚，后垂两翅）
      cap(0.2, 1.0);
      for (const sg of [-1, 1]) p.path(`M${sg * (W - 1)} ${-T * 0.9} Q${sg * (W + 10)} ${-T * 1.0 + Math.sin(ph) * 1.2} ${sg * (W + 11)} ${-T * 0.5} Q${sg * (W + 5)} ${-T * 0.62} ${sg * (W - 1)} ${-T * 0.56} Z`, '#2a2430', INK, lwh(1.8));
      p.path(`M${-W - 1.4} ${-T * 0.4} Q${-W - 2.4} ${-T * 1.62} 0 ${-T * 1.7} Q${W + 2.4} ${-T * 1.62} ${W + 1.4} ${-T * 0.4} Q0 ${-T * 0.76} ${-W - 1.4} ${-T * 0.4} Z`, p.vgrad(-T * 1.7, T * 1.3, '#4a4258', '#241e2c'), INK, lwh(2.6));
      p.path(`M${-W * 0.6} ${-T * 1.4} Q${-W * 0.1} ${-T * 1.62} ${W * 0.4} ${-T * 1.5}`, undefined, 'rgba(255,255,255,0.3)', lwh(1.6));
      p.seg(-W - 0.4, -T * 0.52, W + 0.4, -T * 0.52, '#d8b24a', lwh(1.6));
      break;
    }
    case 'cap': { // 沈砚秋：方巾，两条垂带，鬓边碎发
      cap(0.16, 0.8);
      p.path(`M${-W - 0.6} ${-T * 0.5} L${-W * 0.74} ${-T * 1.5} L${W * 0.74} ${-T * 1.5} L${W + 0.6} ${-T * 0.5} Q0 ${-T * 0.84} ${-W - 0.6} ${-T * 0.5} Z`, p.vgrad(-T * 1.5, T, '#5f72a0', '#3a4a72'), INK, lwh(2.6));
      p.seg(-W * 0.6, -T * 1.4, W * 0.6, -T * 1.4, 'rgba(255,255,255,0.3)', lwh(1.4)); p.seg(-W - 0.2, -T * 0.58, W + 0.2, -T * 0.58, '#e8e4f0', lwh(1.5));
      p.path(`M${-W + 0.6} ${-T * 0.5} Q${-W - 6} ${T * 0.1 + Math.sin(ph) * 1.4} ${-W - 4} ${T * 0.8}`, undefined, '#3a4a72', lwh(3)); p.path(`M${-W + 0.6} ${-T * 0.5} Q${-W - 6} ${T * 0.1 + Math.sin(ph) * 1.4} ${-W - 4} ${T * 0.8}`, undefined, '#6a7cae', lwh(1.2));
      break;
    }
  }
  void expr; void GOLD; void WOOD;
}
