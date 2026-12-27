import { canChoose, needText } from '../../core/effects';
import type { Choice, StoryDef } from '../../core/story';
import type { App } from '../app';
import { LW } from '../app';
import { RESIDENTS } from '../../core/data/residents';
import { drawFigure, drawPortraitCard } from '../gfx/people';
import { hasFull, preload } from '../gfx/portraits';
import { INK, Pen } from '../gfx/pen';
import { C, type Ui } from '../ui';
import { paperPanel, titleTag } from './widgets';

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
  const pen = new Pen(ui.ctx);
  ui.rect(0, 0, LW, app.LH, 'rgba(24,16,10,0.64)');
  const cw = app.wide ? 560 : 350, cx = (LW - cw) / 2;
  const top = app.safeTop + 48, maxH = app.LH - top - app.safeBottom - 24;
  const inner = cw - 40;
  const last = v.page >= v.pages.length - 1;
  const showChoices = v.result === null && last;
  const text = v.result !== null ? v.result : v.pages[v.page];
  const choices = v.choices ? v.choices() : v.def.choices;
  // 内容高度
  const textH = ui.paraHeight(text, inner, 15, 24);
  let choicesH = 0;
  if (showChoices) for (const c of choices) choicesH += choiceHeight(ui, c, inner) + 8;
  const bodyH = textH + 14 + (showChoices ? choicesH : 46);
  const cardH = Math.min(maxH, 52 + bodyH + 10);
  const cy = Math.max(top, (app.LH - cardH) / 2 - 10);
  // 讲话的人：事件 id 里带居民 id，或这页开头提到名字。有立绘就让人站在卡片后面探出半身；没有就在角上放一张头像。
  const head = (text || '').slice(0, 40);
  const who = RESIDENTS.find((q) => v.def.id.includes(q.id)) ?? RESIDENTS.find((q) => st.residents[q.id]?.present && head.includes(q.name));
  if (who) preload(who.id);
  const avail = cy - app.safeTop - 6;
  const standing = !!who && hasFull(who.id) && avail >= 80;
  if (standing) {
    const vis = Math.min(190, avail), FH = Math.min(330, vis * 2.3), feet = cy - vis + FH;
    pen.oval(cx + 76, cy + 4, 70, 9, 'rgba(60,40,24,0.25)');
    drawFigure(pen, who!.id, cx + 76, feet, FH, { pose: 'idle', t: app.t, dir: 1, expr: v.result !== null ? 'smile' : 'calm', seed: 2 });
  }
  paperPanel(pen, cx, cy, cw, cardH, 18);
  titleTag(pen, LW / 2, cy - 14, v.def.title, cw - 90);
  if (who && !standing) drawPortraitCard(pen, who.id, cx + 12, cy - 30, 54);
  if (standing) pen.text(who!.name, cx + 76, cy + 20, 12, INK, undefined, 0, 'center', 900);
  if (v.pages.length > 1 && v.result === null) pen.text(`${v.page + 1}/${v.pages.length}`, cx + cw - 20, cy + 22, 11, C.ink3, undefined, 0, 'right', 700);
  const bx = cx + 20, by = cy + (standing ? 40 : who ? 40 : 34), bh = cardH - (who ? 50 : 44);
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
  { const pn = new Pen(ui.ctx), dy = down ? 1.5 : 0; pn.rect(x, y + 3, w, h - 1, 11, ok ? '#8aa870' : '#b8ae96', INK, 1.8); pn.rect(x, y + dy, w, h - 3, 11, ok ? pn.vgrad(y, h, '#fffdf2', '#eadfbc') : '#e0d8c4', INK, 1.8); }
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
