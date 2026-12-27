// 人物插画接入：按居民 id 取全身立绘、胸像、地图小人帧。缺图一律返回 null，由调用方退回代码画法。
// 图片来源由各端注入（setArtSource）；加载是懒的、异步的，加载完成前返回 null。
import { blit, newCanvas, sprite } from './cache';
import type { Pen } from './pen';
import { framesFor, manifestFiles, normalizeManifest, pickExpr, type ArtManifest, type ArtPose, type PersonArt } from './artManifest';

export interface ArtSource {
  manifest: unknown;
  /** 清单里的相对路径 → 可加载的地址 */
  url(path: string): string;
  /** 加载前的准备（微信：加载放图片的分包） */
  prepare?(): Promise<void>;
}
export type ImageLoader = (src: string) => Promise<CanvasImageSource & { width: number; height: number }>;

type Img = CanvasImageSource & { width: number; height: number };
let manifest: ArtManifest = {};
let source: ArtSource | null = null;
let loader: ImageLoader | null = null;
let ready: Promise<void> | null = null;
const images = new Map<string, Img | 'loading' | 'failed'>();

export function setImageLoader(l: ImageLoader): void { loader = l; }
export function setArtSource(s: ArtSource | null): void {
  source = s; manifest = s ? normalizeManifest(s.manifest) : {}; images.clear(); ready = null;
}
export function artManifestFiles(): string[] { return manifestFiles(manifest); }
export function personArt(id: string): PersonArt | undefined { return manifest[id]; }
export function hasArt(): boolean { return Object.keys(manifest).length > 0; }

function ensureReady(): boolean {
  if (!source || !loader) return false;
  if (!ready) ready = (source.prepare ? source.prepare() : Promise.resolve()).catch(() => { ready = null; });
  return true;
}
/** 取一张已加载的图；没加载就开始加载并返回 null。 */
export function getImage(path: string | undefined): Img | null {
  if (!path || !ensureReady()) return null;
  const hit = images.get(path);
  if (hit && hit !== 'loading' && hit !== 'failed') return hit;
  if (hit) return null;
  images.set(path, 'loading');
  const src = source!.url(path), ld = loader!;
  void ready!.then(() => ld(src)).then((im) => { images.set(path, im); }, () => { images.set(path, 'failed'); });
  return null;
}
/** 预热某人的全部图（进入对话/详情前调用，避免第一次出现时闪一下代码画法） */
export function preload(id: string): void {
  const a = manifest[id]; if (!a) return;
  for (const e of [a.full, a.bust]) if (e) Object.values(e).forEach((p) => getImage(p));
  for (const fr of Object.values(a.map)) fr?.forEach((p) => getImage(p));
}

/** 缩小到目标尺寸：先逐级对半缩，避免一次缩很多倍产生锯齿。返回缩好的画布，或原图。 */
function shrink(im: Img, w: number, h: number): Img {
  let cur: Img = im, cw = im.width, ch = im.height;
  while (cw / 2 >= w && ch / 2 >= h) {
    const nw = Math.ceil(cw / 2), nh = Math.ceil(ch / 2), cv = newCanvas(nw, nh);
    if (!cv) break;
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    c.drawImage(cur, 0, 0, nw, nh);
    cur = cv as unknown as Img; cw = nw; ch = nh;
  }
  return cur;
}
const q8 = (v: number) => Math.max(8, Math.round(v / 8) * 8);

export interface DrawOpts { flip?: boolean; sx?: number; sy?: number; rot?: number; alpha?: number; foot?: [number, number]; /** 提亮：缩小后的小人容易发暗，烘焙时叠一层暖白（0~0.3） */ lift?: number }
/** 把一张图按"脚底锚点"画在 (x,y)，高 h（逻辑像素）。内部缓存缩好的图。返回是否画了。 */
export function drawArt(p: Pen, id: string, path: string | undefined, x: number, y: number, h: number, px: number, o: DrawOpts = {}): boolean {
  const a = manifest[id], im = getImage(path);
  if (!a || !im || !path) return false;
  const th = q8(h), tw = Math.round(th * im.width / im.height);
  const fx = (o.foot ?? a.foot)[0], fy = (o.foot ?? a.foot)[1];
  const lift = o.lift ?? 0;
  const spr = sprite(`art:${id}:${path}:${th}:${lift}`, tw, th, tw * fx, th * fy, px, (pp) => {
    const cc = pp.c;
    cc.imageSmoothingEnabled = true; (cc as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    cc.drawImage(shrink(im, tw * px, th * px), -tw * fx, -th * fy, tw, th);
    if (lift > 0) { cc.globalCompositeOperation = 'source-atop'; cc.fillStyle = `rgba(255,246,226,${lift})`; cc.fillRect(-tw * fx, -th * fy, tw, th); cc.globalCompositeOperation = 'source-over'; }
  }, false);
  if (!spr.canvas) return false;
  const c = p.c, k = h / th, flip = (o.flip ?? false) !== (a.faces === 'left');
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  c.scale((flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1);
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  blit(c, spr, 0, 0, k);
  c.restore();
  return true;
}
export const fullPath = (id: string, expr: string): string | undefined => pickExpr(manifest[id]?.full, expr);
export const bustPath = (id: string, expr: string): string | undefined => pickExpr(manifest[id]?.bust, expr);
export function mapFrames(id: string, pose: ArtPose): string[] | undefined { const a = manifest[id]; return a ? framesFor(a, pose) : undefined; }
/** 有全身立绘（且已加载）吗？ */
export function hasFull(id: string, expr = 'calm'): boolean { return !!getImage(fullPath(id, expr)); }
/** 有地图小人帧吗？ */
export function hasMap(id: string): boolean { return !!manifest[id] && Object.keys(manifest[id].map).length > 0; }
