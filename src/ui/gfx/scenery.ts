// 场景插画接入：建筑（三档）、树木与小品、背景、地面纹理。缺图一律返回 null / 'none'，由调用方退回代码画法。
// 图的来源由各端注入（setScenerySource）。建筑与小品在这里烘焙成带季节、积雪、春节装饰的精灵图（离屏缓存）。
import { bakePx, blit, newCanvas, sprite, type Sprite } from './cache';
import { ImageStore, shrinkImage, type ArtSource, type Img } from './imagestore';
import { normalizeScenery, seasonSetFor, tierIndex, type GroundKind, type PropArt, type SceneryManifest, type TierArt, type TreeKind } from './sceneryManifest';
import { INK, Pen, rng } from './pen';
import { RED } from './palette';
import { coupletFor, doorLight, festLantern, redPaper, writeHorizontal, writeVertical } from './festtrim';

const store = new ImageStore();
let man: SceneryManifest = normalizeScenery(null);

export function setScenerySource(s: ArtSource | null): void { man = normalizeScenery(s?.manifest); store.setSource(s); }
export function hasScenery(): boolean { return store.hasSource(); }
/** 依赖场景图的缓存拿它做键：一批图加载完成就变一次 */
export function sceneryVersion(): number { return store.version; }
export function sceneryManifest(): SceneryManifest { return man; }
/** 预热建筑、树木、地面（背景体积大，用到才加载） */
export function preloadScenery(): void {
  for (const b of Object.values(man.buildings)) for (const t of b.tiers) store.get(t.file);
  for (const set of Object.values(man.props)) for (const p of Object.values(set ?? {})) if (p) store.get(p.file);
  for (const g of Object.values(man.ground)) store.get(g);
  for (const list of Object.values(man.crops)) for (const c of list) store.get(c.file);
  for (const f of Object.values(man.soil)) store.get(f);
  for (const f of Object.values(man.fest)) store.get(f.file);
}
const q8 = (v: number) => Math.max(8, Math.round(v / 8) * 8);

// ------------------------------------------------------------------ 季节与春节的叠色
export interface EnvLike { season: number; festive: boolean }
/** 在 source-atop 下给已画好的图叠季节色：只改不透明的像素。 */
function grade(c: CanvasRenderingContext2D, w: number, h: number, ox: number, oy: number, season: number, snowy: boolean, seed: number, festive = false): void {
  const x0 = -ox, y0 = -oy;
  c.save(); c.globalCompositeOperation = 'source-atop';
  if (season === 2) { c.fillStyle = 'rgba(226,142,60,0.16)'; c.fillRect(x0, y0, w, h); }
  else if (season === 0) { c.fillStyle = 'rgba(176,230,156,0.08)'; c.fillRect(x0, y0, w, h); }
  if (snowy) {
    c.fillStyle = festive ? 'rgba(176,196,228,0.05)' : 'rgba(176,196,228,0.14)'; c.fillRect(x0, y0, w, h);                 // 冷调（春节的夜只在底图和暗角里出，房子保持原色）
    const g = c.createLinearGradient(0, y0, 0, y0 + h * 0.44);                         // 屋顶、树冠上的雪：只盖上沿，瓦垄和轮廓还看得见
    g.addColorStop(0, festive ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.78)'); g.addColorStop(0.5, festive ? 'rgba(250,252,255,0.18)' : 'rgba(250,252,255,0.36)'); g.addColorStop(1, 'rgba(250,252,255,0)');
    c.fillStyle = g; c.fillRect(x0, y0, w, h * 0.44);
    void seed;
    const g2 = c.createLinearGradient(0, y0 + h * 0.84, 0, y0 + h);                    // 脚下的土地盖上雪
    g2.addColorStop(0, 'rgba(244,249,255,0)'); g2.addColorStop(1, 'rgba(244,249,255,0.6)');
    c.fillStyle = g2; c.fillRect(x0, y0 + h * 0.84, w, h * 0.16);
  }
  c.restore();
}

// ------------------------------------------------------------------ 建筑
export function buildingTier(id: string, L: number): TierArt | null {
  const b = man.buildings[id]; if (!b || L <= 0) return null;
  return b.tiers[Math.min(b.tiers.length - 1, tierIndex(L))] ?? null;
}
/** 这座建筑的这一档有图且已加载吗 */
export function hasBuildingArt(id: string, L: number): boolean { const t = buildingTier(id, L); return !!t && store.isLoaded(t.file); }
/** 门相对落脚点的位置（设计单位）：dx 水平偏移，h 门高；没有图返回 null */
export function buildingDoor(id: string, L: number): { dx: number; h: number; w: number } | null {
  const t = buildingTier(id, L); if (!t) return null;
  return { dx: (t.door[0] - t.foot[0]) * t.w, h: t.door[2] * t.h, w: t.w };
}
/** 建筑精灵（锚点是落脚点，设计单位）。festive：春节——冷色雪夜 + 屋角灯笼 + 门边春联。 */
export function buildingArtSprite(id: string, L: number, env: EnvLike, px: number): Sprite | null {
  const t = buildingTier(id, L), im = t ? store.get(t.file) : null;
  if (!t || !im) return null;
  const snowy = env.season === 3 || env.festive, season = env.festive ? 3 : env.season;
  return sprite(`art:b:${t.file}:${season}:${env.festive}`, t.w, t.h, t.w * t.foot[0], t.h * t.foot[1], px, (p) => {
    const c = p.c, ox = t.w * t.foot[0], oy = t.h * t.foot[1];
    c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    c.drawImage(shrinkImage(im, t.w * px, t.h * px, newCanvas) as CanvasImageSource, -ox, -oy, t.w, t.h);
    grade(c, t.w, t.h, ox, oy, season, snowy, t.file.length + L, env.festive);
    if (env.festive) festiveTrim(p, t, ox, oy, px, t.file.length * 7 + L);
  }, false);
}
/** 春节的大尺寸预览（建筑详情、建造弹窗、图鉴）：把门口放大到框里居中，春联、横批的字能读出来。画了返回 true；没有插画返回 false。
 *  px 是屏幕每设计单位的设备像素（不含 z）；z 是放大倍数。 */
export function drawFestDoorCloseup(c: CanvasRenderingContext2D, id: string, L: number, x: number, y: number, w: number, h: number, px: number, z = 1.7): boolean {
  const t = buildingTier(id, L);
  if (!t || !store.isLoaded(t.file)) return false;
  const spr = buildingArtSprite(id, L, { season: 3, festive: true }, px * z);
  if (!spr) return false;
  const dx = (t.door[0] - t.foot[0]) * t.w, dyb = (t.door[1] - t.foot[1]) * t.h, hh = Math.max(14, t.h * t.door[2]);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  blit(c, spr, x + w / 2 - dx * z, y + h * 0.62 - (dyb - hh * 0.35) * z, z);
  c.restore();
  return true;
}
/** 春节装饰（门的位置逐座标定，见 doors.json）：门缝透光、门两侧竖排写字的春联、门楣横批、檐下一对灯笼、门边鞭炮。 */
function festiveTrim(p: Pen, t: TierArt, ox: number, oy: number, px: number, key: number): void {
  const c = p.c, [dx, db, dh] = t.door, x = t.w * dx - ox, yb = t.h * db - oy, hh = Math.max(14, t.h * dh), dw = Math.max(5, t.w * 0.055);
  doorLight(p, x, yb, hh, dw, t.w, t.h, ox, oy);
  const cp = coupletFor(key);
  if (!t.couplets) {       // 门太小或被挡住（如堤堰一档的小石屋）：不贴春联，只有透光和一对灯笼
    const ls0 = Math.max(0.5, Math.min(0.8, hh / 28));
    for (const sx of [-1, 1]) festLantern(p, x + sx * (dw + 5 * ls0), Math.max(-oy + 2, yb - hh - 5 * ls0), ls0);
    return;
  }
  const cw = Math.max(5.6, Math.min(8.5, t.w * 0.062)), ch = Math.min(hh * 1.55, t.h * 0.36), cell = ch / 7.3, cs = Math.min(cw * 0.78, cell * 0.92);
  const charPx = cs * px;
  const gap = dw + cw * 0.62 + 0.8;
  const top = yb - ch * 0.99;
  [[-1, cp.up], [1, cp.down]].forEach(([sx, txt], i) => {
    const cx = x + (sx as number) * gap;
    redPaper(p, cx - cw / 2, top, cw, ch, key * 2 + i);
    writeVertical(c, txt as string, cx, top + ch * 0.04, cell * 0.97, cs, charPx);
  });
  // 横批：门楣上，四个字横排
  const hw = Math.min(dw * 2 + cw * 2.4, t.w * 0.56), hhh = Math.max(4.2, cw * 0.72), hy = top - hhh - 1.4, hcell = hw / 4;
  redPaper(p, x - hw / 2, hy, hw, hhh, key * 2 + 5);
  writeHorizontal(c, cp.top, x - hw / 2, hy + hhh / 2 + 0.1, hcell, Math.min(hhh * 0.8, hcell * 0.8), Math.min(hhh * 0.8, hcell * 0.8) * px);
  // 檐下灯笼：从横木钩上垂下来，在横批两侧
  const ls = Math.max(0.5, Math.min(0.95, t.w / 118, hh / 30)), lx = Math.max(hw / 2 + 5.5 * ls, dw + cw * 1.9 + 3.4 * ls), ly = Math.max(-oy + 2, hy - 7.2 * ls);
  for (const sx of [-1, 1]) festLantern(p, x + sx * Math.min(lx, x + ox - 8 * ls, t.w - (x + ox) - 8 * ls), ly, ls);
  drawFest(p, 'cracker', x + dw + cw * 3.2 + t.w * 0.2, yb - ch * 0.95, Math.max(0.5, t.w / 170));
}
function lanternDot(p: Pen, x: number, y: number): void {
  if (drawFest(p, 'lantern', x, y - 8, 0.85)) return;
  p.seg(x, y - 7, x, y - 3, INK, 1.1);
  p.oval(x, y + 2.6, 4.2, 5.2, p.radial(x, y + 1.8, 7, '#ffe9a0', '#e8553a', RED.lo), INK, 1.2);
  p.seg(x - 2.4, y - 1.6, x + 2.4, y - 1.6, '#f2b84a', 1.2); p.seg(x - 2.4, y + 7, x + 2.4, y + 7, '#f2b84a', 1.2);
  p.seg(x, y + 7.6, x, y + 11, '#ef6a4c', 1.1);
}

// ------------------------------------------------------------------ 树木与小品
export function propArt(kind: TreeKind, env: EnvLike): { art: PropArt; native: boolean; set: string } | null {
  const { set, native } = seasonSetFor(man, env.season, env.festive);
  const a = man.props[set]?.[kind] ?? man.props.base?.[kind];
  return a ? { art: a, native: native && !!man.props[set]?.[kind], set } : null;
}
export function hasPropArt(kind: TreeKind, env: EnvLike): boolean { const a = propArt(kind, env); return !!a && store.isLoaded(a.art.file); }
/** 树/竹/草垛/井的精灵（锚点是落脚点）。没有对应季节的图就用春夏那套叠色。 */
export function propSprite(kind: TreeKind, env: EnvLike, px: number): Sprite | null {
  const pa = propArt(kind, env), im = pa ? store.get(pa.art.file) : null;
  if (!pa || !im) return null;
  const a = pa.art, snowy = (env.season === 3 || env.festive) && !pa.native && kind !== 'well' && kind !== 'haystack';
  // 套里自带的图不再叠色；例外：秋套里的柳树仍偏绿，补一层秋色
  const fix = pa.native && pa.set === 'autumn' && kind === 'willow';
  const season = fix ? 2 : pa.native ? 1 : env.festive ? 3 : env.season;
  return sprite(`art:p:${a.file}:${season}:${snowy}`, a.w, a.h, a.w * a.foot[0], a.h * a.foot[1], px, (p) => {
    const c = p.c, ox = a.w * a.foot[0], oy = a.h * a.foot[1];
    c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    c.drawImage(shrinkImage(im, a.w * px, a.h * px, newCanvas) as CanvasImageSource, -ox, -oy, a.w, a.h);
    if (!pa.native || fix) grade(c, a.w, a.h, ox, oy, season, snowy, a.file.length);
    if (fix) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(214,150,52,0.22)'; c.fillRect(-ox, -oy, a.w, a.h); c.restore(); }
  }, false);
}
/** 在当前画布的 (x,y) 画一件小品，s 为缩放（1 = 设计尺寸）。画了返回 true。 */
export function drawProp(p: Pen, kind: TreeKind, env: EnvLike, x: number, y: number, s: number): boolean {
  const spr = propSprite(kind, env, bakePx() * s);
  if (!spr) return false;
  blit(p.c, spr, x, y, s);
  return true;
}

// ------------------------------------------------------------------ 背景与地面
export function bgPath(key: string): string | undefined { return man.bg[key]; }
export function bgState(key: string): 'none' | 'loading' | 'failed' | 'ready' { return store.state(man.bg[key]); }
/** 把背景图"铺满"(x,y,w,h)：等比放大到盖住，裁掉多余；fx、fy 是保留哪一部分（0~1）。画了返回 true。 */
export function drawBgCover(c: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5): boolean {
  const im = store.get(man.bg[key]);
  if (!im) return false;
  const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k, sx = (im.width - sw) * fx, sy = (im.height - sh) * fy;
  c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
  c.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  return true;
}
export function groundImage(kind: GroundKind): Img | null { return store.get(man.ground[kind]); }
/** 用地面纹理平铺一块矩形（tile 为一块纹理占多少设计单位）。没有纹理返回 false。 */
export function tileGround(c: CanvasRenderingContext2D, kind: GroundKind, x: number, y: number, w: number, h: number, tile = 120, alpha = 1): boolean {
  const im = groundImage(kind);
  if (!im) return false;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.globalAlpha = alpha;
  for (let yy = y; yy < y + h; yy += tile) for (let xx = x; xx < x + w; xx += tile) c.drawImage(im, xx, yy, tile + 0.5, tile + 0.5);
  c.restore();
  return true;
}

// ------------------------------------------------------------------ 作物、田块、节日小件（图没到时调用方退回代码画法）
/** 作物某阶段的精灵（锚点是根部）。没有这种作物的图返回 null。 */
export function cropSprite(id: string, stage: number, px: number): Sprite | null {
  const a = man.crops[id]?.[Math.max(0, Math.min(3, stage))], im = a ? store.get(a.file) : null;
  if (!a || !im) return null;
  return sprite(`art:c:${a.file}`, a.w, a.h, a.w * a.foot[0], a.h * a.foot[1], px, (p) => {
    const c = p.c; c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    c.drawImage(shrinkImage(im, a.w * px, a.h * px, newCanvas) as CanvasImageSource, -a.w * a.foot[0], -a.h * a.foot[1], a.w, a.h);
  }, false);
}
export function hasCropArt(id: string): boolean { const a = man.crops[id]?.[0]; return !!a && store.isLoaded(a.file); }
/** 画一件节日小件：(x,y) 是它的锚点，s 是缩放（1 = 设计尺寸），rot 旋转，flip 水平翻转。画了返回 true。 */
export function drawFest(p: Pen, name: string, x: number, y: number, s = 1, rot = 0, flip = false): boolean {
  const spr = festSprite(name, bakePx() * s);
  if (!spr) return false;
  const c = p.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1);
  blit(c, spr, 0, 0, s); c.restore();
  return true;
}
/** 把节日小件拉伸进一个方框（顶边居中对齐于 (x,yTop)）：春联这类纯色纸条拉长一点没关系 */
export function drawFestBox(p: Pen, name: string, x: number, yTop: number, w: number, h: number): boolean {
  const a = man.fest[name], spr = festSprite(name, bakePx());
  if (!a || !spr) return false;
  const c = p.c; c.save(); c.translate(x, yTop); c.scale(w / a.w, h / a.h); blit(c, spr, 0, 0, 1); c.restore();
  return true;
}
/** 田块图（一张盖住一格田） */
export function soilImage(kind: 'dry' | 'wet' | 'fert' | 'wild'): Img | null { return store.get(man.soil[kind]); }
export function festSprite(name: string, px: number): Sprite | null {
  const a = man.fest[name], im = a ? store.get(a.file) : null;
  if (!a || !im) return null;
  return sprite(`art:f:${a.file}`, a.w, a.h, a.w * a.foot[0], a.h * a.foot[1], px, (p) => {
    p.c.drawImage(shrinkImage(im, a.w * px, a.h * px, newCanvas) as CanvasImageSource, -a.w * a.foot[0], -a.h * a.foot[1], a.w, a.h);
  }, false);
}
