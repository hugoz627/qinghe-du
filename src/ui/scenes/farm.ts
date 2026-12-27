import { DAYS_PER_SEASON, SEASON_NAMES, dateOf } from '../../core/calendar';
import { CROP_BY_ID } from '../../core/data/goods';
import { FARM_COLS, FARM_ROWS } from '../../core/data/buildings';
import { RESIDENTS } from '../../core/data/residents';
import {
  canPlant, clearCrop, expectedYield, fertilize, fertilizeAll, harvest, harvestAll, inSeason, isCanalWatered, isRipe,
  plant, plantAll, reclaim, reclaimCost, unlockedCrops, water, waterAll,
} from '../../core/farm';
import { farmers } from '../../core/residents';
import { buildingLevel, itemCount } from '../../core/state';
import type { App } from '../app';
import { LW } from '../app';
import { drawBuilding, drawCrop, drawDrop, drawFence, drawFlowers, drawGrassTuft, drawHills, drawSoil, drawTree, drawWalker } from '../art';
import { C, type Rect, type Ui } from '../ui';
import { drawBriefing } from './briefing';

const CELL = 56, GAP = 3;
const FAM: Record<string, string> = { grain: '谷', veg: '菜', legume: '豆', melon: '瓜', fiber: '麻', leaf: '茶', herb: '药' };

function scenery(app: App, ui: Ui, x: number, y: number, w: number, h: number): void {
  const st = app.session!.state, c = ui.ctx;
  const season = dateOf(st.day).season;
  drawHills(c, x, y, w, h, season);
  // 地面
  c.fillStyle = ['#a9c58a', '#8fbb6a', '#c9a86a', '#dfe3e0'][season]; c.fillRect(x, y + h - 14, w, 14);
  // 农舍 + 树
  drawBuilding(c, x + 14, y + h - 62, 56, 'house', Math.min(3, buildingLevel(st, 'house') + 1), '#b88c5a', app.t);
  drawTree(c, x + 92, y + h - 10, 34, season, 1, app.t);
  drawTree(c, x + w - 80, y + h - 8, 30, season, 4, app.t);
  drawTree(c, x + w - 44, y + h - 12, 38, season, 7, app.t);
  drawFence(c, x + 110, y + h - 4, w - 210, '#8a6a48');
  for (let i = 0; i < 6; i++) { drawGrassTuft(c, x + 120 + i * 33, y + h - 8, season, i); if (i % 2 === 0) drawFlowers(c, x + 130 + i * 33, y + h - 6, season, i); }
  // 炊烟
  if (st.pop > 0) { c.strokeStyle = 'rgba(150,150,150,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 60, y + h - 62); c.bezierCurveTo(x + 66, y + h - 74, x + 54, y + h - 84, x + 64 + Math.sin(app.t) * 4, y + h - 96); c.stroke(); }
  // 下田的人在田埂上来回走动
  const fs = farmers(st);
  const present = RESIDENTS.filter((r) => st.residents[r.id].present);
  present.forEach((r, i) => {
    const working = fs.includes(r.id);
    const speed = working ? 22 : 9;
    const span = w - 140;
    const ph = (app.t * speed + i * 83) % (span * 2);
    const px = x + 80 + (ph < span ? ph : span * 2 - ph);
    const dir = ph < span ? 1 : -1;
    drawWalker(c, px, y + h + (working ? 0 : -3) - (working ? 6 : 3), 15, r.look, app.t + i, dir, working);
  });
}

export function drawFarm(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const d = dateOf(st.day);
  const gw = FARM_COLS * CELL + (FARM_COLS - 1) * GAP;
  const gh = FARM_ROWS * CELL + (FARM_ROWS - 1) * GAP;
  const SB = Math.max(70, Math.min(110, r.h - gh - 250));
  scenery(app, ui, 0, r.y, LW, SB);
  const gx = 24 + (LW - 24 - gw - 12) / 2, gy = r.y + SB + 8;
  // 河岸
  ui.rrect(gx - 22, gy - 4, 16, gh + 8, 8, C.water);
  ui.ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ui.ctx.lineWidth = 1.2; ui.ctx.beginPath();
  for (let i = 0; i < 6; i++) { const yy = gy + ((i * 50 + app.t * 20) % gh); ui.ctx.moveTo(gx - 19, yy); ui.ctx.lineTo(gx - 10, yy + 3); }
  ui.ctx.stroke();
  ui.rrect(gx - 6, gy - 6, gw + 12, gh + 12, 10, 'rgba(110,90,56,0.55)');
  let ripeN = 0, dryN = 0, emptyN = 0;
  const festive = app.festive;
  for (let i = 0; i < st.plots.length; i++) {
    const p = st.plots[i];
    const col = i % FARM_COLS, row = Math.floor(i / FARM_COLS);
    const x = gx + col * (CELL + GAP), y = gy + row * (CELL + GAP);
    const canal = isCanalWatered(st, i);
    const wetNow = p.wet || canal || st.weather === 'rain' || st.weather === 'storm' || st.weather === 'snow';
    drawSoil(ui.ctx, x, y, CELL, CELL, p.fert, p.cleared && wetNow, p.cleared, d.season);
    if (d.season === 3 && p.cleared) { ui.ctx.fillStyle = 'rgba(255,255,255,0.28)'; ui.ctx.fillRect(x, y, CELL, CELL); }
    const ripe = isRipe(p);
    if (p.crop) {
      const c = CROP_BY_ID[p.crop];
      drawCrop(ui.ctx, x + CELL / 2, y + CELL / 2 - 2, CELL * 0.95, c, Math.min(1, p.growth / c.days), ripe, app.t);
      if (ripe) ripeN++;
      else if (!wetNow) { dryN++; drawDrop(ui.ctx, x + 10, y + 10, 5, '#d8d0b8'); }
    } else if (p.cleared) emptyN++;
    if (canal && p.cleared) { ui.ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ui.ctx.lineWidth = 1; ui.ctx.beginPath(); ui.ctx.moveTo(x + 4, y + 6); ui.ctx.lineTo(x + CELL - 4, y + 6); ui.ctx.stroke(); drawDrop(ui.ctx, x + CELL - 10, y + 10, 3.5, 'rgba(255,255,255,0.85)'); }
    if (festive && p.cleared && (i % 5 === 0)) { ui.ctx.fillStyle = '#c8382c'; ui.ctx.fillRect(x + 2, y + 2, 3, 10); ui.ctx.fillRect(x + 2, y + 2, 10, 3); }
    if (app.sel.plot === i) { ui.ctx.strokeStyle = '#fff'; ui.ctx.lineWidth = 3; ui.ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3); ui.ctx.strokeStyle = C.orange; ui.ctx.lineWidth = 1.5; ui.ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3); }
    if (ui.hit('plot:' + i, p.cleared ? (p.crop ? CROP_BY_ID[p.crop].name : '空田') : '荒地', x, y, CELL, CELL)) onPlotTap(app, i);
  }
  // 面板
  const py = gy + gh + 14;
  const ph = r.y + r.h - py + 2;
  ui.rrect(8, py, LW - 16, ph, 12, 'rgba(244,236,216,0.93)', C.line);
  const bw = (LW - 16 - 24 - 3 * 6) / 4;
  const by = py + 8;
  if (ui.button('farm:water', '全部浇水', 20, by, bw, 40, { fill: C.waterD, size: 13, sub: dryN ? `${dryN} 块缺水` : '无需', disabled: !dryN })) { const n = waterAll(st); app.toast(`浇了 ${n} 块`); app.sfx('water'); app.touch(); }
  if (ui.button('farm:harvest', '全部收获', 20 + (bw + 6), by, bw, 40, { fill: C.gold, size: 13, sub: ripeN ? `${ripeN} 块熟了` : '未熟', disabled: !ripeN })) { const n = harvestAll(st); app.toast(`收了 ${n} 份`); app.sfx('harvest'); app.touch(); }
  if (ui.button('farm:fert', '全部施肥', 20 + (bw + 6) * 2, by, bw, 40, { fill: '#7a5a3a', size: 13, sub: `存肥 ${itemCount(st, 'fert')}`, disabled: itemCount(st, 'fert') <= 0 })) { const n = fertilizeAll(st); app.toast(`施了 ${n} 块`); app.touch(); }
  if (ui.button('farm:buyfert', '买肥', 20 + (bw + 6) * 3, by, bw, 40, { fill: C.ink2, size: 13, sub: '7 文/份', disabled: st.coin < 7 })) {
    if (st.coin >= 7) { st.coin -= 7; st.items.fert = (st.items.fert ?? 0) + 1; app.sfx('coin'); app.touch(); }
  }
  let y = by + 50;
  const i = app.sel.plot;
  if (i < 0) {
    ui.text(`${SEASON_NAMES[d.season]}季第 ${d.dayOfSeason}/${DAYS_PER_SEASON} 日 · 已开垦 ${st.plots.filter((p) => p.cleared).length}/${st.plots.length} · 空田 ${emptyN}`, 20, y, { size: 12, color: C.ink2 });
    drawBriefing(app, ui, 16, y + 20, LW - 32, py + ph - (y + 20) - 8, 'brief-farm');
    return;
  }
  const p = st.plots[i];
  if (!p.cleared) {
    const cost = reclaimCost(st);
    ui.text(`第 ${i + 1} 块荒地`, 20, y, { size: 15, bold: true });
    ui.para('杂草及腰，石头不少。开垦后可播种，肥力随机。', 20, y + 24, LW - 40, { size: 12.5, color: C.ink2 });
    if (ui.button('farm:reclaim', '开荒', 20, y + 52, LW - 40, 40, { fill: C.green, sub: `${cost} 文`, disabled: st.coin < cost })) { if (reclaim(st, i)) { app.sfx('plant'); app.touch(); } }
    if (ui.button('farm:back', '返回简报', 20, y + 100, LW - 40, 30, { fill: C.ink3, size: 13 })) app.sel.plot = -1;
    return;
  }
  ui.text(`第 ${i + 1} 块田  肥力 ${Math.round(p.fert)}${p.prevFamily ? '  前茬：' + FAM[p.prevFamily] : ''}`, 20, y, { size: 14, bold: true });
  if (ui.button('farm:back', '简报', LW - 76, y - 4, 56, 26, { fill: C.ink3, size: 12 })) app.sel.plot = -1;
  y += 24;
  if (p.crop) {
    const c = CROP_BY_ID[p.crop];
    ui.text(`${c.name}：${Math.min(p.growth, c.days)}/${c.days} 日${isRipe(p) ? '（可收）' : ''}  预计收 ${expectedYield(st, p, p.crop)} 份`, 20, y, { size: 13, color: C.ink2 });
    ui.bar(20, y + 22, LW - 40, 8, p.growth / c.days, C.green);
    const half = (LW - 40 - 12) / 3;
    if (isRipe(p) && ui.button('farm:h1', '收获', 20, y + 38, half, 36, { fill: C.gold })) { harvest(st, i); app.sfx('harvest'); app.touch(); }
    if (ui.button('farm:w1', '浇水', 20 + (half + 6), y + 38, half, 36, { fill: C.waterD, disabled: p.wet })) { water(st, i); app.sfx('water'); app.touch(); }
    if (ui.button('farm:f1', '施肥', 20 + (half + 6) * 2, y + 38, half, 36, { fill: '#7a5a3a', disabled: itemCount(st, 'fert') <= 0 || p.fert >= 100 })) { fertilize(st, i); app.touch(); }
    if (ui.button('farm:x1', '铲除', 20, y + 80, LW - 40, 30, { fill: C.ink3, size: 13 })) { clearCrop(st, i); app.touch(); }
    return;
  }
  ui.text('选一种作物播下去', 20, y, { size: 13, color: C.ink2 });
  if (ui.button('farm:all', app.sel.farmAll ? '整片：开' : '整片：关', LW - 112, y - 5, 92, 26, { fill: app.sel.farmAll ? C.orange : C.ink3, size: 12 })) app.sel.farmAll = !app.sel.farmAll;
  y += 24;
  const list = unlockedCrops(st);
  const cw = (LW - 40 - 6) / 2;
  ui.scrollArea('plantlist', 14, y - 2, LW - 28, py + ph - y - 6, Math.ceil(list.length / 2) * 44 + 4, () => {
    list.forEach((id, k) => {
      const c = CROP_BY_ID[id];
      const x = 20 + (k % 2) * (cw + 6), yy = y + Math.floor(k / 2) * 44;
      const ok = canPlant(st, i, id);
      const season = inSeason(st, id);
      const sub = season ? `${c.days}日 · 收${expectedYield(st, p, id)} · 价${c.price} · 种${c.seed}` : `不是${c.seasons.map((s) => SEASON_NAMES[s]).join('')}季`;
      if (ui.button('plant:' + id, c.name, x, yy, cw, 40, { fill: ok ? C.green : '#c9bfa4', text: ok ? '#fff' : '#7a7260', sub, size: 14, disabled: !ok })) {
        if (app.sel.farmAll) { const n = plantAll(st, id); app.toast(`播了 ${n} 块${c.name}`); } else plant(st, i, id);
        app.sfx('plant'); app.touch();
      }
    });
  });
}

function onPlotTap(app: App, i: number): void {
  const st = app.session!.state;
  const p = st.plots[i];
  app.sfx('tap');
  if (p.cleared && p.crop && isRipe(p)) { harvest(st, i); app.sfx('harvest'); app.touch(); app.sel.plot = i; return; }
  if (p.cleared && p.crop && !p.wet && app.sel.plot === i) { water(st, i); app.sfx('water'); app.touch(); return; }
  app.sel.plot = i;
}
