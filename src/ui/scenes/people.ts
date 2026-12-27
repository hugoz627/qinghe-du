import { RESIDENTS } from '../../core/data/residents';
import { BUILDING_BY_ID } from '../../core/data/buildings';
import { assign, canAssign, levelUpCost, MAX_RESIDENT_LEVEL, postName, trainResident } from '../../core/residents';
import { storyFor } from '../../core/data/stories';
import { storyAvailable } from '../../core/residentStory';
import { startResidentStory } from './storyStart';
import type { App } from '../app';
import { LW } from '../app';
import { drawPortrait } from '../art';
import { C, type Rect, type Ui } from '../ui';

const SK: Record<string, string> = { farm: '农', craft: '工', trade: '商', water: '水', lore: '文' };

export function drawPeople(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const list = RESIDENTS.filter((x) => st.residents[x.id].present);
  const later = RESIDENTS.filter((x) => !st.residents[x.id].present);
  const rowH = 92;
  const contentH = list.length * (rowH + 8) + 40 + later.length * 30;
  ui.scrollArea('people', 0, r.y, LW, r.h, contentH, () => {
    let y = r.y + 8;
    for (const def of list) {
      const rs = st.residents[def.id];
      ui.rrect(10, y, LW - 20, rowH, 12, 'rgba(244,236,216,0.94)', C.line);
      drawPortrait(ui.ctx, 18, y + 12, 64, def.look);
      ui.text(def.name, 92, y + 10, { size: 17, bold: true });
      ui.text(`${def.title} · ${def.age}岁 · 擅${SK[def.skill]}`, 92 + ui.measure(def.name, 17, true) + 8, y + 14, { size: 12, color: C.ink2 });
      ui.text(`${rs.level} 级`, 92, y + 38, { size: 13, bold: true, color: C.greenD });
      ui.bar(136, y + 42, 80, 6, rs.trust / 100, C.red);
      ui.text(`信赖 ${Math.round(rs.trust)}`, 222, y + 38, { size: 12, color: C.ink2 });
      ui.text(postName(rs.post), 92, y + 62, { size: 13, color: rs.post ? C.greenD : C.ink3, bold: true });
      const avail = storyAvailable(st, def.id);
      if (avail === 'ready') { ui.rrect(LW - 84, y + 10, 62, 22, 11, C.red); ui.text('有话说', LW - 53, y + 21, { size: 12, color: '#fff', bold: true, align: 'center', base: 'middle' }); }
      if (ui.hit('res:' + def.id, def.name, 10, y, LW - 20, rowH)) { app.sfx('tap'); openResident(app, def.id); }
      y += rowH + 8;
    }
    if (later.length) {
      ui.text('尚未到渡口的人：随主线章节陆续到来。', 14, y + 4, { size: 12, color: C.ink3 });
    }
  });
}

function openResident(app: App, id: string): void {
  const st = app.session!.state;
  const def = RESIDENTS.find((x) => x.id === id)!;
  app.openPopup({
    title: `${def.name} · ${def.title}`,
    draw: (ui, x, y, w, close) => {
      const rs = st.residents[id];
      let h = 0;
      drawPortrait(ui.ctx, x, y, 72, def.look);
      ui.text(`${rs.level} 级 / ${MAX_RESIDENT_LEVEL}`, x + 84, y + 4, { size: 15, bold: true, color: C.greenD });
      ui.text(`信赖 ${Math.round(rs.trust)}/100`, x + 84, y + 26, { size: 13, color: C.ink2 });
      ui.text(`喜好：${def.likes}`, x + 84, y + 48, { size: 12, color: C.ink2, max: w - 84 });
      h = 80;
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
