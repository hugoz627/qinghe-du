// 春节的门口装饰：门缝透光、竖排写字的春联与横批、挂在檐下的灯笼。全部用代码画，跟着门的大小走。
// 春联的字取自游戏里已有的原创春联（core/festival/content.ts）。字太小看不清时画成墨点笔画，够大才写字。
import { COUPLETS, HENGPI } from '../../core/festival/content';
import { INK, Pen, rng, tau } from './pen';

const KAI = '"STKaiti","KaiTi","Kaiti SC","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",serif';

/** 一副春联：按键（建筑编号）轮着取，上联、下联、横批 */
export function coupletFor(key: number): { up: string; down: string; top: string } {
  const c = COUPLETS[Math.abs(key) % COUPLETS.length];
  return { up: c.up, down: c.down, top: HENGPI[(Math.abs(key) * 3 + 1) % HENGPI.length] };
}

/** 红纸：边微微不齐，纸面有深浅和纤维，右下有一道落在墙上的阴影，四角用浆糊压出一点亮边 */
export function redPaper(p: Pen, x: number, y: number, w: number, h: number, seed: number): void {
  const c = p.c, r = rng(seed * 97 + 13), j = Math.max(0.25, Math.min(w, h) * 0.05);
  const pts: [number, number][] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number, n: number) => { for (let i = 0; i < n; i++) { const u = i / n; pts.push([x0 + (x1 - x0) * u + (r() - 0.5) * j, y0 + (y1 - y0) * u + (r() - 0.5) * j]); } };
  const nx = Math.max(2, Math.round(w / 3)), ny = Math.max(3, Math.round(h / 4));
  edge(x, y, x + w, y, nx); edge(x + w, y, x + w, y + h, ny); edge(x + w, y + h, x, y + h, nx); edge(x, y + h, x, y, ny);
  const trace = (dx = 0, dy = 0) => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0] + dx, q[1] + dy) : c.moveTo(q[0] + dx, q[1] + dy))); c.closePath(); };
  // 阴影：两层，越远越淡
  trace(1.5, 1.9); c.fillStyle = 'rgba(60,24,14,0.18)'; c.fill();
  trace(0.8, 1.1); c.fillStyle = 'rgba(60,24,14,0.3)'; c.fill();
  // 纸面
  trace(); const g = c.createLinearGradient(x, y, x + w * 0.6, y + h); g.addColorStop(0, '#e6422c'); g.addColorStop(0.55, '#cf2f1e'); g.addColorStop(1, '#b82418'); c.fillStyle = g; c.fill();
  c.save(); trace(); c.clip();
  for (let i = 0; i < Math.round(w * h / 9); i++) { const px = x + r() * w, py = y + r() * h; c.fillStyle = r() < 0.5 ? 'rgba(255,160,120,0.22)' : 'rgba(110,20,10,0.2)'; c.fillRect(px, py, 0.8 + r() * 0.8, 0.6 + r() * 0.6); }   // 纸纹的颗粒
  for (let i = 0; i < Math.max(2, Math.round(h / 9)); i++) { const py = y + r() * h; c.strokeStyle = 'rgba(255,190,150,0.16)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x, py); c.lineTo(x + w, py + (r() - 0.5) * 1.5); c.stroke(); }   // 横向的纤维
  const hg = c.createLinearGradient(x, y, x + w, y); hg.addColorStop(0, 'rgba(255,200,170,0.26)'); hg.addColorStop(0.3, 'rgba(255,200,170,0)'); hg.addColorStop(1, 'rgba(70,10,6,0.16)'); c.fillStyle = hg; c.fillRect(x, y, w, h);   // 左亮右暗
  c.restore();
  trace(); c.strokeStyle = 'rgba(96,18,10,0.7)'; c.lineWidth = 0.6; c.stroke();
  // 四角浆糊压出的一点亮
  c.fillStyle = 'rgba(255,214,190,0.5)'; for (const [qx, qy] of [[x + 0.6, y + 0.6], [x + w - 1.6, y + 0.6]]) c.fillRect(qx, qy, 1, 1);
}

/** 一个字的"墨点笔画"：字太小看不清时用它——按字码定几笔，疏密像字，不是金色短横线 */
function inkGlyph(c: CanvasRenderingContext2D, ch: string, cx: number, cy: number, s: number): void {
  const code = ch.charCodeAt(0), r = rng(code * 31 + 7), n = 4 + (code % 3);
  c.fillStyle = 'rgba(40,14,10,0.9)'; c.strokeStyle = 'rgba(40,14,10,0.9)'; c.lineCap = 'round';
  const lw = Math.max(0.5, s * 0.14);
  c.lineWidth = lw;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const horizontal = r() < 0.55, a = (r() - 0.5) * 0.5, len = s * (0.35 + r() * 0.5), ox = (r() - 0.5) * s * 0.5, oy = (r() - 0.5) * s * 0.6;
    const x0 = cx + ox - (horizontal ? len / 2 : 0), y0 = cy + oy - (horizontal ? 0 : len / 2);
    c.moveTo(x0, y0); c.lineTo(x0 + (horizontal ? len : a * len), y0 + (horizontal ? a * len : len));
  }
  c.stroke();
  c.beginPath(); c.arc(cx + (r() - 0.5) * s * 0.4, cy + (r() - 0.5) * s * 0.4, lw * 0.9, 0, tau); c.fill();
}
/** 在 (cx, top) 往下竖排写 text。cell 是每个字占的高。charPx 是一个字在设备上的像素；够大就写字，不够就墨点笔画。 */
export function writeVertical(c: CanvasRenderingContext2D, text: string, cx: number, top: number, cell: number, size: number, charPx: number): void {
  const chars = [...text];
  if (charPx >= 7.5) {
    c.font = `900 ${size}px ${KAI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a0e0a';
    chars.forEach((ch, i) => c.fillText(ch, cx, top + cell * (i + 0.5)));
  } else chars.forEach((ch, i) => inkGlyph(c, ch, cx, top + cell * (i + 0.5), size));
}
export function writeHorizontal(c: CanvasRenderingContext2D, text: string, x0: number, cy: number, cell: number, size: number, charPx: number): void {
  const chars = [...text];
  if (charPx >= 7.5) {
    c.font = `900 ${size}px ${KAI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a0e0a';
    chars.forEach((ch, i) => c.fillText(ch, x0 + cell * (i + 0.5), cy));
  } else chars.forEach((ch, i) => inkGlyph(c, ch, x0 + cell * (i + 0.5), cy, size));
}

/** 灯笼：挂在檐下。铁钩 + 细绳 + 上下金盖 + 竖向的骨 + 流苏。比之前高、饱和、有重量。(x, yTop) 是钩尖。 */
export function festLantern(p: Pen, x: number, yTop: number, s: number): void {
  const c = p.c, rx = 6.4 * s, ry = 8.2 * s, cy = yTop + 3.6 * s + ry;
  // 钩：一小段横木伸出，一个铁钩
  p.seg(x - 3.6 * s, yTop - 0.6 * s, x + 3.6 * s, yTop - 0.6 * s, INK, 1.8 * Math.sqrt(s)); p.seg(x - 3.6 * s, yTop - 0.6 * s, x + 3.6 * s, yTop - 0.6 * s, '#8a5a34', 0.9 * Math.sqrt(s));
  c.strokeStyle = '#3a2a22'; c.lineWidth = 0.9 * Math.sqrt(s); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, yTop - 0.6 * s); c.quadraticCurveTo(x + 1.6 * s, yTop + 0.9 * s, x, yTop + 1.6 * s); c.stroke();
  p.seg(x, yTop + 1.4 * s, x, cy - ry - 0.4 * s, '#5a3a28', 0.8);
  // 灯身：中间最亮的橙红，往边上深到暗红——有光从里面透出来的感觉
  const g = c.createRadialGradient(x - rx * 0.25, cy - ry * 0.2, 0, x, cy, ry * 1.05);
  g.addColorStop(0, '#ffb25a'); g.addColorStop(0.3, '#ff5a2c'); g.addColorStop(0.75, '#d4241a'); g.addColorStop(1, '#8c0f0c');
  c.beginPath(); c.save(); c.translate(x, cy); c.scale(rx, ry); c.arc(0, 0, 1, 0, tau); c.restore(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(70,14,8,0.85)'; c.lineWidth = 0.8; c.stroke();
  // 竖骨
  c.strokeStyle = 'rgba(100,14,8,0.5)'; c.lineWidth = 0.6; for (const k of [-0.55, 0, 0.55]) { c.beginPath(); c.moveTo(x, cy - ry); c.quadraticCurveTo(x + k * rx * 1.5, cy, x, cy + ry); c.stroke(); }
  // 高光
  c.fillStyle = 'rgba(255,230,190,0.55)'; c.beginPath(); c.save(); c.translate(x - rx * 0.42, cy - ry * 0.38); c.scale(rx * 0.22, ry * 0.3); c.rotate(-0.4); c.arc(0, 0, 1, 0, tau); c.restore(); c.fill();
  // 金盖
  for (const sy of [-1, 1]) { const yy = cy + sy * ry; p.rect(x - rx * 0.55, yy - (sy < 0 ? 1.7 : 0.4) * s, rx * 1.1, 2.1 * s, 0.6, '#f0b840', INK, 0.5); }
  // 流苏：金结 + 一束红穗
  const ty = cy + ry + 1.6 * s; p.circle(x, ty + 0.6 * s, 1.1 * s, '#f0b840', INK, 0.4);
  c.strokeStyle = '#e8432c'; c.lineWidth = 0.8; c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(x + k * 0.5 * s, ty + 1.6 * s); c.lineTo(x + k * 0.8 * s, ty + 6.4 * s - Math.abs(k) * 0.6 * s); } c.stroke();
}

/** 门里的光：门板和门框是手绘的，不动；光从门缝和门洞里透出来——墙面上一团软软的暖色、门缝一道细亮、门前地上一摊晕开的光。
 *  都是径向渐变，没有硬矩形；地上那一摊不超出精灵图的边。 */
export function doorLight(p: Pen, x: number, yb: number, hh: number, dw: number, W: number, H: number, ox: number, oy: number): void {
  const c = p.c;
  const soft = (cx: number, cy: number, rx: number, ry: number, stops: [number, string][]) => { c.save(); c.translate(cx, cy); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [o, col] of stops) g.addColorStop(o, col); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, tau); c.fill(); c.restore(); };
  // 落在房子上的：source-atop，只染房子的像素
  c.save(); c.globalCompositeOperation = 'source-atop';
  soft(x, yb - hh * 0.5, dw * 2.4, hh * 0.78, [[0, 'rgba(255,200,104,0.34)'], [0.5, 'rgba(255,184,90,0.14)'], [1, 'rgba(255,170,70,0)']]);   // 墙上的暖色
  soft(x + dw * 0.45, yb - hh * 0.5, dw * 0.46, hh * 0.52, [[0, 'rgba(255,240,180,0.95)'], [0.45, 'rgba(255,214,120,0.55)'], [1, 'rgba(255,190,90,0)']]);   // 门缝：一道窄窄的亮
  soft(x - dw * 0.1, yb - hh * 0.36, dw * 1.05, hh * 0.44, [[0, 'rgba(255,196,100,0.36)'], [1, 'rgba(255,180,80,0)']]);   // 门内：柔柔的橙
  c.restore();
  // 落在地上的：不限于房子像素，但不出精灵图的边
  const room = Math.max(3, Math.min(H - oy - yb - 1, 6)), rx = Math.min(dw * 2.6, x + ox - 2, W - (x + ox) - 2);
  if (room > 2.5 && rx > 4) soft(x, yb + 0.6, rx, room, [[0, 'rgba(255,208,120,0.62)'], [0.55, 'rgba(255,188,92,0.26)'], [1, 'rgba(255,176,80,0)']]);
}
