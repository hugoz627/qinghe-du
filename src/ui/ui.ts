// 即时模式 Canvas UI 工具：每帧重绘，按钮在绘制时检测点击。
// 所有坐标是"逻辑像素"（宽度固定 390），由 App 统一缩放。

import { INK, Pen, soft, tone } from './gfx/pen';
import { paperPanel } from './scenes/widgets';

export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","WenQuanYi Micro Hei",sans-serif';
export const C = {
  paper: '#f4ecd8', paper2: '#eadfc4', ink: '#3b2f26', ink2: '#6b5a48', ink3: '#9a8a74',
  green: '#5d8a4a', greenD: '#41663a', red: '#b0423a', gold: '#c9a040', water: '#6aa0b8', waterD: '#4a7f98',
  orange: '#e0802a', white: '#fffaf0', shade: 'rgba(40,30,20,0.55)', line: '#d4c6a6', soil: '#8a6a48', soilW: '#6a4e34',
};

export interface Rect { x: number; y: number; w: number; h: number }
export interface BtnRecord { id: string; label: string; x: number; y: number; w: number; h: number }
interface Tap { x: number; y: number }

export interface BtnStyle {
  fill?: string; text?: string; stroke?: string; size?: number; disabled?: boolean; inert?: boolean; radius?: number; bold?: boolean; sub?: string;
}

export class Ui {
  ctx!: CanvasRenderingContext2D;
  W = 390; H = 800;
  taps: Tap[] = [];
  pointer = { x: -1, y: -1, down: false };
  wheel = 0;
  enabled = true;
  ox = 0; oy = 0;
  /** 局部坐标到屏幕的缩放（宽屏时田块整体放大）；只影响点击判定与按钮登记 */
  sc = 1;
  clips: Rect[] = [];
  buttons: BtnRecord[] = [];
  time = 0;
  private scrolls = new Map<string, { y: number; v: number; max: number }>();
  private drag: { id: string | null; lastY: number; startX: number; startY: number; moved: boolean; active: boolean } = { id: null, lastY: 0, startX: 0, startY: 0, moved: false, active: false };
  private wrapCache = new Map<string, string[]>();
  private hoverScroll: string | null = null;

  begin(ctx: CanvasRenderingContext2D, W: number, H: number, time: number): void {
    this.ctx = ctx; this.W = W; this.H = H; this.time = time;
    this.buttons.length = 0; this.ox = 0; this.oy = 0; this.sc = 1; this.clips.length = 0; this.enabled = true;
    this.hoverScroll = null;
  }
  end(): void { this.taps.length = 0; this.wheel = 0; }

  // ---- 输入（由 App 调用） ----
  pointerDown(x: number, y: number): void {
    this.pointer = { x, y, down: true };
    this.drag = { id: null, lastY: y, startX: x, startY: y, moved: false, active: true };
  }
  pointerMove(x: number, y: number): void {
    this.pointer.x = x; this.pointer.y = y;
    if (!this.drag.active) return;
    if (Math.abs(y - this.drag.startY) > 8 || Math.abs(x - this.drag.startX) > 8) this.drag.moved = true;
  }
  pointerUp(x: number, y: number): void {
    this.pointer = { x, y, down: false };
    if (this.drag.active && !this.drag.moved) this.taps.push({ x, y });
    this.drag.active = false;
  }
  wheelBy(dy: number): void { this.wheel += dy; }

  // ---- 命中 ----
  private inClips(sx: number, sy: number): boolean {
    for (const c of this.clips) if (sx < c.x || sx > c.x + c.w || sy < c.y || sy > c.y + c.h) return false;
    return true;
  }
  /** 本帧是否有点击落在矩形内（局部坐标），命中即消耗 */
  tapIn(x: number, y: number, w: number, h: number): boolean {
    if (!this.enabled) return false;
    for (let i = 0; i < this.taps.length; i++) {
      const t = this.taps[i];
      const lx = (t.x - this.ox) / this.sc, ly = (t.y - this.oy) / this.sc;
      if (lx >= x && lx <= x + w && ly >= y && ly <= y + h && this.inClips(t.x, t.y)) { this.taps.splice(i, 1); return true; }
    }
    return false;
  }
  pressed(x: number, y: number, w: number, h: number): boolean {
    if (!this.enabled || !this.pointer.down || this.drag.moved) return false;
    const lx = (this.pointer.x - this.ox) / this.sc, ly = (this.pointer.y - this.oy) / this.sc;
    return lx >= x && lx <= x + w && ly >= y && ly <= y + h && this.inClips(this.pointer.x, this.pointer.y);
  }

  // ---- 基础绘制 ----
  rect(x: number, y: number, w: number, h: number, fill: string): void { this.ctx.fillStyle = fill; this.ctx.fillRect(x, y, w, h); }
  rrect(x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 1): void {
    const c = this.ctx;
    if (fill && stroke === C.line) { // 旧界面里的"纸面板/纸卡片"统一换成木框纸面与带厚度的纸卡
      const pen = new Pen(c);
      if (fill.startsWith('rgba(244,236,216')) { paperPanel(pen, x, y, w, h, Math.max(r, 12)); return; }
      if (fill === '#fffaf0' || fill.startsWith('rgba(255,250,240')) {
        pen.rect(x + 1, y + 2.6, w, h, r, 'rgba(60,40,20,0.22)'); pen.rect(x, y, w, h, r, pen.vgrad(y, h, '#fffbef', '#f1e6c8'), INK, 1.8); pen.seg(x + r, y + 2.4, x + w - r, y + 2.4, 'rgba(255,255,255,0.8)', 1.2); return;
      }
    }
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  text(s: string, x: number, y: number, o: { size?: number; color?: string; align?: 'left' | 'center' | 'right'; bold?: boolean; base?: 'top' | 'middle' | 'alphabetic'; max?: number } = {}): void {
    const c = this.ctx;
    const size = o.size ?? 14;
    c.font = `${o.bold ? 'bold ' : ''}${size}px ${FONT}`;
    c.fillStyle = o.color ?? C.ink;
    c.textAlign = o.align ?? 'left';
    c.textBaseline = o.base ?? 'top';
    if (o.max) c.fillText(this.fit(s, o.max, size, o.bold), x, y); else c.fillText(s, x, y);
  }
  measure(s: string, size: number, bold = false): number {
    this.ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    return this.ctx.measureText(s).width;
  }
  fit(s: string, max: number, size: number, bold = false): string {
    if (this.measure(s, size, bold) <= max) return s;
    let t = s;
    while (t.length > 1 && this.measure(t + '…', size, bold) > max) t = t.slice(0, -1);
    return t + '…';
  }
  wrap(s: string, w: number, size: number, bold = false): string[] {
    const key = `${size}|${bold ? 1 : 0}|${w}|${s}`;
    const hit = this.wrapCache.get(key);
    if (hit) return hit;
    const out: string[] = [];
    for (const para of s.split('\n')) {
      let line = '';
      for (const ch of para) {
        const t = line + ch;
        if (line && this.measure(t, size, bold) > w && !'，。、；：！？）」』”’,.!?;:)'.includes(ch)) { out.push(line); line = ch; } else line = t;
      }
      out.push(line);
    }
    if (this.wrapCache.size > 400) this.wrapCache.clear();
    this.wrapCache.set(key, out);
    return out;
  }
  /** 画多行文字，返回占用高度 */
  para(s: string, x: number, y: number, w: number, o: { size?: number; color?: string; lh?: number; bold?: boolean; align?: 'left' | 'center' } = {}): number {
    const size = o.size ?? 14, lh = o.lh ?? Math.round(size * 1.5);
    const lines = this.wrap(s, w, size, o.bold);
    lines.forEach((l, i) => this.text(l, o.align === 'center' ? x + w / 2 : x, y + i * lh, { size, color: o.color, bold: o.bold, align: o.align === 'center' ? 'center' : 'left' }));
    return lines.length * lh;
  }
  paraHeight(s: string, w: number, size = 14, lh?: number, bold = false): number {
    return this.wrap(s, w, size, bold).length * (lh ?? Math.round(size * 1.5));
  }

  // ---- 控件 ----
  button(id: string, label: string, x: number, y: number, w: number, h: number, st: BtnStyle = {}): boolean {
    const dis = !!st.disabled;
    const down = !dis && this.pressed(x, y, w, h);
    const fill = dis ? '#cfc6b0' : st.fill ?? C.green;
    const rad = st.radius ?? 9, off = down ? 2 : 0;
    if (fill !== 'transparent') {
      // 有厚度的按钮：底座(暗) + 面板(渐变) + 描边 + 顶部高光
      this.rrect(x, y + 3, w, h - 1, rad, soft(tone(fill.startsWith('#') ? fill : '#7a6a50', -0.34)), INK, 1.4);
      const g = this.ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, soft(fill.startsWith('#') ? tone(fill, 0.1) : fill)); g.addColorStop(1, soft(fill));
      this.rrect(x, y + off, w, h - 3, rad, g as unknown as string, INK, 1.4);
      if (!dis) { this.ctx.strokeStyle = 'rgba(255,255,255,0.18)'; this.ctx.lineWidth = 1.2; this.ctx.beginPath(); this.ctx.moveTo(x + rad, y + off + 3.2); this.ctx.lineTo(x + w - rad, y + off + 3.2); this.ctx.stroke(); }
    }
    const size = st.size ?? 15;
    // 面板高 h-3（底下 3px 是厚度）；中文字形在 middle 基线上偏上，补 0.08×字号
    const mid = y + off + (h - 3) / 2 + size * 0.08 + (st.sub ? 3 : 0);
    const tcol = dis ? '#8a8270' : st.text ?? '#fff';
    if (st.sub) {
      this.text(label, x + w / 2, mid - size * 0.5 - 1, { size, color: tcol, align: 'center', base: 'middle', bold: st.bold ?? true, max: w - 8 });
      this.text(st.sub, x + w / 2, mid + size * 0.55 + 1, { size: Math.max(10, size - 4), color: dis ? '#8a8270' : st.text ?? '#ffffffdd', align: 'center', base: 'middle', max: w - 8 });
    } else {
      this.text(label, x + w / 2, mid, { size, color: tcol, align: 'center', base: 'middle', bold: st.bold ?? true, max: w - 8 });
    }
    if (this.inClips(x * this.sc + this.ox + w * this.sc / 2, y * this.sc + this.oy + h * this.sc / 2)) this.buttons.push({ id, label, x: x * this.sc + this.ox, y: y * this.sc + this.oy, w: w * this.sc, h: h * this.sc });
    return !dis && !st.inert && this.tapIn(x, y, w, h);
  }
  /** 只登记一块可点区域（自绘内容） */
  hit(id: string, label: string, x: number, y: number, w: number, h: number): boolean {
    if (this.inClips(x * this.sc + this.ox + w * this.sc / 2, y * this.sc + this.oy + h * this.sc / 2)) this.buttons.push({ id, label, x: x * this.sc + this.ox, y: y * this.sc + this.oy, w: w * this.sc, h: h * this.sc });
    return this.tapIn(x, y, w, h);
  }
  bar(x: number, y: number, w: number, h: number, v: number, fill: string, back = '#d8cdb0'): void {
    this.rrect(x, y, w, h, h / 2, back);
    if (v > 0) this.rrect(x, y, Math.max(h, w * Math.min(1, v)), h, h / 2, fill);
  }

  // ---- 滚动区 ----
  scrollArea(id: string, x: number, y: number, w: number, h: number, contentH: number, draw: () => void, fade?: string): void {
    const ctx = this.ctx;
    let s = this.scrolls.get(id);
    if (!s) { s = { y: 0, v: 0, max: 0 }; this.scrolls.set(id, s); }
    s.max = Math.max(0, contentH - h);
    const sx = x + this.ox, sy = y + this.oy;
    const inside = (px: number, py: number) => px >= sx && px <= sx + w && py >= sy && py <= sy + h;
    // 拖动
    if (this.enabled && this.drag.active && this.pointer.down && (this.drag.id === id || (this.drag.id === null && inside(this.drag.startX, this.drag.startY)))) {
      if (this.drag.moved) {
        if (this.drag.id === null) { this.drag.id = id; this.drag.lastY = this.pointer.y; }
        const dy = this.pointer.y - this.drag.lastY;
        s.y -= dy; s.v = -dy; this.drag.lastY = this.pointer.y;
      }
    } else if (Math.abs(s.v) > 0.3) { s.y += s.v; s.v *= 0.92; } else s.v = 0;
    if (this.enabled && this.wheel && inside(this.pointer.x, this.pointer.y)) s.y += this.wheel * 0.6;
    s.y = Math.max(0, Math.min(s.max, s.y));
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(0, -s.y);
    this.clips.push({ x: sx, y: sy, w, h });
    const oy = this.oy; this.oy -= s.y;
    draw();
    this.oy = oy;
    this.clips.pop();
    ctx.restore();
    if (s.max > 0 && fade && s.y < s.max - 2) {
      const g = ctx.createLinearGradient(0, y + h - 22, 0, y + h); g.addColorStop(0, fade + '00'); g.addColorStop(1, fade + 'f2');
      ctx.fillStyle = g; ctx.fillRect(x, y + h - 22, w, 22);
      ctx.fillStyle = 'rgba(70,48,42,0.5)'; ctx.beginPath(); ctx.moveTo(x + w / 2 - 6, y + h - 9); ctx.lineTo(x + w / 2 + 6, y + h - 9); ctx.lineTo(x + w / 2, y + h - 3); ctx.fill();
    }
    if (s.max > 0) {
      const th = Math.max(24, h * h / contentH);
      this.rrect(x + w - 4, y + (h - th) * (s.y / s.max), 3, th, 1.5, 'rgba(60,45,30,0.3)');
    }
  }
  resetScroll(id: string): void { this.scrolls.delete(id); }
  getScroll(id: string): number { return this.scrolls.get(id)?.y ?? 0; }
  dragging(): boolean { return this.drag.active && this.drag.moved; }
}
