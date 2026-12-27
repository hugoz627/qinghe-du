import { SEASON_NAMES, dateOf, dayFrom } from '../../core/calendar';
import { CHAPTERS } from '../../core/data/chapters';
import { assertTrial, trialJumpToDay, trialJumpToSeason, trialMaxAll, trialMaxBuildings, trialMaxPlots, trialMaxResidents, trialSetChapter } from '../../core/trial';
import type { App } from '../app';
import { C } from '../ui';

export function openTrialPanel(app: App): void {
  const st = app.session!.state;
  assertTrial(st);
  app.openPopup({
    title: '体验面板',
    draw: (ui, x, y, w) => {
      let h = 0;
      const half = (w - 8) / 2;
      const b = (id: string, label: string, col: number, row: number, fn: () => void, fill = C.orange, full = false) => {
        if (ui.button('trial:' + id, label, x + (full ? 0 : col * (half + 8)), y + row * 46, full ? w : half, 40, { fill, size: 14 })) { fn(); app.touch(); app.sfx('level'); }
      };
      ui.text('资源无限、建造与作物立即完成。以下是一键功能：', x, y + h, { size: 12, color: C.ink2 }); h += 22; y += 22;
      b('plots', '田地一键满级', 0, 0, () => trialMaxPlots(st));
      b('build', '建筑一键满级', 1, 0, () => trialMaxBuildings(st));
      b('res', '居民一键满级', 0, 1, () => trialMaxResidents(st));
      b('all', '全部满级', 1, 1, () => trialMaxAll(st), C.red);
      h += 2 * 46 + 8;
      ui.text('跳到季节', x, y + h, { size: 13, bold: true });
      h += 22;
      SEASON_NAMES.forEach((n, i) => { if (ui.button('trial:season' + i, n, x + i * (w / 4), y + h, w / 4 - 6, 36, { fill: C.greenD })) { trialJumpToSeason(st, i); app.touch(); app.toast(`到了${n}天`); } });
      h += 44;
      const d = dateOf(st.day);
      ui.text(`跳到日期：当前 第${d.year + 1}年 ${SEASON_NAMES[d.season]}${d.dayOfSeason}日`, x, y + h, { size: 13, bold: true }); h += 22;
      const jumps: [string, number][] = [['+1日', 1], ['+7日', 7], ['+24日', 24], ['+96日', 96]];
      jumps.forEach(([n, v], i) => { if (ui.button('trial:j' + v, n, x + i * (w / 4), y + h, w / 4 - 6, 36, { fill: C.ink2 })) { trialJumpToDay(st, st.day + v); app.touch(); } });
      h += 44;
      ui.text('章节（全部解锁）', x, y + h, { size: 13, bold: true }); h += 22;
      CHAPTERS.forEach((c, i) => { if (ui.button('trial:ch' + i, `第${i + 1}章`, x + (i % 3) * (w / 3), y + h + Math.floor(i / 3) * 40, w / 3 - 6, 34, { fill: st.chapter === i ? C.green : C.ink2, size: 13 })) { trialSetChapter(st, i); app.touch(); app.toast(`跳到${c.title}`); } });
      if (ui.button('trial:ch5', '尾声', x + 2 * (w / 3), y + h + 40, w / 3 - 6, 34, { fill: st.chapter >= CHAPTERS.length ? C.green : C.ink2, size: 13 })) { trialSetChapter(st, CHAPTERS.length); app.touch(); }
      h += 88;
      h += drawTrialExtra(app, ui, x, y + h, w);
      void dayFrom;
      return h + 6;
    },
  });
}

/** 活动与节庆入口：由后续模块填充 */
export function drawTrialExtra(_app: App, _ui: import('../ui').Ui, _x: number, _y: number, _w: number): number { return 0; }
