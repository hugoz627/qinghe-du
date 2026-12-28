// 小玩法界面：摆放、问答、剧情。节庆与限时活动共用。
import { goodName } from '../../core/data/goods';
import { resolveChoice } from '../../core/effects';
import type { AssignSpec, PlayOption, PlayResult, PlaySpec, QuizSpec } from '../../core/play';
import type { App } from '../app';
import { C, type Ui } from '../ui';

/** onDone 返回要追加显示的奖励文字 */
export function openPlay(app: App, spec: PlaySpec, onDone: (res: PlayResult) => string): void {
  if (spec.kind === 'story') {
    const st = app.session!.state;
    app.openStory(spec.story, (id) => { const r = resolveChoice(st, spec.story, id); app.touch(); return r; }, {
      onClose: () => { const extra = onDone(spec.done(st, st.choices[spec.story.id] ?? '')); if (extra) app.toast(extra.split('；')[0]); app.touch(); },
    });
    return;
  }
  if (spec.kind === 'assign') return openAssign(app, spec, onDone);
  return openQuiz(app, spec, onDone);
}

function openAssign(app: App, spec: AssignSpec, onDone: (res: PlayResult) => string): void {
  const st = app.session!.state;
  const picks: Record<string, string> = {};
  let done: { text: string; extra: string } | null = null;
  app.openPopup({
    title: spec.title,
    draw: (ui, x, y, w, close) => {
      let h = 0;
      if (done) {
        h += ui.para(done.text, x, y, w, { size: 14, lh: 22 }) + 10;
        if (done.extra) h += ui.para(done.extra, x, y + h, w, { size: 13, lh: 20, color: C.greenD }) + 10;
        if (ui.button('play:done', '好', x, y + h, w, 42, { fill: C.green })) close();
        return h + 50;
      }
      h += ui.para(spec.intro, x, y, w, { size: 13, lh: 20, color: C.ink2 }) + 10;
      for (const s of spec.slots) {
        const cur = picks[s.id];
        ui.rrect(x, y + h, w, 52, 10, '#fffaf0', C.line);
        ui.text(s.label, x + 10, y + h + 8, { size: 14, bold: true });
        if (s.hint) ui.text(s.hint, x + 10, y + h + 29, { size: 11, color: C.ink3, max: w - 150 });
        const opts = spec.options(st, s.id, picks);
        const label = cur ? (opts.find((o) => o.id === cur)?.name ?? goodName(cur)) : (opts.length ? '选一样…' : '没有可选的');
        if (ui.button('slot:' + s.id, label, x + w - 136, y + h + 8, 126, 36, { fill: cur ? C.green : opts.length ? C.ink2 : '#c9bfa4', disabled: !opts.length && !cur, size: 13 })) {
          if (cur) delete picks[s.id]; else openOptions(app, s.label, opts, (id) => { picks[s.id] = id; });
        }
        h += 60;
      }
      const pv = spec.preview(st, picks);
      if (pv.lines.length) h += ui.para(pv.lines.join('\n'), x, y + h, w, { size: 12.5, lh: 19, color: C.ink2 }) + 6;
      ui.text(`当前得分：${pv.score}`, x, y + h, { size: 14, bold: true, color: C.greenD });
      h += 26;
      if (ui.button('play:submit', spec.submitLabel ?? '确定', x, y + h, w, 42, { fill: pv.ok ? C.red : '#c9bfa4', disabled: !pv.ok })) {
        const res = spec.submit(st, picks);
        const extra = onDone(res);
        done = { text: res.text, extra };
        app.sfx('festival'); app.touch();
      }
      return h + 52;
    },
  });
}
function openOptions(app: App, title: string, opts: PlayOption[], pick: (id: string) => void): void {
  app.openPopup({
    title: `选${title}`,
    draw: (ui, x, y, w, close) => {
      let h = 0;
      for (const o of opts) {
        if (ui.button('opt:' + o.id, o.name, x, y + h, w, 48, { fill: C.green, size: 15, sub: o.note })) { pick(o.id); close(); app.sfx('tap'); }
        h += 54;
      }
      return h;
    },
  });
}

function openQuiz(app: App, spec: QuizSpec, onDone: (res: PlayResult) => string): void {
  const st = app.session!.state;
  let round = 0, correct = 0;
  let chosen = -1;
  let fin: { text: string; extra: string } | null = null;
  app.openPopup({
    title: spec.title,
    draw: (ui, x, y, w, close) => {
      let h = 0;
      if (fin) {
        h += ui.para(`答对 ${correct}/${spec.rounds.length}`, x, y, w, { size: 18, bold: true, color: C.greenD }) + 6;
        h += ui.para(fin.text, x, y + h, w, { size: 14, lh: 22 }) + 8;
        if (fin.extra) h += ui.para(fin.extra, x, y + h, w, { size: 13, lh: 20, color: C.greenD }) + 8;
        if (ui.button('play:done', '好', x, y + h, w, 42, { fill: C.green })) close();
        return h + 52;
      }
      const r = spec.rounds[round];
      if (round === 0 && chosen < 0) h += ui.para(spec.intro, x, y, w, { size: 12.5, lh: 19, color: C.ink2 }) + 10;
      ui.text(`第 ${round + 1}/${spec.rounds.length} 题`, x, y + h, { size: 12, color: C.ink3 }); h += 20;
      h += ui.para(r.q, x, y + h, w, { size: 15, lh: 24, bold: true }) + 10;
      r.options.forEach((o, i) => {
        let fill: string = C.green;
        if (chosen >= 0) fill = i === r.answer ? C.greenD : i === chosen ? C.red : '#c9bfa4';
        if (ui.button('quiz:' + i, o, x, y + h, w, 42, { fill, size: 15, inert: chosen >= 0 }) ) { chosen = i; if (i === r.answer) correct++; app.sfx(i === r.answer ? 'good' : 'bad'); }
        h += 48;
      });
      if (chosen >= 0) {
        h += ui.para((chosen === r.answer ? '答对了。' : '差一点。') + r.explain, x, y + h, w, { size: 13, lh: 20, color: C.ink2 }) + 8;
        const last = round === spec.rounds.length - 1;
        if (ui.button('quiz:next', last ? '看结果' : '下一题', x, y + h, w, 42, { fill: C.red })) {
          if (last) { const res = spec.submit(st, correct, spec.rounds.length); const extra = onDone(res); fin = { text: res.text, extra }; app.sfx('festival'); app.touch(); }
          else { round++; chosen = -1; }
        }
        h += 50;
      }
      return h;
    },
  });
}
