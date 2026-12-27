import { dateOf, SEASON_NAMES, eraYearName } from '../../core/calendar';
import { WEATHER_NAMES } from '../../core/tick';
import { TRIAL_SPEEDS, trialSetSpeed } from '../../core/trial';
import { foodStock, goodsCount, storageCap } from '../../core/state';
import type { App } from '../app';
import { LW } from '../app';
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
  ui.rect(0, 0, LW, y0 + 62, 'rgba(244,236,216,0.94)');
  ui.rect(0, y0 + 61, LW, 1, C.line);
  const d = dateOf(st.day);
  ui.text(`${eraYearName(d.year)}${SEASON_NAMES[d.season]} ${d.dayOfSeason}日`, 10, y0 + 7, { size: 14, bold: true });
  const wk = st.weather === 'sunny' ? 'sun' : st.weather === 'cloudy' ? 'cloud' : st.weather === 'snow' ? 'snow' : st.weather === 'drought' ? 'drought' : 'rain';
  drawIcon(ui.ctx, wk, 138, y0 + 8, 14);
  ui.text(WEATHER_NAMES[st.weather], 154, y0 + 9, { size: 12, color: C.ink2 });
  // 模式标记：体验模式始终可见
  if (st.mode === 'trial') {
    ui.rrect(184, y0 + 5, 66, 22, 11, C.orange);
    ui.text('体验模式', 217, y0 + 16, { size: 12, bold: true, color: '#fff', align: 'center', base: 'middle' });
    if (ui.hit('badge:trial', '体验模式', 184, y0 + 5, 66, 22)) app.toast('体验模式：资源无限，存档与正式局隔离');
  }
  // 资源
  const chip = (icon: string, v: string, x: number, label: string) => {
    drawIcon(ui.ctx, icon, x, y0 + 36, 13);
    ui.text(v, x + 16, y0 + 36, { size: 12, bold: true, color: C.ink });
    void label;
  };
  const rich = (n: number) => n >= 99999 ? '∞' : n >= 10000 ? (n / 10000).toFixed(1) + '万' : String(Math.floor(n));
  chip('coin', rich(st.coin), 10, '钱');
  chip('wood', rich(st.items.wood ?? 0), 78, '木');
  chip('stone', rich(st.items.stone ?? 0), 136, '石');
  chip('heart', String(Math.round(st.morale)), 194, '民心');
  chip('people', String(st.pop), 244, '人口');
  chip('food', String(Math.floor(foodStock(st))), 294, '口粮');
  void goodsCount; void storageCap;
  // 暂停/倍速
  const sp = st.mode === 'trial' ? st.trial!.speed : st.flags['speed2'] ? 2 : 1;
  if (st.mode !== 'trial') { /* 正式模式没有标记 */ }
  if (ui.button('hud:pause', app.paused ? '▶' : '❚❚', LW - 100, y0 + 4, 40, 24, { fill: app.paused ? C.orange : C.ink2, size: 12 })) app.paused = !app.paused;
  if (ui.button('hud:speed', `${sp}×`, LW - 56, y0 + 4, 46, 24, { fill: C.greenD, size: 12 })) {
    if (st.mode === 'trial') { const i = TRIAL_SPEEDS.indexOf(sp); trialSetSpeed(st, TRIAL_SPEEDS[(i + 1) % TRIAL_SPEEDS.length]); }
    else st.flags['speed2'] = st.flags['speed2'] ? false : true;
  }
  if (app.paused) ui.text('已暂停', LW - 100, y0 + 35, { size: 11, color: C.orange, bold: true });
}

export function drawTabs(app: App, ui: Ui, tabs: typeof TABS): void {
  const st = app.session!.state;
  const h = 62 + app.safeBottom, y = app.LH - h;
  ui.rect(0, y, LW, h, 'rgba(244,236,216,0.97)'); ui.rect(0, y, LW, 1, C.line);
  const w = LW / tabs.length;
  tabs.forEach((t, i) => {
    const on = app.tab === t.id;
    if (on) ui.rrect(i * w + 5, y + 5, w - 10, 50, 12, 'rgba(93,138,74,0.18)');
    drawTabIcon(ui.ctx, t.id, i * w + w / 2, y + 22, 26, on ? C.greenD : C.ink2, on ? '#c9a040' : '#a89a80');
    ui.text(t.name, i * w + w / 2, y + 47, { size: 12, bold: true, color: on ? C.greenD : C.ink2, align: 'center', base: 'middle' });
    const dot = (t.id === 'quest' && (st.events.pending.length > 0 || st.chapterStage === 'finale' || !!(app.session && activityOpen(app))));
    if (dot) { ui.ctx.fillStyle = C.red; ui.ctx.beginPath(); ui.ctx.arc(i * w + w / 2 + 14, y + 10, 4.5, 0, 6.3); ui.ctx.fill(); }
    if (ui.hit('tab:' + t.id, t.name, i * w, y, w, h)) { app.tab = t.id; app.sfx('tap'); }
  });
}
function activityOpen(app: App): boolean { const st = app.session!.state; return !!st.activity && st.activity.stage === 0; }
