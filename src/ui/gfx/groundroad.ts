// 铺在地上的路：土路与石板路。不描边：用地面纹理填面，宽窄随位置起伏，边缘不规则，
// 外圈几层半透明的渐隐把路融进草地；路边零星的草丛、碎石。支路在门口收成一小块踩实的泥地。
import { INK, Pen, rng, tone } from './pen';
import { pal } from './palette';
import { groundImage } from './scenery';
import type { Env } from './landscape';
import type { GroundKind } from './sceneryManifest';

export interface RoadDef { pts: [number, number][]; width: number; seed: number; /** 石板铺的比例 0~1（只在中段，宽度为路宽的 0.55） */ stone?: number; /** 末端是门口：收成一块圆润的泥地 */ door?: boolean; /** 起点融进另一条路：起点渐窄 */ join?: boolean }

/** 二次平滑后的稠密采样 */
export function sampleDense(pts: [number, number][], step = 4): [number, number][] {
  const out: [number, number][] = [];
  let [cx, cy] = pts[0];
  const seg = (a: [number, number], c: [number, number], b: [number, number]) => {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]), n = Math.max(2, Math.round(len / step));
    for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
  };
  out.push([cx, cy]);
  if (pts.length === 2) { seg([cx, cy], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], pts[1]); return out; }
  for (let i = 1; i < pts.length - 1; i++) {
    const m: [number, number] = i === pts.length - 2 ? pts[pts.length - 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    seg([cx, cy], pts[i], m); cx = m[0]; cy = m[1];
  }
  return out;
}
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const vnoise = (x: number, seed: number) => { const i = Math.floor(x), f = x - i, a = hash(i + seed * 17), b = hash(i + 1 + seed * 17), u = f * f * (3 - 2 * f); return a + (b - a) * u; };

/** 路的带状多边形：左右边各自带噪声，宽度沿路起伏 */
function ribbon(samples: [number, number][], r: RoadDef, scale: number, narrow = 1): [number, number][] {
  const n = samples.length, L: [number, number][] = [], R: [number, number][] = [];
  let len = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    if (i) len += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
    const t = i / (n - 1);
    // 宽窄：低频起伏 ±28%；起点融入（join）渐宽渐窄；终点收成门口的圆头
    let w = r.width * narrow * (0.78 + 0.42 * vnoise(len * 0.035, r.seed));
    if (r.join) w *= Math.min(1, 0.35 + t * 5);
    if (r.door) { const e = Math.min(1, (1 - t) * (r.width < 16 ? 7 : 12)); w *= 0.7 + 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, e), 2))) * 0.6 + (e >= 1 ? 0.0 : 0.0); if (t > 0.94) w *= 1.25; }
    w = w * scale * 0.5;
    const wl = w * (0.88 + 0.24 * vnoise(len * 0.11 + 5, r.seed + 3)), wr = w * (0.88 + 0.24 * vnoise(len * 0.11 + 9, r.seed + 7));
    L.push([samples[i][0] - ty * wl, samples[i][1] + tx * wl]); R.push([samples[i][0] + ty * wr, samples[i][1] - tx * wr]);
  }
  return [...L, ...R.reverse()];
}
function tracePoly(c: CanvasRenderingContext2D, pts: [number, number][]): void {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}
function fillTex(c: CanvasRenderingContext2D, kind: GroundKind, poly: [number, number][], fallback: string, alpha: number, tile = 96): void {
  c.save(); tracePoly(c, poly); c.clip();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const im = groundImage(kind);
  c.globalAlpha = alpha;
  if (im) { const sx = Math.floor(x0 / tile) * tile, sy = Math.floor(y0 / tile) * tile; for (let yy = sy; yy < y1; yy += tile) for (let xx = sx; xx < x1; xx += tile) c.drawImage(im, xx, yy, tile + 0.5, tile + 0.5); }
  else { c.fillStyle = fallback; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
  c.restore();
}

/** 画一组路。顺序：先全部画外圈渐隐，再全部画路面，路与路相交处自然连在一起（没有描边，没有断节）。 */
export function drawGroundRoads(p: Pen, roads: RoadDef[], e: Env): void {
  const c = p.c, se = pal(e), snowy = e.season === 3 || e.festive;
  const dirt = se.path, shadow = e.festive ? 'rgba(120,130,170,' : e.season === 3 ? 'rgba(150,160,180,' : 'rgba(112,84,50,';
  const shapes = roads.map((r) => ({ r, s: sampleDense(r.pts, 4) }));
  // 1) 外圈：三层，由宽到窄、由淡到实——路边慢慢融进草地
  for (const [scale, a, col] of [[1.9, 0.10, 0.1], [1.55, 0.17, 0.16], [1.25, 0.3, 0.26]] as const) {
    for (const { r, s } of shapes) { const poly = ribbon(s, r, scale); tracePoly(c, poly); c.fillStyle = `${shadow}${col})`; c.fill(); fillTex(c, 'road', poly, tone(dirt, -0.08), a, 96); }
  }
  // 2) 路面：土路
  for (const { r, s } of shapes) { const poly = ribbon(s, r, 1); fillTex(c, 'road', poly, dirt, 0.98, 96); }
  // 3) 石板：主街的中段铺石（宽度 0.55，边缘同样不规则，两侧再渐隐一圈）
  for (const { r, s } of shapes) {
    if (!r.stone) continue;
    const n = s.length, a = Math.floor(n * 0.04), b = Math.floor(n * (0.04 + r.stone * 0.92)), part = s.slice(a, b);
    if (part.length < 6) continue;
    const rr: RoadDef = { ...r, join: false, door: false };
    for (const [sc, al] of [[1.18, 0.35], [1.0, 0.95]] as const) { const poly = ribbon(part, rr, sc, 0.58); fillTex(c, 'stone', poly, tone(dirt, 0.1), al, 78); }
  }
  // 4) 雪：冬天、春节盖一层，路心薄、路边厚，露出一点踩出来的土
  if (snowy) {
    for (const { r, s } of shapes) {
      const poly = ribbon(s, r, 1.05); tracePoly(c, poly); c.fillStyle = e.festive ? 'rgba(226,236,255,0.66)' : 'rgba(246,249,255,0.6)'; c.fill();
      const core = ribbon(s, r, 1, 0.42); tracePoly(c, core); c.fillStyle = e.festive ? 'rgba(168,150,128,0.22)' : 'rgba(150,130,106,0.2)'; c.fill();
    }
  }
  // 5) 路边：草丛、碎石（确定性散布），门口的小石阶
  for (const { r, s } of shapes) {
    const rr = rng(r.seed * 7 + 1);
    for (let i = 6; i < s.length - 3; i += 5 + Math.floor(rr() * 5)) {
      const a = s[i - 1], b = s[i + 1]; let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const side = rr() < 0.5 ? -1 : 1, off = r.width * (0.58 + rr() * 0.28) * side, x = s[i][0] - ty * off, y = s[i][1] + tx * off;
      if (rr() < 0.55) { const g = snowy ? 'rgba(226,236,250,0.9)' : se.leaf[1]; for (let k = -1; k <= 1; k++) p.seg(x + k * 2.2, y, x + k * 2.6 + (rr() - 0.5) * 2, y - 4 - rr() * 3, g, 1.1); }
      else p.oval(x, y, 1.6 + rr() * 2, 1.1 + rr() * 1.2, snowy ? 'rgba(236,242,252,0.9)' : tone('#a9a39a', rr() * 0.2), 'rgba(70,52,42,0.35)', 0.5);
    }
  }
}
