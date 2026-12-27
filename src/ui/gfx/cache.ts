// 离屏缓存：静态内容画一次，之后只做 drawImage。动画部分（炊烟、水车、旗）另外叠加。
import { Pen } from './pen';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;
let make: MakeCanvas | null = null;
export function setCanvasFactory(f: MakeCanvas): void { make = f; }

export interface Sprite { canvas: HTMLCanvasElement | null; w: number; h: number; ox: number; oy: number }
const store = new Map<string, Sprite>();
let budget = 0;

/** 取（或生成）一张精灵图。w,h 为逻辑尺寸，(ox,oy) 为逻辑坐标原点在图内的位置；px 为每逻辑像素的设备像素数。 */
export function sprite(key: string, w: number, h: number, ox: number, oy: number, px: number, draw: (p: Pen) => void): Sprite {
  const q = Math.max(1, Math.round(px * 2) / 2);
  const k = key + '@' + q;
  const hit = store.get(k);
  if (hit) return hit;
  if (!make) return { canvas: null, w, h, ox, oy };
  const cv = make(Math.ceil(w * q), Math.ceil(h * q));
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(q, 0, 0, q, ox * q, oy * q);
  draw(new Pen(ctx));
  const s: Sprite = { canvas: cv, w, h, ox, oy };
  store.set(k, s);
  if (store.size > 400) { const first = store.keys().next().value as string; store.delete(first); }
  budget++;
  return s;
}
export function blit(c: CanvasRenderingContext2D, s: Sprite, x: number, y: number, scale = 1): void {
  if (!s.canvas) return;
  c.drawImage(s.canvas, x - s.ox * scale, y - s.oy * scale, s.w * scale, s.h * scale);
}
export function clearSprites(): void { store.clear(); }
export function spriteCount(): number { return store.size; }
void budget;
