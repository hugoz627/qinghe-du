// 图片仓：按路径懒加载、缓存、统计加载状态。人物插画与场景插画各用一个仓。
// 图的来源（网页 URL / 内嵌 / 微信本地文件与分包）由各端注入。加载未完成或失败都返回 null，调用方退回代码画法。
export type Img = CanvasImageSource & { width: number; height: number };
export type ImageLoader = (src: string) => Promise<Img>;
export interface ArtSource {
  manifest: unknown;
  /** 清单里的相对路径 → 可加载的地址 */
  url(path: string): string;
  /** 加载前的准备（微信：加载放图片的分包） */
  prepare?(): Promise<void>;
}
let loader: ImageLoader | null = null;
export function setImageLoader(l: ImageLoader): void { loader = l; }

export class ImageStore {
  private source: ArtSource | null = null;
  private ready: Promise<void> | null = null;
  private images = new Map<string, Img | 'loading' | 'failed'>();
  private pending = 0;
  /** 每当"一批加载全部结束"就加一：依赖图的缓存（底图、精灵）拿它做键，图到了就重画 */
  version = 0;
  setSource(s: ArtSource | null): void { this.source = s; this.images.clear(); this.ready = null; this.pending = 0; this.version++; }
  hasSource(): boolean { return !!this.source; }
  private ensureReady(): boolean {
    if (!this.source || !loader) return false;
    if (!this.ready) this.ready = (this.source.prepare ? this.source.prepare() : Promise.resolve()).catch(() => { this.ready = null; });
    return true;
  }
  /** 取一张已加载的图；没加载就开始加载并返回 null。 */
  get(path: string | undefined): Img | null {
    if (!path || !this.ensureReady()) return null;
    const hit = this.images.get(path);
    if (hit && hit !== 'loading' && hit !== 'failed') return hit;
    if (hit) return null;
    this.images.set(path, 'loading'); this.pending++;
    const src = this.source!.url(path), ld = loader!;
    const done = (v: Img | 'failed') => { this.images.set(path, v); if (--this.pending === 0) this.version++; };
    void this.ready!.then(() => ld(src)).then((im) => done(im), () => done('failed'));
    return null;
  }
  /** loading：还在加载（调用方先别画回退，免得闪一下）；failed：缺图或失败；ready：可用 */
  state(path: string | undefined): 'none' | 'loading' | 'failed' | 'ready' {
    if (!path || !this.source) return 'none';
    const hit = this.images.get(path);
    if (!hit) { this.get(path); return 'loading'; }
    return hit === 'loading' ? 'loading' : hit === 'failed' ? 'failed' : 'ready';
  }
  isLoaded(path: string | undefined): boolean { return !!path && typeof this.images.get(path) === 'object'; }
}

/** 缩小到目标尺寸：先逐级对半缩，避免一次缩很多倍产生锯齿。 */
export function shrinkImage(im: Img, w: number, h: number, make: (w: number, h: number) => HTMLCanvasElement | null): Img {
  let cur: Img = im, cw = im.width, ch = im.height;
  while (cw / 2 >= w && ch / 2 >= h) {
    const nw = Math.ceil(cw / 2), nh = Math.ceil(ch / 2), cv = make(nw, nh);
    if (!cv) break;
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = true; (c as unknown as { imageSmoothingQuality: string }).imageSmoothingQuality = 'high';
    c.drawImage(cur, 0, 0, nw, nh);
    cur = cv as unknown as Img; cw = nw; ch = nh;
  }
  return cur;
}
