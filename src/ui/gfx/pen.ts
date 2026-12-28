// 统一画笔：所有绘制都走这里，保证描边、明暗、圆角、阴影是同一套规矩（见 docs/art.md）。
// 不使用 Path2D / roundRect / ellipse（微信小游戏里不一定有），全部用基础路径指令自己实现。
type Ctx = CanvasRenderingContext2D;
export type Paint = string | CanvasGradient;
export const tau = Math.PI * 2;
export const FONT_STACK = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

/** 描边色：带一点红的深褐，比纯黑柔和，和暖色底相配 */
export const INK = '#52392f';
export const INK_SOFT = 'rgba(70,48,42,0.55)';

// ---------------------------------------------------------------- 水彩墨线风格
/** 画风开关：'water' 水彩淡染 + 浓淡粗细变化的墨线；'classic' 原来的粗描边。 */
export let STYLE: 'water' | 'classic' = 'water';
export function setStyle(s: 'water' | 'classic'): void { STYLE = s; softCache.clear(); }
const softCache = new Map<string, string>();
function parseCol(s: string): [number, number, number, number] | null {
  if (s[0] === '#') { const h = s.length === 4 ? s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s.slice(1, 7); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
  const m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (!m) return null;
  const v = m[1].split(',').map((x) => parseFloat(x));
  return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
}
/** 淡染：降一点饱和度、向纸色靠一点；半透明的白色高光（塑料感的来源）几乎去掉 */
export function soft(col: string): string {
  if (STYLE !== 'water') return col;
  const hit = softCache.get(col); if (hit) return hit;
  const c = parseCol(col); if (!c) return col;
  let [r, g, b, a] = c;
  if (r > 245 && g > 245 && b > 245 && a < 0.95) a *= 0.3;
  const l = r * 0.3 + g * 0.59 + b * 0.11, k = 0.68;
  r = l + (r - l) * k; g = l + (g - l) * k; b = l + (b - l) * k;
  r += (244 - r) * 0.09; g += (236 - g) * 0.09; b += (216 - b) * 0.09;
  const out = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`;
  if (softCache.size > 2500) softCache.clear();     // 带渐变透明度的动态颜色会一直产生新串，别让缓存无限长
  softCache.set(col, out); return out;
}
/** 渐变的各档颜色向平均色靠拢 40%：明暗过渡变平缓，没有"亮面—暗面"的塑料反差 */
function flatten(cols: string[]): string[] {
  if (STYLE !== 'water' || cols.length < 2) return cols.map(soft);
  const ps = cols.map(parseCol);
  if (ps.some((x) => !x) || ps.some((x) => x![3] < 0.99)) return cols.map(soft);   // 带透明度的渐变（光晕、渐隐）不向平均色靠，否则边缘会出现一圈硬边
  const n = ps.length, avg = [0, 1, 2, 3].map((k) => ps.reduce((t, x) => t + x![k], 0) / n);
  return ps.map((x) => soft(`rgba(${[0, 1, 2].map((k) => Math.round(x![k] * 0.6 + avg[k] * 0.4)).join(',')},${x![3] * 0.6 + avg[3] * 0.4})`));
}

/** 描边色只换成淡一点的墨褐，不做降饱和 */
function soft2(col: string): string { return col; }

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const f = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}
/** 在 hex 上提亮(>0)或压暗(<0) */
export function tone(hex: string, amt: number): string { return amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#2a1a14', -amt); }

const NUM = /-?\d*\.?\d+(?:e-?\d+)?/y;
/** 把 SVG 路径字符串翻译成 canvas 指令（支持 M L H V C Q Z 及小写相对形式） */
export function tracePath(c: Ctx, d: string): void {
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = '', qx = 0, qy = 0, kx = 0, ky = 0;
  const n = d.length;
  const num = (): number => { while (i < n && (d[i] === ' ' || d[i] === ',')) i++; NUM.lastIndex = i; const m = NUM.exec(d); if (!m) throw new Error('路径解析失败：' + d); i = NUM.lastIndex; return parseFloat(m[0]); };
  const more = (): boolean => { while (i < n && (d[i] === ' ' || d[i] === ',')) i++; return i < n && !/[A-Za-z]/.test(d[i]); };
  c.beginPath();
  while (i < n) {
    while (i < n && (d[i] === ' ' || d[i] === ',')) i++;
    if (i >= n) break;
    if (/[A-Za-z]/.test(d[i])) cmd = d[i++];
    const rel = cmd >= 'a' && cmd <= 'z';
    const C = cmd.toUpperCase();
    if (C === 'Z') { c.closePath(); cx = sx; cy = sy; continue; }
    do {
      if (C === 'M') { let x = num(), y = num(); if (rel) { x += cx; y += cy; } c.moveTo(x, y); cx = sx = x; cy = sy = y; cmd = rel ? 'l' : 'L'; break; }
      if (C === 'L') { let x = num(), y = num(); if (rel) { x += cx; y += cy; } c.lineTo(x, y); cx = x; cy = y; }
      else if (C === 'H') { let x = num(); if (rel) x += cx; c.lineTo(x, cy); cx = x; }
      else if (C === 'V') { let y = num(); if (rel) y += cy; c.lineTo(cx, y); cy = y; }
      else if (C === 'Q') { let a = num(), b = num(), x = num(), y = num(); if (rel) { a += cx; b += cy; x += cx; y += cy; } c.quadraticCurveTo(a, b, x, y); qx = a; qy = b; cx = x; cy = y; }
      else if (C === 'T') { let x = num(), y = num(); if (rel) { x += cx; y += cy; } const a = 2 * cx - qx, b = 2 * cy - qy; c.quadraticCurveTo(a, b, x, y); qx = a; qy = b; cx = x; cy = y; }
      else if (C === 'S') { let e = num(), f = num(), x = num(), y = num(); if (rel) { e += cx; f += cy; x += cx; y += cy; } const a = 2 * cx - kx, b = 2 * cy - ky; c.bezierCurveTo(a, b, e, f, x, y); kx = e; ky = f; cx = x; cy = y; }
      else if (C === 'C') { let a = num(), b = num(), e = num(), f = num(), x = num(), y = num(); if (rel) { a += cx; b += cy; e += cx; f += cy; x += cx; y += cy; } c.bezierCurveTo(a, b, e, f, x, y); kx = e; ky = f; cx = x; cy = y; }
      else throw new Error('不支持的路径指令 ' + cmd);
    } while (more());
  }
}
export function ellipsePath(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  // 圆直接用 arc；椭圆用四段三次贝塞尔近似：不用 save/transform，也不依赖 ctx.ellipse（微信里不一定有）。
  if (rx === ry) { c.beginPath(); c.arc(x, y, rx, 0, tau); return; }
  const k = 0.5523;
  const co = rot ? Math.cos(rot) : 1, si = rot ? Math.sin(rot) : 0;
  const P = (px: number, py: number): [number, number] => [x + px * co - py * si, y + px * si + py * co];
  const m = P(rx, 0); c.beginPath(); c.moveTo(m[0], m[1]);
  const seg = (a1: number, b1: number, a2: number, b2: number, a3: number, b3: number) => { const u = P(a1, b1), v = P(a2, b2), w = P(a3, b3); c.bezierCurveTo(u[0], u[1], v[0], v[1], w[0], w[1]); };
  seg(rx, ry * k, rx * k, ry, 0, ry); seg(-rx * k, ry, -rx, ry * k, -rx, 0); seg(-rx, -ry * k, -rx * k, -ry, 0, -ry); seg(rx * k, -ry, rx, -ry * k, rx, 0);
  c.closePath();
}
export function roundRectPath(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
}

export class Pen {
  constructor(public c: Ctx) { c.lineJoin = 'round'; c.lineCap = 'round'; }
  /** 局部坐标系：平移 + 缩放（+ 旋转）后画 draw */
  at(x: number, y: number, s: number, draw: () => void, rot = 0, flip = 1): void {
    const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(s * flip, s); draw(); c.restore();
  }
  vgrad(y: number, h: number, ...cols: string[]): CanvasGradient {
    const g = this.c.createLinearGradient(0, y, 0, y + h);
    flatten(cols).forEach((col, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col));
    return g;
  }
  hgrad(x: number, w: number, ...cols: string[]): CanvasGradient {
    const g = this.c.createLinearGradient(x, 0, x + w, 0);
    flatten(cols).forEach((col, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col));
    return g;
  }
  radial(x: number, y: number, r: number, ...cols: string[]): CanvasGradient {
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    flatten(cols).forEach((col, i) => g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col));
    return g;
  }
  /** 墨线：细的主线 + 极淡的宽"洇边" + 断续加粗的一道（笔压的浓淡变化）。classic 风格下就是一条均匀线。 */
  /** 局部减细墨线（树、菜畦这类远景小品用），fn 里画的线宽乘 k */
  withInk(k: number, fn: () => void): void { const o = this.k; this.k = o * k; try { fn(); } finally { this.k = o; } }
  private k = 1;
  private ink(line: Paint, w: number): void {
    const c = this.c; w *= this.k;
    if (STYLE !== 'water') { c.strokeStyle = line; c.lineWidth = w; c.stroke(); return; }
    const col = typeof line === 'string' ? soft2(line) : line, ga = c.globalAlpha;
    if (w >= 1.9) { c.strokeStyle = col; c.lineWidth = w * 1.45; c.globalAlpha = ga * 0.1; c.stroke(); }
    c.strokeStyle = col; c.lineWidth = Math.max(0.65, w * 0.5); c.globalAlpha = ga * 0.92; c.stroke();
    if (w >= 2.2 && c.setLineDash) { c.lineWidth = w * 0.82; c.globalAlpha = ga * 0.42; c.setLineDash([7 + w * 1.6, 4.5 + w, 3 + w, 6 + w * 1.2]); c.stroke(); c.setLineDash([]); }
    c.globalAlpha = ga;
  }
  private finish(fill?: Paint, line?: Paint, w = 3): void {
    const c = this.c;
    if (fill) { c.fillStyle = typeof fill === 'string' ? soft(fill) : fill; c.fill(); }
    if (line) this.ink(line, w);
  }
  path(d: string, fill?: Paint, line?: Paint, w = 3): void { tracePath(this.c, d); this.finish(fill, line, w); }
  poly(pts: number[], fill?: Paint, line?: Paint, w = 3, close = true): void {
    const c = this.c; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (close) c.closePath();
    this.finish(fill, line, w);
  }
  oval(x: number, y: number, rx: number, ry: number, fill?: Paint, line?: Paint, w = 3, rot = 0): void { ellipsePath(this.c, x, y, rx, ry, rot); this.finish(fill, line, w); }
  circle(x: number, y: number, r: number, fill?: Paint, line?: Paint, w = 3): void { this.oval(x, y, r, r, fill, line, w); }
  rect(x: number, y: number, w: number, h: number, r: number, fill?: Paint, line?: Paint, lw = 3): void { roundRectPath(this.c, x, y, w, h, r); this.finish(fill, line, lw); }
  line(d: string, color: Paint = INK, w = 3): void { tracePath(this.c, d); this.ink(color, w); }
  seg(x1: number, y1: number, x2: number, y2: number, color: Paint = INK, w = 3): void { const c = this.c; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); this.ink(color, w); }
  star(x: number, y: number, r: number, fill: Paint, line?: Paint, w = 2, n = 5, inner = 0.55): void {
    const c = this.c; c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, l = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
    c.closePath(); this.finish(fill, line, w);
  }
  /** 贴地投影：压扁的暗色椭圆 */
  shadow(x: number, y: number, rx: number, a = 0.26): void { this.oval(x, y, rx, rx * 0.26, STYLE === 'water' ? `rgba(70,58,40,${a * 0.8})` : `rgba(36,44,30,${a})`); }
  measure(s: string, size: number, weight = 900): number { this.c.font = `${weight} ${size}px ${FONT_STACK}`; return this.c.measureText(s).width; }
  /** 带描边的字 */
  text(s: string, x: number, y: number, size: number, fill: Paint, line?: Paint, lw = 4, align: CanvasTextAlign = 'center', weight = 900): void {
    const c = this.c;
    c.font = `${weight} ${size}px ${FONT_STACK}`;
    c.textAlign = align; c.textBaseline = 'middle';
    if (line) { c.lineWidth = lw; c.strokeStyle = line; c.strokeText(s, x, y); }
    c.fillStyle = fill; c.fillText(s, x, y);
  }
}
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
