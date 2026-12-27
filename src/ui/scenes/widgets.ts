// 界面部件：木、纸、布。所有部件都走 gfx/pen 的同一套描边与明暗（见 docs/art.md）。
import type { App } from '../app';
import { INK, Pen, tone } from '../gfx/pen';
import { GOLD, RED, WOOD } from '../gfx/palette';
import type { Ui } from '../ui';

export const PAPER = { hi: '#fbf3dc', mid: '#f1e5c4', lo: '#e2d3ac' };

/** 纸面板：深色描边 + 木框 + 米色纸心 + 顶部高光。 */
export function paperPanel(p: Pen, x: number, y: number, w: number, h: number, r = 14, frame = true): void {
  p.rect(x + 1.5, y + 4, w, h, r, 'rgba(36,24,14,0.28)');
  if (frame) {
    p.rect(x, y, w, h, r, p.vgrad(y, h, WOOD.hi, WOOD.mid, WOOD.lo), INK, 2.6);
    p.rect(x + 4, y + 4, w - 8, h - 8, Math.max(2, r - 4), p.vgrad(y + 4, h - 8, PAPER.hi, PAPER.mid, PAPER.lo), INK, 1.8);
    p.seg(x + r, y + 6.4, x + w - r, y + 6.4, 'rgba(255,255,255,0.7)', 1.4);
  } else {
    p.rect(x, y, w, h, r, p.vgrad(y, h, PAPER.hi, PAPER.mid, PAPER.lo), INK, 2.2);
    p.seg(x + r, y + 2.6, x + w - r, y + 2.6, 'rgba(255,255,255,0.7)', 1.4);
  }
}
/** 木牌（顶栏/导航条底）。 */
export function woodBar(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, 0, p.vgrad(y, h, '#c88a54', WOOD.mid, '#7c4a2a'));
  p.seg(x, y + 2.5, x + w, y + 2.5, 'rgba(255,230,190,0.55)', 2);
  for (let i = 0; i < Math.round(w / 90); i++) p.seg(x + 20 + i * 90, y + h * 0.35, x + 70 + i * 90, y + h * 0.4, 'rgba(70,40,20,0.22)', 1.4);
  p.seg(x, y + h - 1, x + w, y + h - 1, INK, 2.4);
}
/** 小药丸：图标位 + 数字 */
export function pill(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, h / 2, p.vgrad(y, h, '#fff6dc', '#ead9ac'), INK, 2);
  p.seg(x + h / 2, y + 3, x + w - h / 2, y + 3, 'rgba(255,255,255,0.8)', 1.2);
}
/** 名牌：只在选中时显示。尖角指向下方的建筑。 */
export function drawPlaque(p: Pen, cx: number, cy: number, text: string): void {
  const w = p.measure(text, 12, 900) + 24, h = 22;
  const x = cx - w / 2, y = cy - h / 2;
  p.rect(x + 1, y + 3, w, h, 9, 'rgba(36,24,14,0.3)');
  p.path(`M${cx - 6} ${y + h - 1} L${cx} ${y + h + 6} L${cx + 6} ${y + h - 1} Z`, '#ead9ac', INK, 2);
  p.rect(x, y, w, h, 9, p.vgrad(y, h, '#fff6dc', '#e8d6a6'), INK, 2.2);
  p.rect(cx - 5.5, y + h - 3, 11, 5, 0, '#ead9ac');
  p.text(text, cx, y + h / 2 + 0.5, 12, INK, undefined, 0, 'center', 900);
}
/** 小镇右上角的"建造"按钮：木牌 + 锤子，按下时下沉；建造状态下高亮。 */
export function drawBuildButton(app: App, ui: Ui, x: number, y: number, active: boolean): boolean {
  const p = new Pen(ui.ctx), w = 50, h = 54;
  const down = ui.pressed(x, y, w, h);
  const dy = down ? 2 : 0;
  p.rect(x, y + 4, w, h - 4, 12, tone(WOOD.lo, -0.2), INK, 2.4);
  p.rect(x, y + dy, w, h - 6, 12, active ? p.vgrad(y, h, GOLD.hi, GOLD.mid, GOLD.lo) : p.vgrad(y, h, '#e0a86c', WOOD.mid, '#8c5430'), INK, 2.6);
  p.seg(x + 10, y + dy + 4, x + w - 10, y + dy + 4, 'rgba(255,255,255,0.6)', 1.6);
  p.at(x + w / 2, y + dy + 22, 1, () => { // 锤
    p.c.rotate(-0.6);
    p.seg(0, 11, 0, -9, INK, 6); p.seg(0, 11, 0, -9, '#d9a066', 3.2);
    p.rect(-8, -14, 16, 9, 2.4, p.vgrad(-14, 9, '#cfd5da', '#7f8890'), INK, 2);
  });
  p.text('建造', x + w / 2, y + dy + h - 14, 11.5, '#fff6dc', INK, 3, 'center', 900);
  return ui.hit('town:build', '建造', x, y, w, h);
}

/** 弹层标题牌：压在面板上沿的木牌，两端有布结。 */
export function titleTag(p: Pen, cx: number, y: number, text: string, maxW: number): void {
  const w = Math.min(maxW, p.measure(text, 17, 900) + 64), h = 34, x = cx - w / 2;
  p.rect(x + 1.5, y + 3.5, w, h, 12, 'rgba(36,24,14,0.3)');
  p.rect(x, y, w, h, 12, p.vgrad(y, h, '#e8b478', WOOD.mid, '#8a5230'), INK, 2.6);
  p.seg(x + 12, y + 5, x + w - 12, y + 5, 'rgba(255,235,200,0.6)', 1.6);
  for (const sx of [x + 9, x + w - 9]) p.circle(sx, y + h / 2, 2.6, '#c8b8a0', INK, 1.3);
  p.text(text, cx, y + h / 2 + 1, 17, '#fff6dc', INK, 3.6, 'center', 900);
}
/** 圆形关闭钮 */
export function closeKnob(ui: Ui, id: string, x: number, y: number, r = 15): boolean {
  const p = new Pen(ui.ctx), down = ui.pressed(x - r, y - r, r * 2, r * 2), dy = down ? 1.5 : 0;
  p.circle(x, y + 2.4, r, tone(RED.lo, -0.2), INK, 2); p.circle(x, y + dy, r, p.vgrad(y - r, r * 2, '#ff8a70', RED.mid, RED.lo), INK, 2.2);
  p.seg(x - 5, y - 5 + dy, x + 5, y + 5 + dy, '#fff6dc', 3); p.seg(x + 5, y - 5 + dy, x - 5, y + 5 + dy, '#fff6dc', 3);
  return ui.hit(id, '×', x - r, y - r, r * 2, r * 2);
}
