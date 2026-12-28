// 小镇下方（手机）/ 右侧（宽屏）的信息面板：选中建筑的小卡，或居民一览。
import { sceneryVersion } from '../gfx/scenery';
import { BUILDING_BY_ID } from '../../core/data/buildings';
import { RESIDENTS } from '../../core/data/residents';
import { postName, residentAt } from '../../core/residents';
import { activeAdjacency, openTownRows, tileRow } from '../../core/state';
import { dateOf } from '../../core/calendar';
import { isRipe } from '../../core/farm';
import type { App } from '../app';
import { blit, sprite } from '../gfx/cache';
import { drawBuildingStatic, SPRITE_BOX } from '../gfx/buildings';
import { INK, Pen } from '../gfx/pen';
import { GOLD } from '../gfx/palette';
import { drawPortraitCard } from '../gfx/people';
import { C, type Rect, type Ui } from '../ui';
import { openTile } from './town';
import { drawFestDoorCloseup } from '../gfx/scenery';
import { openResident } from './people';
import { paperPanel } from './widgets';

export function drawSidePanel(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state, c = ui.ctx, p = new Pen(c);
  const wide = app.wide;
  const px = r.x + (wide ? 4 : 6), py = r.y + (wide ? 8 : 4), pw = r.w - (wide ? 12 : 12), ph = r.h - (wide ? 16 : 8);
  paperPanel(p, px, py, pw, ph, 16);
  const ix = px + 14, iw = pw - 28;
  let y = py + 14;
  const i = app.sel.tile;
  const b = i >= 0 ? st.buildings[i] : null;
  const rows = openTownRows(st);
  if (i >= 0 && tileRow(i) < rows) {
    if (b) {
      const def = BUILDING_BY_ID[b.id];
      const season = dateOf(st.day).season;
      const spr = sprite(`b:${b.id}:${b.level}:${season}:false`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, app.scale * app.dpr * 0.8, (pp) => drawBuildingStatic(pp, b.id, { L: b.level, season, festive: false }));
      p.rect(ix, y, 86, 70, 12, p.vgrad(y, 70, '#dff0e0', '#b8d8a4'), INK, 2);
      c.save(); c.beginPath(); c.rect(ix + 1, y + 1, 84, 68); c.clip();
      if (!(app.spring && drawFestDoorCloseup(c, b.id, b.level, ix + 1, y + 1, 84, 68, app.scale * app.dpr))) blit(c, spr, ix + 43, y + 62, 0.56);
      c.restore();
      p.text(def.name, ix + 98, y + 12, 18, INK, undefined, 0, 'left', 900);
      // 等级：五格小牌
      for (let k = 0; k < 5; k++) p.rect(ix + 98 + k * 17, y + 28, 14, 9, 3, k < b.level ? p.vgrad(y + 28, 9, GOLD.hi, GOLD.mid) : '#d8ccae', INK, 1.6);
      p.text(b.level ? `${b.level} 级` : '残垣', ix + 98 + 5 * 17 + 6, y + 33, 11, C.ink2, undefined, 0, 'left', 800);
      const hs = residentAt(st, b.id);
      if (def.post) p.text(hs ? '坐镇：' + (RESIDENTS.find((q) => q.id === hs)?.name ?? '') : '无人坐镇', ix + 98, y + 52, 12, hs ? C.greenD : C.red, undefined, 0, 'left', 800);
      y += 76;
      y += ui.para(b.level === 0 ? '一片废墟，修一修还能用。' : def.desc, ix, y, iw, { size: 12, lh: 16, color: C.ink2 }) + 2;
      for (const t of activeAdjacency(st, i).slice(0, 2)) y += ui.para('· ' + t, ix, y, iw, { size: 11.5, lh: 16, color: C.greenD });
      const bh = wide ? 40 : 34, by = py + ph - bh - 12;
      if (ui.button('town:detail', b.level ? '升级 · 配方 · 坐镇' : '修复', ix, by, iw, bh, { fill: C.green, size: 15 })) openTile(app, i);
    } else {
      p.text('空地', ix, y + 10, 18, INK, undefined, 0, 'left', 900);
      y += 30;
      y += ui.para('这里可以盖房子。点下面的按钮，挑一样建。', ix, y, iw, { size: 12.5, lh: 18, color: C.ink2 });
      if (ui.button('town:detail', '在此建造', ix, py + ph - 54, iw, 40, { fill: C.green, size: 15 })) openTile(app, i);
    }
    if (ui.button('town:desel', '收起', px + pw - 62, py + 8, 50, 22, { fill: C.ink3, size: 11 })) app.sel.tile = -1;
    return;
  }
  // 居民一览
  p.text('渡口人家', ix, y + 9, 15, INK, undefined, 0, 'left', 900);
  p.text(app.buildMode ? '点空地选建造位置' : '点建筑看详情 · 右上角「建造」', px + pw - 14, y + 9, 10.5, C.ink3, undefined, 0, 'right', 700);
  y += 26;
  const folks = RESIDENTS.filter((q) => st.residents[q.id].present);
  if (wide) {
    const cols = 2, cw = (iw - 8) / cols, chH = 76;
    folks.forEach((q, k) => {
      const x = ix + (k % cols) * (cw + 8), yy = y + Math.floor(k / cols) * (chH + 8);
      if (yy + chH > py + ph - 6) return;
      const rs = st.residents[q.id];
      p.rect(x, yy, cw, chH, 12, p.vgrad(yy, chH, '#fff8e4', '#eadcb4'), INK, 2);
      drawPortraitCard(p, q.id, x + 8, yy + 11, 56, undefined, app.t);
      p.text(q.name, x + 74, yy + 24, 15, INK, undefined, 0, 'left', 900);
      p.text(rs.post ? postName(rs.post) : '歇着', x + 74, yy + 46, 12, rs.post ? C.greenD : C.ink3, undefined, 0, 'left', 700);
      p.text(`${q.title} · ${rs.level} 级`, x + 74, yy + 62, 10.5, C.ink3, undefined, 0, 'left', 600);
      if (ui.hit('res:' + q.id, q.name, x, yy, cw, chH)) { app.sfx('tap'); openResident(app, q.id); }
    });
    todoChips(app, ui, p, { ix, iw, py, ph, rows });
    return;
  }
  const n = folks.length, gap = 4, cw = (iw - (n - 1) * gap) / n;
  folks.forEach((q, k) => {
    const x = ix + k * (cw + gap), yy = y + 8;
    drawPortraitCard(p, q.id, x, yy, cw, undefined, app.t);
    p.text(q.name.length > 3 ? q.name.slice(0, 3) : q.name, x + cw / 2, yy + cw + 12, 11, INK, undefined, 0, 'center', 900);
    const rs = st.residents[q.id];
    p.text(rs.post ? postName(rs.post) : '歇着', x + cw / 2, yy + cw + 26, 9.5, rs.post ? C.greenD : C.ink3, undefined, 0, 'center', 700);
    if (ui.hit('res:' + q.id, q.name, x, yy - 6, cw, cw + 40)) { app.sfx('tap'); openResident(app, q.id); }
  });
  todoChips(app, ui, p, { ix, iw, py, ph, rows });
}

function todoChips(app: App, ui: Ui, p: Pen, o: { ix: number; iw: number; py: number; ph: number; rows: number }): void {
  const st = app.session!.state, { ix, iw, py, ph, rows } = o;
  if (!app.wide && ph < 166) return;      // 面板太矮就不挤：待办小条只在放得下时才画
  // 镇上待办：一眼看出该干什么
  const ripe = st.plots.filter((q) => q.cleared && isRipe(q)).length;
  const need = st.buildings.filter((b, k) => b && b.level > 0 && tileRow(k) < rows && BUILDING_BY_ID[b.id].post && b.id !== 'house' && !residentAt(st, b.id)).length;
  const chips: [string, string, boolean][] = [[ripe ? `${ripe} 块田熟了` : '田里还没熟', 'farm', ripe > 0], [need ? `${need} 处缺人手` : '各处有人', 'people', need > 0]];
  chips.forEach(([txt, tab, hot], k) => {
    const cw2 = (iw - 8) / 2, x = ix + k * (cw2 + 8), yy = py + ph - 40;
    p.rect(x, yy, cw2, 28, 14, hot ? p.vgrad(yy, 28, '#ffe9a8', '#f2c75c') : p.vgrad(yy, 28, '#f6ecd0', '#e4d6aa'), INK, 2);
    p.circle(x + 15, yy + 14, 5, hot ? '#e8402a' : '#9bbf88', INK, 1.6);
    p.text(txt, x + 28, yy + 14.5, 12.5, INK, undefined, 0, 'left', 900);
    if (ui.hit('todo:' + tab, txt, x, yy, cw2, 28)) { app.tab = tab as 'farm' | 'people'; app.sfx('tap'); }
  });
}
