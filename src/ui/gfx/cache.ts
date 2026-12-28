// 离屏缓存：静态内容画一次，之后只做 drawImage。动画部分（炊烟、水车、旗）另外叠加。
import { Pen, STYLE } from './pen';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;
let make: MakeCanvas | null = null;
export function setCanvasFactory(f: MakeCanvas): void { make = f; }
export function newCanvas(w: number, h: number): HTMLCanvasElement | null { return make ? make(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))) : null; }

export interface Sprite { canvas: HTMLCanvasElement | null; w: number; h: number; ox: number; oy: number }
const store = new Map<string, Sprite>();
let bakeQ = 2;
/** 正在烘焙的精灵图每设计单位对应的设备像素数（嵌套烘焙时取最里层的） */
let baking = 0, screenQ = 2;
export function bakePx(): number { return baking > 0 ? bakeQ : screenQ; }
/** 画在屏幕上（不是烘焙）时每设计单位对应的设备像素数；App 每帧告知 */
export function setScreenPx(v: number): void { screenQ = v; }
let budget = 0;
const bigKeys: string[] = [];

/** 取（或生成）一张精灵图。w,h 为逻辑尺寸，(ox,oy) 为逻辑坐标原点在图内的位置；px 为每逻辑像素的设备像素数。 */
export function sprite(key: string, w: number, h: number, ox: number, oy: number, px: number, draw: (p: Pen) => void, wash = true): Sprite {
  const q = Math.max(1, Math.round(px * 2) / 2);
  const k = key + '@' + q;
  const hit = store.get(k);
  if (hit) return hit;
  if (!make) return { canvas: null, w, h, ox, oy };
  const cv = make(Math.ceil(w * q), Math.ceil(h * q));
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(q, 0, 0, q, ox * q, oy * q);
  const prevQ = bakeQ; bakeQ = q; baking++;
  try { draw(new Pen(ctx)); } finally { bakeQ = prevQ; baking--; }
  if (wash && STYLE === 'water') paperWash(ctx, cv.width, cv.height);
  const s: Sprite = { canvas: cv, w, h, ox, oy };
  store.set(k, s);
  if (cv.width * cv.height > 1_500_000) { bigKeys.push(k); while (bigKeys.length > 4) store.delete(bigKeys.shift()!); }   // 整屏大图只留最近几张，省内存
  if (store.size > 1200) { const first = store.keys().next().value as string; store.delete(first); }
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

/** 纸纹：给画好的精灵图加一层确定性的细颗粒（只动不透明的像素），像水彩纸上的晕染。失败（环境不支持 getImageData）就跳过。 */
function paperWash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  if (w * h > 6_000_000) return;
  try {
    const im = ctx.getImageData(0, 0, w, h), d = im.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, a = d[i + 3];
        if (a < 12) continue;
        // 两层不同尺度的伪随机：细颗粒 + 4px 的轻微块状浓淡
        let n = (Math.imul(x * 73856093 ^ y * 19349663, 0x45d9f3b) >>> 16) & 255;
        const m = (Math.imul((x >> 2) * 83492791 ^ (y >> 2) * 2654435761, 0x2c1b3c6d) >>> 16) & 255;
        const v = ((n - 128) * 0.045 + (m - 128) * 0.03) * (a / 255);
        d[i] = d[i] + v; d[i + 1] = d[i + 1] + v; d[i + 2] = d[i + 2] + v * 0.9;
      }
    }
    ctx.putImageData(im, 0, 0);
  } catch { /* 忽略 */ }
}
