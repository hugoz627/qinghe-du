import { canChoose, needText } from '../../core/effects';
import type { Choice, StoryDef } from '../../core/story';
import type { App } from '../app';
import { LW } from '../app';
import { RESIDENTS } from '../../core/data/residents';
import { drawFigure, drawPortraitCard } from '../gfx/people';
import { hasFull, preload } from '../gfx/portraits';
import { blit, sprite } from '../gfx/cache';
import { drawLocationScene, locationFor } from '../gfx/scenes';
import { bgState, drawBgCover, drawFest, sceneryVersion } from '../gfx/scenery';
import { townEnv } from './town';
import { INK, Pen } from '../gfx/pen';
import { C, type Ui } from '../ui';
import { drawPlaque, paperPanel, titleTag } from './widgets';
import { fireworks, glow, lanternString } from '../gfx/festival';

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
  const pen = new Pen(ui.ctx), px = app.scale * app.dpr;
  const cw = app.wide ? 560 : 350, cx = (LW - cw) / 2;
  const inner = cw - 40;
  const last = v.page >= v.pages.length - 1;
  const showChoices = v.result === null && last;
  const text = v.result !== null ? v.result : v.pages[v.page];
  const choices = v.choices ? v.choices() : v.def.choices;
  // 讲话的人：事件 id 里带居民 id，或这页开头提到名字
  const head = (text || '').slice(0, 40);
  const who = RESIDENTS.find((q) => v.def.id.includes(q.id)) ?? RESIDENTS.find((q) => st.residents[q.id]?.present && head.includes(q.name));
  if (who) preload(who.id);
  // 背景：对应地点的场景（没有说话人又猜不出地点时，退回压暗的界面）
  const festNight = app.spring;     // 春节：夜里的街（靛蓝的天 + 暖光 + 灯笼 + 烟花），不是一层灰
  const loc = locationFor(who?.id, v.def.title, v.pages.join('')) ?? (festNight ? 'street' : null);
  if (loc) {
    const bs = bgState(loc);
    if (bs === 'ready' && drawBgCover(ui.ctx, loc, 0, 0, LW, app.LH, 0.5, app.wide ? 0.4 : 0.5)) {
      if (festNight) {
        // 天色压成深靛蓝（上浓下淡，人和近处保持原色），再点上灯笼的暖光
        const c = ui.ctx, g = c.createLinearGradient(0, 0, 0, app.LH); g.addColorStop(0, 'rgba(16,22,110,0.5)'); g.addColorStop(0.5, 'rgba(34,40,130,0.12)'); g.addColorStop(1, 'rgba(255,150,70,0.1)');
        c.fillStyle = g; c.fillRect(0, 0, LW, app.LH);
        const fp = new Pen(c); lanternString(fp, -6, LW + 6, 36 + app.safeTop, app.t, Math.max(6, Math.round(LW / 60)));
        for (const [gx, gy] of [[LW * 0.12, app.LH * 0.55], [LW * 0.88, app.LH * 0.5], [LW * 0.5, app.LH * 0.42]]) glow(fp, gx, gy, 70, 0.22 + 0.04 * Math.sin(app.t * 3 + gx));
        for (const sx of [-1, 1]) { const lx = sx < 0 ? 26 : LW - 26, ly = 78 + app.safeTop; glow(fp, lx, ly + 16, 46, 0.5); drawFest(fp, 'lantern', lx, ly, 2.0 + Math.sin(app.t * 1.6 + sx) * 0.03); }
        fireworks(fp, 20, LW - 20, 56 + app.safeTop, app.LH * 0.34, app.t, 3);
      } else ui.rect(0, 0, LW, app.LH, 'rgba(20,14,8,0.06)');
    }
    else if (bs === 'loading') ui.rect(0, 0, LW, app.LH, '#2c3a30');
    else {     // 这个地点没有手绘背景：退回代码画的场景
      const env = townEnv(app);
      const spr = sprite(`story:${loc}:${env.season}:${env.festive}:${env.moon ? 1 : 0}:${Math.round(LW)}x${Math.round(app.LH)}:${sceneryVersion()}`, LW, app.LH, 0, 0, px, (pp) => drawLocationScene(pp, loc, LW, app.LH, env));
      if (spr.canvas) blit(ui.ctx, spr, 0, 0); else ui.rect(0, 0, LW, app.LH, '#3a4a38');
      ui.rect(0, 0, LW, app.LH, 'rgba(20,14,8,0.12)');
    }
  } else ui.rect(0, 0, LW, app.LH, 'rgba(24,16,10,0.64)');
  const textH = ui.paraHeight(text, inner, 15, 24);
  let choicesH = 0;
  if (showChoices) for (const c of choices) choicesH += choiceHeight(ui, c, inner) + 8;
  const bodyH = textH + 14 + (showChoices ? choicesH : 46);
  const top = app.safeTop + 48, maxH = app.LH - top - app.safeBottom - 24;
  const cardH = Math.min(loc && who ? maxH * 0.55 : maxH, 52 + bodyH + 10);
  // 有场景、有说话人：卡片贴下沿，人物站在左边占半屏高；否则卡片居中
  const cy = loc && who ? app.LH - app.safeBottom - cardH - 16 : Math.max(top, (app.LH - cardH) / 2 - 10);
  const avail = cy + 40 - app.safeTop - 10;
  const big = !!who && hasFull(who.id) && avail >= 150;
  const fillFig = loc && who;
  if (who && (big || fillFig)) {
    const FHt = Math.min(app.LH * 0.52, 460, avail), feet = cy + 40, fx = Math.max(FHt * 0.3, Math.min(cx + 80, LW - FHt * 0.3));
    if (FHt >= 120) {
      pen.oval(fx, feet - 2, FHt * 0.26, FHt * 0.04, 'rgba(40,28,16,0.28)');
      drawFigure(pen, who.id, fx, feet, FHt, { pose: 'idle', t: app.t, dir: 1, expr: v.result !== null ? 'smile' : 'calm', seed: 2 });
    }
  }
  const standing = !!who && fillFig && avail >= 120;
  paperPanel(pen, cx, cy, cw, cardH, 18);
  titleTag(pen, LW / 2, cy - 14, v.def.title, cw - 90);
  if (who && !standing) drawPortraitCard(pen, who.id, cx + 12, cy - 30, 54);
  if (standing) drawPlaque(pen, Math.max(60, Math.min(cx + 80, LW - 60)), cy - 2, who!.name);
  if (v.pages.length > 1 && v.result === null) pen.text(`${v.page + 1}/${v.pages.length}`, cx + cw - 20, cy + 22, 11, C.ink3, undefined, 0, 'right', 700);
  const bx = cx + 20, by = cy + 36, bh = cardH - 46;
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
  }, '#f1e5c4');
}

function choiceHeight(ui: Ui, c: Choice, w: number): number {
  const hint = (c.hint ?? '') + (c.need ? '需要：.' : '');
  const hh = hint ? ui.paraHeight(hint, w - 20, 12, 17) + 4 : 0;
  return 18 + 22 + hh;
}
function choiceButton(ui: Ui, id: string, label: string, hint: string, x: number, y: number, w: number, h: number, ok: boolean): boolean {
  const down = ok && ui.pressed(x, y, w, h);
  const pn = new Pen(ui.ctx), dy = down ? 1.5 : 0;
  pn.rect(x, y + 3, w, h - 1, 11, ok ? '#8aa870' : '#b8ae96', INK, 1.5);
  pn.rect(x, y + dy, w, h - 3, 11, ok ? pn.vgrad(y, h, '#fffdf2', '#eadfbc') : '#e0d8c4', INK, 1.5);
  // 文字在面板里水平、垂直居中（面板高 h-3；中文字形在 middle 基线上偏上，补一点）；有提示就两行一起居中
  const lines = hint ? ui.wrap(hint, w - 24, 12) : [];
  const total = 17 + (lines.length ? 4 + lines.length * 17 : 0), top = y + dy + (h - 3 - total) / 2;
  ui.text(label, x + w / 2, top + 8.5 + 1.4, { size: 15, bold: true, color: ok ? C.greenD : C.ink3, align: 'center', base: 'middle', max: w - 24 });
  lines.forEach((ln, i) => ui.text(ln, x + w / 2, top + 17 + 4 + i * 17 + 8.5, { size: 12, color: ok ? C.ink2 : C.ink3, align: 'center', base: 'middle' }));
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
