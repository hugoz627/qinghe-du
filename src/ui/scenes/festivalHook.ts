// 节庆在界面层的接入：当前节日、场景装扮。
import { activeFestivals, todayYMD, type FestivalView } from '../../core/festival';
import { lunarText, toLunar } from '../../core/lunar';
import type { App } from '../app';
import { LW } from '../app';
import { lantern } from '../gfx/buildings';
import { drawFest } from '../gfx/scenery';
import { mugwort } from '../gfx/festival';
import { INK, Pen } from '../gfx/pen';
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
  const t = app.t, p = new Pen(ui.ctx);
  const decor = f.view.def.decor;
  const y0 = app.safeTop + 62, h = 26;
  const cols: Record<string, [string, string]> = { spring: ['#e8553a', '#a82c20'], qingming: ['#7ab560', '#4f8a40'], duanwu: ['#5aa04f', '#3a7a3a'], zhongqiu: ['#e0a43c', '#b0761c'] };
  const [c1, c2] = cols[decor] ?? cols.spring;
  // 布幡：红布 + 金边 + 下沿锯齿，两头挂灯
  p.path(`M0 ${y0} H${LW} V${y0 + h - 6} ${Array.from({ length: Math.ceil(LW / 22) }, (_, i) => `L${LW - i * 22 - 11} ${y0 + h} L${LW - (i + 1) * 22} ${y0 + h - 6}`).join(' ')} Z`, p.vgrad(y0, h, c1, c2), INK, 2);
  p.seg(0, y0 + 3, LW, y0 + 3, 'rgba(255,230,160,0.7)', 1.6);
  for (const x of [16, 40, LW - 16, LW - 40]) {
    if (decor === 'spring') { if (!drawFest(p, 'window', x, y0 + 13, 0.7)) lantern(p, x, y0 + 8, 0.62); }
    else if (decor === 'zhongqiu') p.circle(x, y0 + 13, 5, p.radial(x - 1, y0 + 12, 8, '#fff6c8', '#f2c85a'), INK, 1.4);
    else if (decor === 'duanwu') mugwort(p, x, y0 + 22);
    else { p.path(`M${x} ${y0} q${Math.sin(t + x) * 3} 12 0 22`, undefined, '#bde0a0', 1.8); }
  }
  p.text(f.label, LW / 2, y0 + h / 2 + 0.5, 13, '#fff6dc', INK, 3.4, 'center', 900);
  if (ui.hit('festival:banner', f.label, 70, y0, LW - 140, h)) { app.tab = 'quest'; app.sel.questTab = 1; app.sfx('tap'); }
}
export { todayYMD };
