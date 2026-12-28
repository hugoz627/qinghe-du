import { dayText } from '../../core/calendar';
import { ACTIVITY_BY_ID, activityPending, markActivityDone } from '../../core/activity';
import { COLLECT_NAMES } from '../../core/data/goods';
import { activeFestivals, completeStage, festivals, nextFestival, todayYMD, ymdText, type FestivalView } from '../../core/festival';
import { lunarText, toLunar } from '../../core/lunar';
import type { App } from '../app';
import { C, type Ui } from '../ui';
import { openPlay } from './play';

export function drawActivities(app: App, ui: Ui, r: { x: number; y: number; w: number; h: number }): void {
  const st = app.session!.state;
  const today = todayYMD(st, app.plat.now());
  const act = activityPending(st);
  const views = festivalsToday(app);
  ui.scrollArea('acts', r.x, r.y, r.w, r.h, 120 + views.reduce((n, v) => n + 70 + v.stages.length * 62, 0) + (act ? 130 : 0) + 120, () => {
    let y = r.y + 12;
    const x = r.x + 12, w = r.w - 24;
    // 限时活动
    if (act) {
      ui.rrect(x, y, w, 118, 12, '#fff6e0', C.gold);
      ui.text(`限时 · ${act.def.name}`, x + 12, y + 10, { size: 16, bold: true, color: '#9a6a10' });
      ui.text(`还剩 ${Math.max(0, act.act.endDay - st.day)} 日`, x + w - 12, y + 12, { size: 12, color: C.ink2, align: 'right' });
      ui.para(act.def.desc, x + 12, y + 36, w - 24, { size: 12.5, lh: 18, color: C.ink2 });
      if (ui.button('act:play', '去参加', x + 12, y + 72, w - 24, 36, { fill: C.gold })) {
        openPlay(app, act.def.spec(st, act.act), (res) => { markActivityDone(st, res); app.touch(); return ''; });
      }
      y += 130;
    } else if (st.activity?.result) {
      ui.rrect(x, y, w, 60, 12, 'rgba(255,250,240,0.9)', C.line);
      ui.para(`上一次活动：${ACTIVITY_BY_ID[st.activity.id]?.name}。${st.activity.result.text.split('\n')[0]}`, x + 12, y + 8, w - 24, { size: 12, lh: 17, color: C.ink2 });
      y += 72;
    } else {
      ui.para('限时小活动会不定期出现：秋收后的丰收赛、社庙前的庙会、停靠码头的行商船队。', x + 4, y, w - 8, { size: 12, color: C.ink3, lh: 17 });
      y += 44;
    }
    // 节庆
    if (!views.length) {
      const nx = nextFestival(today);
      ui.rrect(x, y, w, 78, 12, 'rgba(255,250,240,0.9)', C.line);
      ui.text('当前没有节庆', x + 12, y + 10, { size: 15, bold: true });
      if (nx) ui.para(`下一个：${nx.def.name}（${ymdText(nx.start)} 开始，还有 ${nx.inDays} 天）。${nx.def.tagline}`, x + 12, y + 34, w - 24, { size: 12.5, lh: 18, color: C.ink2 });
      y += 90;
    }
    for (const v of views) {
      const l = toLunar(today.y, today.m, today.d);
      ui.rrect(x, y, w, 62 + v.stages.length * 62, 12, 'rgba(255,248,236,0.95)', v.def.decor === 'spring' ? C.red : C.greenD, 1.5);
      ui.text(`${v.def.name} · ${v.year} 年`, x + 12, y + 10, { size: 17, bold: true, color: v.def.decor === 'spring' ? C.red : C.greenD });
      ui.text(`今日 ${lunarText(l)} · 剩 ${v.daysLeft} 天`, x + w - 12, y + 14, { size: 12, color: C.ink2, align: 'right' });
      ui.para(v.def.tagline, x + 12, y + 34, w - 24, { size: 12, color: C.ink2, lh: 16 });
      let yy = y + 62;
      for (const s of v.stages) {
        const open = s.status === 'open';
        ui.rrect(x + 8, yy, w - 16, 56, 10, open ? '#fffdf6' : 'rgba(230,220,196,0.5)', open ? C.line : undefined);
        ui.text(s.stage.name, x + 18, yy + 8, { size: 15, bold: true, color: s.status === 'done' ? C.greenD : open ? C.ink : C.ink3 });
        ui.text(s.stage.when, x + 18 + ui.measure(s.stage.name, 15, true) + 8, yy + 11, { size: 11, color: C.ink3 });
        ui.para(s.stage.desc, x + 18, yy + 31, w - 130, { size: 11.5, lh: 15, color: C.ink2 });
        if (s.status === 'done') ui.text('已完成', x + w - 20, yy + 20, { size: 13, bold: true, color: C.greenD, align: 'right' });
        else if (open) { if (ui.button('stage:' + v.def.id + ':' + s.stage.id, '去做', x + w - 84, yy + 10, 68, 36, { fill: v.def.decor === 'spring' ? C.red : C.green, size: 14 })) playStage(app, v, s.stage.id); }
        else ui.text('未到', x + w - 20, yy + 20, { size: 13, color: C.ink3, align: 'right' });
        yy += 62;
      }
      y = yy + 8;
      if (ui.button('book:' + v.def.id, '岁时簿（收藏）', x, y, w, 36, { fill: C.ink2, size: 13 })) openBook(app, v.def.id);
      y += 46;
    }
    // 其他节庆的简介
    const others = festivals().filter((f) => !views.some((v) => v.def.id === f.id));
    if (others.length && views.length === 0) {
      ui.text('一年里的节庆', x + 4, y, { size: 13, bold: true }); y += 22;
      for (const f of others) {
        ui.text(`${f.name}：${f.tagline}`, x + 4, y, { size: 12, color: C.ink2, max: w - 8 }); y += 20;
        if (ui.button('book:' + f.id, `${f.name}·岁时簿`, x, y, w, 30, { fill: C.ink3, size: 12 })) openBook(app, f.id);
        y += 38;
      }
    }
  });
}
function festivalsToday(app: App): FestivalView[] {
  const st = app.session!.state;
  return activeFestivals(st, todayYMD(st, app.plat.now()));
}

function playStage(app: App, v: FestivalView, stageId: string): void {
  const st = app.session!.state;
  const stage = v.def.stages.find((s) => s.id === stageId)!;
  const spec = stage.play(st, v.year);
  openPlay(app, spec, (res) => {
    const text = completeStage(st, v.def, v.year, stage, { score: res.score, max: res.max });
    app.touch();
    return text;
  });
}

function openBook(app: App, fid: string): void {
  const st = app.session!.state;
  const def = festivals().find((f) => f.id === fid)!;
  app.openPopup({
    title: `${def.name}·岁时簿`,
    draw: (ui, x, y, w) => {
      let h = 0;
      const years = st.festival.years[fid] ?? [];
      h += ui.para(years.length ? `参与过：${years.map((n) => n + ' 年').join('、')}` : '还没有参与过。每年参与，簿上会盖一枚年章。', x, y, w, { size: 13, lh: 20, color: C.ink2 }) + 8;
      for (const c of def.collection) {
        const have = st.festival.collection[c.id] !== undefined;
        ui.rrect(x, y + h, w, 54, 10, have ? '#fffaf0' : 'rgba(210,200,176,0.5)', have ? C.gold : C.line);
        ui.text(have ? COLLECT_NAMES[c.id] ?? c.name : '？？？', x + 12, y + h + 8, { size: 15, bold: true, color: have ? C.ink : C.ink3 });
        ui.para(have ? c.desc : '还没有得到。', x + 12, y + h + 30, w - 24, { size: 11.5, lh: 15, color: C.ink2 });
        h += 60;
      }
      void dayText;
      return h;
    },
  });
}
