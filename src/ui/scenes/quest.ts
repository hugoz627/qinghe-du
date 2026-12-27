import { dayText } from '../../core/calendar';
import { objectiveProgress, chapterTitle } from '../../core/chapters';
import { CHAPTERS } from '../../core/data/chapters';
import type { App } from '../app';
import { LW } from '../app';
import { C, type Rect, type Ui } from '../ui';
import { drawActivities } from './activities';

const TABS = ['主线', '活动', '日志'];

export function drawQuest(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const tw = (LW - 20) / TABS.length;
  TABS.forEach((t, i) => {
    const on = app.sel.questTab === i;
    if (ui.button('qtab:' + i, t, 10 + i * tw, r.y + 6, tw - 4, 32, { fill: on ? C.green : 'rgba(244,236,216,0.9)', text: on ? '#fff' : C.ink2, size: 14, stroke: on ? undefined : C.line })) app.sel.questTab = i;
  });
  const y0 = r.y + 44, h = r.h - 44;
  ui.rrect(8, y0, LW - 16, h, 12, 'rgba(244,236,216,0.94)', C.line);
  const tab = app.sel.questTab;
  if (tab === 0) {
    const ch = CHAPTERS[st.chapter];
    ui.scrollArea('quest0', 8, y0, LW - 16, h, 520, () => {
      let y = y0 + 12;
      ui.text(chapterTitle(st), 20, y, { size: 18, bold: true, color: C.greenD }); y += 30;
      if (!ch) {
        y += ui.para('渡口复开了。你可以继续经营这座小镇：事件与节庆照常到来，居民的故事还没讲完。', 20, y, LW - 48, { size: 13.5, lh: 21 }) + 8;
        return;
      }
      y += ui.para(ch.intro[ch.intro.length - 1], 20, y, LW - 48, { size: 13, lh: 20, color: C.ink2 }) + 10;
      ui.text('这一章要做到', 20, y, { size: 13, bold: true }); y += 24;
      for (const o of ch.objectives) {
        const p = objectiveProgress(st, o);
        ui.text((p.done ? '✔ ' : '· ') + o.text, 20, y, { size: 13.5, color: p.done ? C.greenD : C.ink, bold: p.done, max: LW - 110 });
        ui.text(`${Math.min(Math.floor(p.cur), p.target)}/${p.target}`, LW - 24, y, { size: 12, color: C.ink2, align: 'right' });
        ui.bar(20, y + 20, LW - 48, 5, p.cur / p.target, p.done ? C.green : C.gold);
        y += 36;
      }
      y += ui.para(st.chapterStage === 'finale' ? '该做决定了。' : '目标全部达成后，会有一个需要你拿主意的时刻。', 20, y + 4, LW - 48, { size: 12.5, color: C.ink2 });
    });
  } else if (tab === 1) {
    drawActivities(app, ui, { x: 8, y: y0, w: LW - 16, h });
  } else {
    const n = st.log.length;
    ui.scrollArea('quest2', 8, y0, LW - 16, h, n * 38 + 20, () => {
      if (!n) ui.text('还没有记录。', 20, y0 + 12, { size: 13, color: C.ink3 });
      [...st.log].reverse().forEach((l, k) => {
        const y = y0 + 8 + k * 38;
        ui.text(dayText(l.day), 18, y, { size: 10.5, color: C.ink3 });
        ui.text(l.text, 18, y + 15, { size: 12.5, max: LW - 52 });
      });
    });
  }
}
