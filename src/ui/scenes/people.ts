import { RESIDENTS } from '../../core/data/residents';
import { BUILDING_BY_ID } from '../../core/data/buildings';
import { assign, canAssign, levelUpCost, MAX_RESIDENT_LEVEL, postName, trainResident } from '../../core/residents';
import { storyFor } from '../../core/data/stories';
import { storyAvailable } from '../../core/residentStory';
import { startResidentStory } from './storyStart';
import type { App } from '../app';
import { LW } from '../app';
import { drawFigure, drawPortraitCard } from '../gfx/people';
import { hasFull, preload } from '../gfx/portraits';
import { Pen } from '../gfx/pen';
import { C, type Rect, type Ui } from '../ui';

const SK: Record<string, string> = { farm: '农', craft: '工', trade: '商', water: '水', lore: '文' };

export function drawPeople(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const list = RESIDENTS.filter((x) => st.residents[x.id].present);
  const later = RESIDENTS.filter((x) => !st.residents[x.id].present);
  const big = LW > 560, rowH = big ? 158 : 92, cols = LW > 900 ? 3 : LW > 560 ? 2 : 1, cw = (LW - 20 - (cols - 1) * 10) / cols;
  const rowsN = Math.ceil(list.length / cols);
  const contentH = rowsN * (rowH + 8) + 40 + later.length * 30;
  ui.scrollArea('people', 0, r.y, LW, r.h, contentH, () => {
    list.forEach((def, k) => {
      const rs = st.residents[def.id];
      const x = 10 + (k % cols) * (cw + 10), y = r.y + 8 + Math.floor(k / cols) * (rowH + 8);
      ui.rrect(x, y, cw, rowH, 12, 'rgba(244,236,216,0.94)', C.line);
      const ps = big ? 108 : 62, tx = x + ps + 22;
      drawPortraitCard(new Pen(ui.ctx), def.id, x + 10, y + (big ? 16 : 14), ps);
      ui.text(def.name, tx, y + 10, { size: big ? 19 : 17, bold: true });
      const nw = ui.measure(def.name, big ? 19 : 17, true);
      ui.text(`${def.title} · ${def.age}岁 · 擅${SK[def.skill]}`, tx + nw + 8, y + (big ? 15 : 14), { size: 12, color: C.ink2, max: cw - (tx - x) - nw - 20 });
      ui.text(`${rs.level} 级`, tx, y + 38, { size: 13, bold: true, color: C.greenD });
      ui.bar(tx + 44, y + 42, 80, 6, rs.trust / 100, C.red);
      ui.text(`信赖 ${Math.round(rs.trust)}`, tx + 130, y + 38, { size: 12, color: C.ink2 });
      ui.text(postName(rs.post), tx, y + 62, { size: 13, color: rs.post ? C.greenD : C.ink3, bold: true });
      if (big) { // 宽屏有地方：露几行人物小传（来自人物资料）
        const lines = ui.wrap(def.bio, cw - (tx - x) - 14, 12).slice(0, 4);
        lines.forEach((ln, i) => ui.text(i === 3 && ln.length > 2 ? ln.slice(0, -1) + '…' : ln, tx, y + 86 + i * 17, { size: 12, color: C.ink2 }));
      }
      const avail = storyAvailable(st, def.id);
      if (avail === 'ready') { ui.rrect(x + cw - 74, y + 10, 62, 22, 11, C.red); ui.text('有话说', x + cw - 43, y + 21, { size: 12, color: '#fff', bold: true, align: 'center', base: 'middle' }); }
      if (ui.hit('res:' + def.id, def.name, x, y, cw, rowH)) { app.sfx('tap'); openResident(app, def.id); }
    });
    if (later.length) ui.text('尚未到渡口的人：随主线章节陆续到来。', 14, r.y + 8 + rowsN * (rowH + 8) + 4, { size: 12, color: C.ink3 });
  });
}

export function openResident(app: App, id: string): void {
  const st = app.session!.state;
  const def = RESIDENTS.find((x) => x.id === id)!;
  app.openPopup({
    title: `${def.name} · ${def.title}`,
    draw: (ui, x, y, w, close) => {
      const rs = st.residents[id];
      let h = 0;
      const pen = new Pen(ui.ctx);
      preload(id);
      if (hasFull(id)) {
        // 有立绘：全身像站在左边，数据写在右边
        const FHt = 228;
        pen.oval(x + 62, y + FHt - 2, 56, 9, 'rgba(70,50,30,0.22)');
        drawFigure(pen, id, x + 62, y + FHt, 214, { pose: 'idle', t: app.t, dir: 1, expr: 'calm', seed: 1 });
        const tx = x + 132;
        pen.text(`${def.title} · ${def.age} 岁`, tx, y + 14, 14, C.ink2, undefined, 0, 'left', 700);
        pen.text(`${rs.level} 级 / ${MAX_RESIDENT_LEVEL}`, tx, y + 44, 17, C.greenD, undefined, 0, 'left', 900);
        ui.bar(tx, y + 62, w - 132, 7, rs.trust / 100, C.red);
        pen.text(`信赖 ${Math.round(rs.trust)}/100`, tx, y + 84, 12.5, C.ink2, undefined, 0, 'left', 700);
        pen.text(`擅${SK[def.skill]} · ${postName(rs.post)}`, tx, y + 108, 13, rs.post ? C.greenD : C.ink3, undefined, 0, 'left', 800);
        ui.para(`喜好：${def.likes}`, tx, y + 128, w - 132, { size: 12.5, lh: 18, color: C.ink2 });
        h = FHt + 8;
      } else {
        drawPortraitCard(pen, id, x, y, 72);
        ui.text(`${rs.level} 级 / ${MAX_RESIDENT_LEVEL}`, x + 84, y + 4, { size: 15, bold: true, color: C.greenD });
        ui.text(`信赖 ${Math.round(rs.trust)}/100`, x + 84, y + 26, { size: 13, color: C.ink2 });
        ui.text(`喜好：${def.likes}`, x + 84, y + 48, { size: 12, color: C.ink2, max: w - 84 });
        h = 80;
      }
      h += ui.para(def.bio, x, y + h, w, { size: 13, lh: 20 }) + 10;
      // 故事
      const avail = storyAvailable(st, id);
      const next = storyFor(id, rs.story);
      if (next) {
        const label = avail === 'ready' ? `听 ${def.name} 说说：${next.title}` : `${next.title}（${avail === 'trust' ? `信赖 ${next.trust}` : `第${next.chapter + 1}章后`}）`;
        if (ui.button('res:story', label, x, y + h, w, 40, { fill: avail === 'ready' ? C.red : '#c9bfa4', disabled: avail !== 'ready', size: 14 })) {
          if (startResidentStory(app, id)) close();
        }
        h += 48;
      } else { ui.text('个人故事已讲完。', x, y + h, { size: 12, color: C.ink3 }); h += 24; }
      // 培养
      if (rs.level < MAX_RESIDENT_LEVEL) {
        const cost = levelUpCost(st, id);
        if (ui.button('res:train', '培养', x, y + h, w, 40, { fill: st.coin >= cost ? C.green : '#c9bfa4', disabled: st.coin < cost, sub: `${cost} 文`, size: 14 })) { if (trainResident(st, id)) { app.sfx('level'); app.touch(); } }
        h += 48;
      }
      // 派遣
      ui.text('派去做什么', x, y + h, { size: 13, bold: true }); h += 22;
      const posts: (string | null)[] = [null, 'farm', ...Object.keys(BUILDING_BY_ID).filter((k) => BUILDING_BY_ID[k].post)];
      const half = (w - 6) / 2;
      let k = 0;
      for (const p of posts) {
        const ok = p === null || canAssign(st, id, p);
        if (!ok) continue;
        const on = rs.post === p;
        const col = k % 2, row = Math.floor(k / 2);
        if (ui.button('post:' + (p ?? 'none'), postName(p), x + col * (half + 6), y + h + row * 38, half, 32, { fill: on ? C.green : '#d8cdb0', text: on ? '#fff' : C.ink, size: 13 })) { assign(st, id, p); app.touch(); }
        k++;
      }
      h += Math.ceil(k / 2) * 38 + 6;
      return h;
    },
  });
}
