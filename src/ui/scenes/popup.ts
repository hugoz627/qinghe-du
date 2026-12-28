import type { App } from '../app';
import { LW } from '../app';
import { Pen } from '../gfx/pen';
import { C, type Ui } from '../ui';
import { closeKnob, paperPanel, titleTag } from './widgets';

export interface Popup {
  title: string;
  /** 绘制内容；(x,y) 是内容区左上角，w 为内容宽；返回内容高度 */
  draw: (ui: Ui, x: number, y: number, w: number, close: () => void) => number;
  contentH?: number;
  /** 底部固定按钮区高度 */
  footer?: (ui: Ui, x: number, y: number, w: number, close: () => void) => void;
  footerH?: number;
}

export function drawPopup(app: App, ui: Ui, p: Popup, idx: number): void {
  const pen = new Pen(ui.ctx);
  ui.rect(0, 0, LW, app.LH, 'rgba(24,16,10,0.58)');
  const cw = app.wide ? 540 : 358, cx = (LW - cw) / 2;
  const top = app.safeTop + 52;
  const maxH = app.LH - top - app.safeBottom - 20;
  const footerH = p.footerH ?? 0;
  const ch = Math.min(maxH, (p.contentH ?? 200) + 60 + footerH + 12);
  const cy = Math.max(top, (app.LH - ch) / 2 - 8);
  paperPanel(pen, cx, cy, cw, ch, 18);
  titleTag(pen, LW / 2, cy - 14, p.title, cw - 90);
  if (closeKnob(ui, 'popup:close' + idx, cx + cw - 10, cy + 6)) app.closePopup();
  const close = () => app.closePopup();
  const bx = cx + 18, by = cy + 34, bw = cw - 36, bh = ch - 44 - footerH;
  ui.scrollArea('popup' + idx + p.title, bx - 4, by, bw + 8, bh, (p.contentH ?? bh) + 4, () => {
    p.contentH = p.draw(ui, bx, by, bw, close);
  }, '#f1e5c4');
  if (p.footer) p.footer(ui, bx, cy + ch - footerH - 8, bw, close);
}

export function confirmPopup(app: App, title: string, text: string, yesLabel: string, onYes: () => void): void {
  app.openPopup({
    title,
    draw: (ui, x, y, w, close) => {
      let h = ui.para(text, x, y, w, { size: 14, lh: 22 }) + 14;
      if (ui.button('confirm:no', '再想想', x, y + h, (w - 10) / 2, 40, { fill: C.ink3 })) close();
      if (ui.button('confirm:yes', yesLabel, x + (w - 10) / 2 + 10, y + h, (w - 10) / 2, 40, { fill: C.red })) { close(); onYes(); }
      h += 40;
      return h;
    },
  });
}
export function infoPopup(app: App, title: string, text: string): void {
  app.openPopup({
    title,
    draw: (ui, x, y, w, close) => {
      let h = ui.para(text, x, y, w, { size: 14, lh: 22 }) + 14;
      if (ui.button('info:ok', '好', x, y + h, w, 40, { fill: C.green })) close();
      h += 40;
      return h;
    },
  });
}
