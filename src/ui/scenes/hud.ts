import { dateOf, SEASON_NAMES, eraYearName } from '../../core/calendar';
import { WEATHER_NAMES } from '../../core/tick';
import { TRIAL_SPEEDS, trialSetSpeed } from '../../core/trial';
import { foodStock, goodsCount, storageCap } from '../../core/state';
import type { App } from '../app';
import { LW, RAIL } from '../app';
import { INK, Pen } from '../gfx/pen';
import { pill, woodBar } from './widgets';
import { drawIcon, drawTabIcon } from '../art';
import { C, type Ui } from '../ui';

export type TabId = 'farm' | 'town' | 'people' | 'market' | 'quest' | 'more';
export const TABS: { id: TabId; name: string }[] = [
  { id: 'farm', name: '农田' }, { id: 'town', name: '小镇' }, { id: 'people', name: '居民' },
  { id: 'market', name: '集市' }, { id: 'quest', name: '事务' }, { id: 'more', name: '更多' },
];

export function drawHud(app: App, ui: Ui): void {
  const st = app.session!.state;
  const y0 = app.safeTop;
  const p = new Pen(ui.ctx);
  woodBar(p, 0, 0, LW, y0 + 62);
  const d = dateOf(st.day);
  const wide = app.wide;
  const xs = wide ? RAIL + 14 : 10;
  p.text(`${eraYearName(d.year)}${SEASON_NAMES[d.season]} ${d.dayOfSeason}日`, xs, y0 + 17, 15, '#fff4d8', INK, 3.4, 'left', 900);
  const wk = st.weather === 'sunny' ? 'sun' : st.weather === 'cloudy' ? 'cloud' : st.weather === 'snow' ? 'snow' : st.weather === 'drought' ? 'drought' : 'rain';
  const dw = p.measure(`${eraYearName(d.year)}${SEASON_NAMES[d.season]} ${d.dayOfSeason}日`, 15, 900);
  const wx = xs + dw + 8;
  drawIcon(ui.ctx, wk, wx, y0 + 10, 15);
  p.text(WEATHER_NAMES[st.weather], wx + 19, y0 + 18, 12, '#fbe9c8', INK, 3, 'left', 800);
  // 模式标记：体验模式始终可见
  if (st.mode === 'trial') {
    const bx = wide ? wx + 70 : 184;
    p.rect(bx, y0 + 6, 66, 22, 11, p.vgrad(y0 + 6, 22, '#f6a64a', '#d9741c'), INK, 2);
    p.text('体验模式', bx + 33, y0 + 17.5, 12, '#fff', INK, 2.6, 'center', 900);
    if (ui.hit('badge:trial', '体验模式', bx, y0 + 6, 66, 22)) app.toast('体验模式：资源无限，存档与正式局隔离');
  }
  // 资源：纸药丸 + 图标 + 数
  const rich = (n: number) => n >= 99999 ? '∞' : n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(Math.floor(n));
  const items: [string, string][] = [['coin', rich(st.coin)], ['wood', rich(st.items.wood ?? 0)], ['stone', rich(st.items.stone ?? 0)], ['heart', String(Math.round(st.morale))], ['people', String(st.pop)], ['food', String(Math.floor(foodStock(st)))]];
  const gap = wide ? 10 : 3, pw = wide ? 72 : 56, x1 = xs;
  items.forEach(([icon, v], k) => {
    const x = x1 + k * (pw + gap), y = y0 + 34;
    pill(p, x, y, pw, 22);
    drawIcon(ui.ctx, icon, x + 5, y + 4, 14);
    p.text(v, x + 22, y + 11.5, 12, INK, undefined, 0, 'left', 900);
  });
  void goodsCount; void storageCap;
  // 暂停/倍速
  const sp = st.mode === 'trial' ? st.trial!.speed : st.flags['speed2'] ? 2 : 1;
  if (ui.button('hud:pause', app.paused ? '▶' : '❚❚', LW - 100, y0 + 6, 40, 26, { fill: app.paused ? C.orange : '#8a6a48', size: 12 })) app.paused = !app.paused;
  if (ui.button('hud:speed', `${sp}×`, LW - 56, y0 + 6, 46, 26, { fill: C.greenD, size: 12 })) {
    if (st.mode === 'trial') { const i = TRIAL_SPEEDS.indexOf(sp); trialSetSpeed(st, TRIAL_SPEEDS[(i + 1) % TRIAL_SPEEDS.length]); }
    else st.flags['speed2'] = st.flags['speed2'] ? false : true;
  }
  if (app.paused) p.text('已暂停', LW - 80, y0 + 46, 11, '#ffd27a', INK, 3, 'center', 900);
}

export function drawTabs(app: App, ui: Ui, tabs: typeof TABS): void {
  const st = app.session!.state;
  const wide = app.wide;
  const h = wide ? app.LH - 62 - app.safeTop : 62 + app.safeBottom, y = wide ? 62 + app.safeTop : app.LH - h;
  const p = new Pen(ui.ctx);
  if (wide) { woodBar(p, 0, y, RAIL, h); ui.rect(RAIL - 2, y, 2, h, 'rgba(60,34,16,0.55)'); }
  else woodBar(p, 0, y, LW, h);
  const w = wide ? RAIL : LW / tabs.length, th = wide ? 70 : h;
  tabs.forEach((t, i) => {
    const on = app.tab === t.id;
    const x = wide ? 0 : i * w, ty = wide ? y + 10 + i * (th + 6) : y;
    if (on) { p.rect(x + 5, ty + 4, w - 10, (wide ? th : 52) - 2, 12, p.vgrad(ty, th, '#fff2c8', '#f0cf84'), INK, 2.2); }
    drawTabIcon(ui.ctx, t.id, x + w / 2, ty + 22, 26, on ? C.greenD : '#fbe9c8', on ? '#c9a040' : '#e0b878');
    p.text(t.name, x + w / 2, ty + 48, 12.5, on ? INK : '#fff2d6', on ? undefined : INK, on ? 0 : 3, 'center', 900);
    const dot = (t.id === 'quest' && (st.events.pending.length > 0 || st.chapterStage === 'finale' || !!(app.session && activityOpen(app))));
    if (dot) p.circle(x + w / 2 + 15, ty + 10, 5, '#e8402a', INK, 1.8);
    if (ui.hit('tab:' + t.id, t.name, x, ty, w, wide ? th : h)) { app.tab = t.id; app.sfx('tap'); }
  });
}
function activityOpen(app: App): boolean { const st = app.session!.state; return !!st.activity && st.activity.stage === 0; }
