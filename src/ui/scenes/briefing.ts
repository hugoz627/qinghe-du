// 田、镇两页下半屏的"今日简报"：当前目标、天气影响、换季提醒、居民动态。
import { DAYS_PER_SEASON, SEASON_NAMES, dateOf } from '../../core/calendar';
import { objectiveProgress } from '../../core/chapters';
import { CHAPTERS } from '../../core/data/chapters';
import { CROP_BY_ID } from '../../core/data/goods';
import { RESIDENTS } from '../../core/data/residents';
import { BUILDING_BY_ID } from '../../core/data/buildings';
import { isRipe } from '../../core/farm';
import { postName } from '../../core/residents';
import { foodNeed, foodStock, goodsCount, popCapacity, storageCap } from '../../core/state';
import { WEATHER_NAMES } from '../../core/tick';
import type { GameState } from '../../core/types';
import type { App } from '../app';
import { drawIcon } from '../gfx/icons';
import { drawPortraitCard } from '../gfx/people';
import { Pen } from '../gfx/pen';
import { C, type Ui } from '../ui';

const WEATHER_TIP: Record<string, string> = {
  sunny: '晴：没有渠灌的田要靠人浇水，作物才会长。',
  cloudy: '阴：和晴天一样，需要浇水。',
  rain: '雨：全部田地自动得水，今天不用浇。',
  storm: '暴雨：全部田地得水；秋汛前要看堤堰修得怎样。',
  drought: '旱：渠灌覆盖减半，多留心手浇。',
  snow: '雪：越冬的作物照常得水，别的作物歇着。',
};

function seasonRisk(st: GameState): { total: number; risky: number; left: number } {
  const d = dateOf(st.day);
  const left = DAYS_PER_SEASON - d.dayOfSeason;
  const nextSeason = (d.season + 1) % 4;
  let total = 0, risky = 0;
  for (const p of st.plots) {
    if (!p.crop) continue;
    total++;
    const c = CROP_BY_ID[p.crop];
    if (!c.seasons.includes(nextSeason) && !isRipe(p) && c.days - p.growth > left) risky++;
  }
  return { total, risky, left };
}

/** 在 (x,y,w,h) 里画简报。内容超出会自动滚动。 */
export function drawBriefing(app: App, ui: Ui, x: number, y: number, w: number, h: number, key: string): void {
  const st = app.session!.state;
  const d = dateOf(st.day);
  const ch = CHAPTERS[st.chapter];
  const lines: { h: number; draw: (yy: number) => void }[] = [];
  const pad = 10, iw = w - pad * 2;

  // 目标
  if (ch) {
    const todo = ch.objectives.filter((o) => !objectiveProgress(st, o).done).slice(0, 3);
    const hh = 34 + Math.max(1, todo.length) * 30;
    lines.push({ h: hh, draw: (yy) => {
      ui.rrect(x, yy, w, hh - 6, 10, 'rgba(255,250,240,0.95)', C.line);
      ui.text(`${ch.title.split(' ')[0]} · 眼下要做`, x + pad, yy + 8, { size: 13, bold: true, color: C.greenD });
      if (!todo.length) ui.text(st.chapterStage === 'finale' ? '目标都达成了，去"事"里做决定。' : '本章目标已达成。', x + pad, yy + 32, { size: 12.5, color: C.ink2 });
      todo.forEach((o, i) => {
        const p = objectiveProgress(st, o);
        ui.text(o.text, x + pad, yy + 30 + i * 30, { size: 12.5, max: iw - 60 });
        ui.text(`${Math.min(Math.floor(p.cur), p.target)}/${p.target}`, x + w - pad, yy + 30 + i * 30, { size: 11.5, color: C.ink2, align: 'right' });
        ui.bar(x + pad, yy + 48 + i * 30, iw, 4, p.cur / p.target, C.gold);
      });
    } });
  } else {
    lines.push({ h: 66, draw: (yy) => { ui.rrect(x, yy, w, 60, 10, 'rgba(255,250,240,0.95)', C.line); ui.para('渡口复开之后，日子还长。事件与节庆照常到来，居民的故事还可以再听。', x + pad, yy + 10, iw, { size: 12.5, lh: 18, color: C.ink2 }); } });
  }
  // 天气 + 换季
  const risk = seasonRisk(st);
  const tipH = ui.paraHeight(WEATHER_TIP[st.weather], iw - 22, 12.5, 18) + ui.paraHeight(`距${SEASON_NAMES[(d.season + 1) % 4]}季还有 ${risk.left} 日${risk.risky ? `；${risk.risky} 块田的作物来不及熟，会在换季时枯死。` : '。'}`, iw - 22, 12.5, 18);
  lines.push({ h: tipH + 36, draw: (yy) => {
    ui.rrect(x, yy, w, tipH + 30, 10, 'rgba(255,250,240,0.95)', C.line);
    drawIcon(ui.ctx, st.weather === 'sunny' ? 'sun' : st.weather === 'cloudy' ? 'cloud' : st.weather === 'snow' ? 'snow' : st.weather === 'drought' ? 'drought' : 'rain', x + pad, yy + 8, 15);
    ui.text(`今日${WEATHER_NAMES[st.weather]}`, x + pad + 20, yy + 8, { size: 13, bold: true });
    let hh = ui.para(WEATHER_TIP[st.weather], x + pad, yy + 28, iw, { size: 12.5, lh: 18, color: C.ink2 });
    ui.para(`距${SEASON_NAMES[(d.season + 1) % 4]}季还有 ${risk.left} 日${risk.risky ? `；${risk.risky} 块田的作物来不及熟，会在换季时枯死。` : '。'}`, x + pad, yy + 28 + hh, iw, { size: 12.5, lh: 18, color: risk.risky ? C.red : C.ink2 });
  } });
  // 仓、人、口粮
  lines.push({ h: 64, draw: (yy) => {
    ui.rrect(x, yy, w, 58, 10, 'rgba(255,250,240,0.95)', C.line);
    const cap = storageCap(st);
    const cols = [
      ['仓容', `${goodsCount(st)}/${cap > 1e8 ? '∞' : cap}`], ['人口', `${st.pop}/${popCapacity(st)}`], ['口粮', `${Math.floor(foodStock(st))}份`], ['日耗', `${foodNeed(st).toFixed(1)}份`],
    ];
    cols.forEach(([k, v], i) => { const cx = x + (w / 4) * (i + 0.5); ui.text(k, cx, yy + 10, { size: 11, color: C.ink3, align: 'center' }); ui.text(v, cx, yy + 30, { size: 14, bold: true, align: 'center' }); });
  } });
  // 居民动态
  const present = RESIDENTS.filter((r) => st.residents[r.id].present);
  lines.push({ h: 30 + present.length * 34, draw: (yy) => {
    ui.rrect(x, yy, w, 24 + present.length * 34, 10, 'rgba(255,250,240,0.95)', C.line);
    ui.text('居民动态', x + pad, yy + 6, { size: 13, bold: true });
    present.forEach((r, i) => {
      const rs = st.residents[r.id];
      drawPortraitCard(new Pen(ui.ctx), r.id, x + pad, yy + 26 + i * 34, 28);
      let act = postName(rs.post);
      if (rs.post && rs.post !== 'farm') { const b = st.buildings.find((bb) => bb && bb.id === rs.post && bb.level > 0); act += b && BUILDING_BY_ID[rs.post].recipes ? `：${BUILDING_BY_ID[rs.post].recipes![b.recipe]?.name ?? ''}` : ''; }
      ui.text(r.name, x + pad + 36, yy + 26 + i * 34, { size: 12.5, bold: true });
      ui.text(act, x + pad + 36, yy + 43 + i * 34, { size: 11.5, color: rs.post ? C.greenD : C.ink3, max: iw - 120 });
      ui.text(`信赖 ${Math.round(rs.trust)}`, x + w - pad, yy + 34 + i * 34, { size: 11, color: C.ink3, align: 'right' });
    });
  } });
  // 近况
  const recent = st.log.slice(-4).reverse();
  if (recent.length) lines.push({ h: 30 + recent.length * 20, draw: (yy) => {
    ui.rrect(x, yy, w, 24 + recent.length * 20, 10, 'rgba(255,250,240,0.95)', C.line);
    ui.text('近况', x + pad, yy + 6, { size: 13, bold: true });
    recent.forEach((l, i) => ui.text(l.text, x + pad, yy + 28 + i * 20, { size: 12, color: C.ink2, max: iw }));
  } });

  const total = lines.reduce((n, l) => n + l.h, 0);
  ui.scrollArea(key, x - 2, y, w + 4, h, total + 8, () => {
    let yy = y;
    for (const l of lines) { l.draw(yy); yy += l.h; }
  }, '#f1e5c4');
}
