import { SEASON_NAMES, dateOf, dayFrom } from '../../core/calendar';
import { CHAPTERS } from '../../core/data/chapters';
import { ACTIVITIES } from '../../core/activity';
import { EVENTS } from '../../core/data/events';
import { festivals, todayYMD, ymdText } from '../../core/festival';
import { lunarText, toLunar } from '../../core/lunar';
import { assertTrial, trialStartActivity, trialJumpFestival, trialStepFestivalDate, trialTriggerEvent, trialJumpToDay, trialJumpToSeason, trialMaxAll, trialMaxBuildings, trialMaxPlots, trialMaxResidents, trialSetChapter } from '../../core/trial';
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

let festYear = 2027;
let festId = 'spring';
/** 活动、事件、节庆入口 */
export function drawTrialExtra(app: App, ui: import('../ui').Ui, x: number, y0: number, w: number): number {
  const st = app.session!.state;
  let h = 0;
  const half = (w - 8) / 2;
  ui.text('随机事件与限时活动（立即触发）', x, y0 + h, { size: 13, bold: true }); h += 22;
  if (ui.button('trial:events', '事件列表（' + (EVENTS.length - 1) + ' 个）', x, y0 + h, half, 38, { fill: C.orange, size: 14 })) openEventList(app);
  h += 0;
  ACTIVITIES.forEach((a, i) => {
    if (ui.button('trial:act:' + a.id, a.name, x + (i % 2 === 0 ? half + 8 : 0), y0 + h + (i === 0 ? 0 : Math.ceil(i / 2) * 44), half, 38, { fill: C.orange, size: 14 })) { trialStartActivity(st, a.id); app.touch(); app.toast(`已开启${a.name}，去"事→活动"参加`); }
  });
  h += 44 * 2 + 6;
  ui.text('节庆（含春节，可逐日跳转）', x, y0 + h, { size: 13, bold: true }); h += 22;
  const fs = festivals();
  fs.forEach((f, i) => { if (ui.button('trial:fest:' + f.id, f.name, x + i * (w / fs.length), y0 + h, w / fs.length - 6, 34, { fill: festId === f.id ? C.red : C.ink2, size: 13 })) { festId = f.id; trialJumpFestival(st, f.id, festYear); app.touch(); } });
  h += 42;
  if (ui.button('trial:year-', '◀', x, y0 + h, 40, 34, { fill: C.ink2 })) { festYear = Math.max(2027, festYear - 1); }
  ui.text(`${festYear} 年`, x + w / 2, y0 + h + 17, { size: 15, bold: true, align: 'center', base: 'middle' });
  if (ui.button('trial:year+', '▶', x + w - 40, y0 + h, 40, 34, { fill: C.ink2 })) { festYear = Math.min(2035, festYear + 1); }
  h += 42;
  const def = fs.find((f) => f.id === festId)!;
  const cur = st.trial!.festivalDate;
  const today = todayYMD(st, app.plat.now());
  const l = toLunar(today.y, today.m, today.d);
  ui.text(`节庆日期：${ymdText(today)}（${lunarText(l)}）${cur ? '' : ' · 真实日期'}`, x, y0 + h, { size: 12, color: C.ink2 }); h += 20;
  if (ui.button('trial:day-', '前一天', x, y0 + h, half, 34, { fill: C.ink2, disabled: !cur })) { trialStepFestivalDate(st, -1); app.touch(); }
  if (ui.button('trial:day+', '后一天', x + half + 8, y0 + h, half, 34, { fill: C.ink2, disabled: !cur })) { trialStepFestivalDate(st, 1); app.touch(); }
  h += 42;
  ui.text('跳到阶段', x, y0 + h, { size: 12, color: C.ink2 }); h += 18;
  def.stages.forEach((s, i) => {
    if (ui.button('trial:stage:' + s.id, s.name, x + (i % 3) * (w / 3), y0 + h + Math.floor(i / 3) * 38, w / 3 - 6, 32, { fill: C.greenD, size: 12 })) { trialJumpFestival(st, def.id, festYear, s.id); app.touch(); }
  });
  h += Math.ceil(def.stages.length / 3) * 38 + 4;
  if (ui.button('trial:real', '恢复真实日期', x, y0 + h, w, 34, { fill: C.ink3, size: 13 })) { trialJumpFestival(st, null); app.touch(); }
  h += 42;
  return h;
}

function openEventList(app: App): void {
  const st = app.session!.state;
  app.openPopup({
    title: '触发事件',
    draw: (ui, x, y, w, close) => {
      let h = 0;
      const half = (w - 8) / 2;
      const list = EVENTS.filter((e) => e.id !== 'notice');
      list.forEach((e, i) => {
        if (ui.button('trial:ev:' + e.id, e.title, x + (i % 2) * (half + 8), y + Math.floor(i / 2) * 42, half, 36, { fill: e.chainOnly ? C.ink2 : C.orange, size: 13, sub: e.chain ? '连锁·' + e.chain : e.category })) { trialTriggerEvent(st, e.id); app.touch(); close(); app.toast('事件已触发'); }
      });
      h = Math.ceil(list.length / 2) * 42;
      return h;
    },
  });
}
