// 节庆在界面层的接入：当前节日、场景装扮。
import { activeFestivals, todayYMD, type FestivalView } from '../../core/festival';
import { lunarText, toLunar } from '../../core/lunar';
import type { App } from '../app';
import { LW } from '../app';
import { drawFirework, drawLantern } from '../art';
import { type Rect, type Ui } from '../ui';

export interface FestivalNow { id: string; active: boolean; view: FestivalView; label: string }

let cacheKey = '';
let cache: FestivalNow | null = null;
export function currentFestival(app: App): FestivalNow | null {
  const st = app.session?.state;
  if (!st) return null;
  const today = todayYMD(st, app.plat.now());
  const key = `${today.y}-${today.m}-${today.d}-${st.mode}-${Object.keys(st.festival.done).length}`;
  if (key !== cacheKey) {
    cacheKey = key;
    const list = activeFestivals(st, today);
    if (!list.length) cache = null;
    else {
      const v = list[0];
      const l = toLunar(today.y, today.m, today.d);
      const open = v.stages.filter((s) => s.status === 'open');
      cache = { id: v.def.id, active: true, view: v, label: `${v.def.name} · ${lunarText(l)}${open.length ? ` · ${open.length} 件可做` : ''}` };
    }
  }
  return cache;
}

export function festivalDecor(app: App, ui: Ui, f: FestivalNow, r: Rect): void {
  const c = ui.ctx, t = app.t;
  const decor = f.view.def.decor;
  const y0 = app.safeTop + 62, h = 26;
  const bg = decor === 'spring' ? ['#b8342a', '#8a2420'] : decor === 'qingming' ? ['#6a9a58', '#4a7a3e'] : decor === 'duanwu' ? ['#4f8a4a', '#366a38'] : ['#c8963a', '#9a6e24'];
  const g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]);
  c.fillStyle = g; c.fillRect(0, y0, LW, h);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, y0, LW, 1);
  // 两侧装饰
  for (let i = 0; i < 3; i++) {
    const lx = 14 + i * 26, rx = LW - 14 - i * 26;
    if (decor === 'spring') { drawLantern(c, lx, y0 + 12, 13, t + i, '#e8553a'); drawLantern(c, rx, y0 + 12, 13, t + i + 1, '#e8553a'); }
    else if (decor === 'duanwu') { c.fillStyle = '#9acb70'; c.beginPath(); c.ellipse(lx, y0 + 12, 3, 8, 0.1 * i, 0, 6.3); c.ellipse(rx, y0 + 12, 3, 8, -0.1 * i, 0, 6.3); c.fill(); }
    else if (decor === 'zhongqiu') { c.fillStyle = '#fff2b0'; c.beginPath(); c.arc(lx, y0 + 13, 5, 0, 6.3); c.arc(rx, y0 + 13, 5, 0, 6.3); c.fill(); }
    else { c.strokeStyle = '#bde0a0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx, y0); c.quadraticCurveTo(lx + 3, y0 + 12, lx, y0 + 22); c.moveTo(rx, y0); c.quadraticCurveTo(rx - 3, y0 + 12, rx, y0 + 22); c.stroke(); }
  }
  ui.text(f.label, LW / 2, y0 + h / 2, { size: 13, bold: true, color: '#fff', align: 'center', base: 'middle', max: LW - 150 });
  if (ui.hit('festival:banner', f.label, 70, y0, LW - 140, h)) { app.tab = 'quest'; app.sel.questTab = 1; app.sfx('tap'); }
  // 除夕、元宵夜：天上有烟花
  if (decor === 'spring' && f.view.stages.some((s) => (s.stage.id === 'nianyefan' || s.stage.id === 'yuanxiao') && s.status !== 'locked')) {
    for (let i = 0; i < 3; i++) drawFirework(c, 60 + i * 130, r.y + 36 + (i % 2) * 20, t + i * 0.6, i + 3);
  }
}
export { todayYMD };
