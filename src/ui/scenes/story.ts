import { canChoose, needText } from '../../core/effects';
import type { Choice, StoryDef } from '../../core/story';
import type { App } from '../app';
import { LW } from '../app';
import { C, type Ui } from '../ui';

export interface StoryView {
  def: StoryDef;
  pages: string[];
  page: number;
  result: string | null;
  chosen: string | null;
  resolve: (choiceId: string) => string;
  onClose?: () => void;
  skipResult?: boolean;
  /** 动态选项（小玩法用），不传则用 def.choices */
  choices?: () => Choice[];
}

export function drawStoryModal(app: App, ui: Ui, v: StoryView): void {
  const st = app.session!.state;
  ui.rect(0, 0, LW, app.LH, 'rgba(30,22,14,0.62)');
  const cw = 350, cx = (LW - cw) / 2;
  const top = app.safeTop + 36, maxH = app.LH - top - app.safeBottom - 24;
  const inner = cw - 36;
  const last = v.page >= v.pages.length - 1;
  const showChoices = v.result === null && last;
  const text = v.result !== null ? v.result : v.pages[v.page];
  const choices = v.choices ? v.choices() : v.def.choices;
  // 内容高度
  const textH = ui.paraHeight(text, inner, 15, 24);
  let choicesH = 0;
  if (showChoices) for (const c of choices) choicesH += choiceHeight(ui, c, inner) + 8;
  const bodyH = textH + 14 + (showChoices ? choicesH : 46);
  const cardH = Math.min(maxH, 60 + bodyH + 10);
  const cy = Math.max(top, (app.LH - cardH) / 2 - 10);
  ui.rrect(cx, cy, cw, cardH, 14, C.paper, C.ink2, 1.5);
  ui.rrect(cx, cy, cw, 44, 14, C.paper2); ui.rect(cx, cy + 30, cw, 14, C.paper2);
  ui.text(v.def.title, cx + cw / 2, cy + 22, { size: 17, bold: true, align: 'center', base: 'middle', color: C.ink });
  if (v.pages.length > 1 && v.result === null) ui.text(`${v.page + 1}/${v.pages.length}`, cx + cw - 14, cy + 22, { size: 11, color: C.ink3, align: 'right', base: 'middle' });
  const bx = cx + 18, by = cy + 54, bh = cardH - 64;
  const key = 'story';
  ui.resetScroll(key + v.page + (v.result ? 'r' : ''));
  ui.scrollArea(key + v.page + (v.result ? 'r' : ''), bx - 4, by, inner + 8, bh, bodyH + 6, () => {
    let y = by;
    y += ui.para(text, bx, y, inner, { size: 15, lh: 24 }) + 14;
    if (v.result !== null) {
      if (ui.button('story:close', '继续', bx, y, inner, 40, { fill: C.green })) close(app, v);
    } else if (!last) {
      if (ui.button('story:next', '继续', bx, y, inner, 40, { fill: C.green })) { v.page++; app.sfx('page'); }
    } else {
      for (const c of choices) {
        const h = choiceHeight(ui, c, inner);
        const ok = canChoose(st, c);
        const need = needText(c);
        const hint = (c.hint ?? '') + (need ? (c.hint ? '\n' : '') + need : '');
        if (choiceButton(ui, 'choice:' + c.id, c.label, hint, bx, y, inner, h, ok)) pick(app, v, c);
        y += h + 8;
      }
    }
  });
}

function choiceHeight(ui: Ui, c: Choice, w: number): number {
  const hint = (c.hint ?? '') + (c.need ? '需要：.' : '');
  const hh = hint ? ui.paraHeight(hint, w - 20, 12, 17) + 4 : 0;
  return 18 + 22 + hh;
}
function choiceButton(ui: Ui, id: string, label: string, hint: string, x: number, y: number, w: number, h: number, ok: boolean): boolean {
  const down = ok && ui.pressed(x, y, w, h);
  ui.rrect(x, y + (down ? 1 : 0), w, h, 10, ok ? '#fffaf0' : '#e0d8c4', ok ? C.green : C.line, ok ? 1.6 : 1);
  ui.text(label, x + 12, y + 10, { size: 15, bold: true, color: ok ? C.greenD : C.ink3, max: w - 24 });
  if (hint) ui.para(hint, x + 12, y + 33, w - 24, { size: 12, lh: 17, color: ok ? C.ink2 : C.ink3 });
  return ui.hit(id, label, x, y, w, h) && ok;
}
function pick(app: App, v: StoryView, c: Choice): void {
  try {
    const r = v.resolve(c.id);
    v.chosen = c.id;
    app.sfx('good');
    if (v.skipResult || !r) close(app, v);
    else v.result = r;
  } catch (e) {
    app.toast(e instanceof Error ? e.message : '这个选择现在做不了');
  }
}
function close(app: App, v: StoryView): void {
  app.story = null;
  app.sfx('page');
  v.onClose?.();
  app.touch();
}
