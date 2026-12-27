import { sceneryVersion } from '../gfx/scenery';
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
import { LW, setLW } from '../app';
import { blit, sprite } from '../gfx/cache';
import { drawBuildingAnim, drawBuildingStatic, SPRITE_BOX } from '../gfx/buildings';
import { CROP_BOX, cropStage, drawCropStatic } from '../gfx/crops';
import { drawField, drawWild, FIELD } from '../gfx/field';
import { cropSprite } from '../gfx/scenery';
import { drawCanal, drawFarmBg, drawFarmLive, drawFly, drop, glint } from '../gfx/farmscape';
import { drawFigure } from '../gfx/people';
import { bigMoon, fireworks, glow, kite, lanternString, mugwort, nightWash } from '../gfx/festival';
import { INK, Pen } from '../gfx/pen';
import { GOLD } from '../gfx/palette';
import { C, type Rect, type Ui } from '../ui';
import { drawBriefing } from './briefing';
import { paperPanel } from './widgets';
import { townEnv } from './town';

const CELL = 56, GAP = 3;
const FAM: Record<string, string> = { grain: '谷', veg: '菜', legume: '豆', melon: '瓜', fiber: '麻', leaf: '茶', herb: '药' };
/** 每块田里栽几株、栽在哪（相对格中心，后排在前）。 */
const SPOTS: Record<number, [number, number, number][]> = {
  3: [[9, -3, 0.68], [-9, 6, 0.7]],
  2: [[9, -3, 0.7], [-9, 6, 0.72]],
};
const SPOT_COUNT: Record<string, number> = { gua: 2, ma: 3, ai: 3, cha: 2 };

function scenery(app: App, ui: Ui, x: number, y: number, w: number, h: number): void {
  const st = app.session!.state, c = ui.ctx;
  const env = townEnv(app);
  const px = app.scale * app.dpr;
  c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  const p = new Pen(c);
  blit(c, sprite(`farmbg:${sceneryVersion()}:${env.season}:${env.festive}:${env.moon ? 'm' : ''}:${Math.round(w)}x${h}`, w, h, 0, 0, px, (pp) => drawFarmBg(pp, w, h, env)), 0, 0);
  drawFarmLive(p, w, h, env, app.t);
  const base = h - 14;
  // 农舍（随住宅等级）与粮仓
  const hl = Math.max(1, buildingLevel(st, 'house')), gl = Math.max(1, buildingLevel(st, 'granary'));
  const hs = sprite(`b:house:${hl}:${env.season}:${env.festive}`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, px * 0.7, (pp) => drawBuildingStatic(pp, 'house', { L: hl, season: env.season, festive: env.festive }));
  blit(c, hs, 58, base + 4, 0.7);
  p.at(58, base + 4, 0.7, () => drawBuildingAnim(p, 'house', { L: hl, season: env.season, festive: env.festive }, app.t));
  const gs = sprite(`b:granary:${gl}:${env.season}:${env.festive}`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, px * 0.7, (pp) => drawBuildingStatic(pp, 'granary', { L: gl, season: env.season, festive: env.festive }));
  blit(c, gs, w - 64, base + 4, 0.7);
  app.barn = { x: w - 64 + x, y: y + base - 14 };
  // 下田的人在田埂上来回走动
  const fs = farmers(st);
  const present = RESIDENTS.filter((r) => st.residents[r.id].present);
  present.forEach((r, i) => {
    const working = fs.includes(r.id);
    const span = w - 200, ph = (app.t * (working ? 16 : 7) + i * 83) % (span * 2);
    const fx = 110 + (ph < span ? ph : span * 2 - ph), dir = ph < span ? 1 : -1;
    drawFigure(p, r.id, fx, base + 10 + (i % 3) * 1.5, 30, { pose: working ? 'work' : 'walk', t: app.t + i, dir, expr: 'calm', seed: i });
  });
  c.restore();
}

export function drawFarm(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const d = dateOf(st.day);
  const env = townEnv(app);
  const gw = FARM_COLS * CELL + (FARM_COLS - 1) * GAP;
  const gh = FARM_ROWS * CELL + (FARM_ROWS - 1) * GAP;
  const SB = Math.max(64, Math.min(140, r.h - gh - 230));
  app.farmSB = SB; app.farmTop = r.y;
  const wide = app.wide;
  scenery(app, ui, wide ? r.x : 0, r.y, wide ? r.w : LW, SB);
  // 宽屏：田块整体放大（高度、宽度都顾及），右边留给信息栏；手机不放大
  const z = wide ? Math.max(1, Math.min(2.1, (r.h - SB - 34) / (gh + 24), (r.w - 440 - 70) / (gw + 40))) : 1;
  const blockW = (24 + gw + 12) * z, panelW = wide ? Math.max(380, Math.min(500, r.w - blockW - 90)) : 0;
  const X0 = wide ? r.x + Math.max(16, (r.w - blockW - 36 - panelW) / 2) : 0, Y0 = wide ? r.y + SB + 6 : 0;
  const gx = wide ? 24 : 24 + (LW - 24 - gw - 12) / 2, gy = wide ? 10 : r.y + SB + 10;
  app.farmGeom = { x0: X0, y0: Y0, z, gx, gy };
  const c = ui.ctx, pen = new Pen(c), px = app.scale * app.dpr * z;
  if (wide) { c.save(); c.translate(X0, Y0); c.scale(z, z); ui.ox += X0; ui.oy += Y0; ui.sc = z; }
  // 田块底：土埂 + 水渠
  pen.rect(gx - 8, gy - 8, gw + 16, gh + 16, 12, pen.vgrad(gy - 8, gh + 16, '#b98b58', '#8a6238'), INK, 2.8);
  pen.rect(gx - 5, gy - 5, gw + 10, gh + 10, 9, undefined, 'rgba(255,230,180,0.4)', 1.6);
  drawCanal(pen, gx - 24, gy - 2, 12, gh + 4, env, app.t);
  pen.rect(gx - 13, gy + gh * 0.5 - 4, 8, 8, 2, '#b8a88c', INK, 1.6);   // 引水口
  let ripeN = 0, dryN = 0, emptyN = 0;
  const festive = app.festive;
  const crops: { i: number; x: number; y: number }[] = [];
  for (let i = 0; i < st.plots.length; i++) {
    const pl = st.plots[i];
    const col = i % FARM_COLS, row = Math.floor(i / FARM_COLS);
    const x = gx + col * (CELL + GAP), y = gy + row * (CELL + GAP);
    const canal = isCanalWatered(st, i);
    const wetNow = pl.wet || canal || st.weather === 'rain' || st.weather === 'storm' || st.weather === 'snow';
    const spr = pl.cleared
      ? sprite(`field:${sceneryVersion()}:${wetNow ? 1 : 0}:${d.season}:${Math.round(pl.fert / 25)}:${canal ? 1 : 0}`, FIELD, FIELD, 0, 0, px, (pp) => drawField(pp, { wet: wetNow, season: d.season, fert: pl.fert, canal }))
      : sprite(`wild:${sceneryVersion()}:${d.season}:${i % 5}`, FIELD, FIELD, 0, 0, px, (pp) => drawWild(pp, { season: d.season, seed: i % 5 }));
    blit(c, spr, x, y);
    if (pl.crop) {
      const cd = CROP_BY_ID[pl.crop];
      const ripe = isRipe(pl);
      if (ripe) ripeN++; else if (!wetNow) dryN++;
      crops.push({ i, x, y });
    } else if (pl.cleared) emptyN++;
    if (festive && pl.cleared && i % 5 === 0) { pen.rect(x + 3, y + 3, 7, 11, 1, '#d8402c', INK, 1.2); pen.text('福', x + 6.5, y + 9, 6.5, '#ffe08a', undefined, 0, 'center', 900); }
    if (ui.hit('plot:' + i, pl.cleared ? (pl.crop ? CROP_BY_ID[pl.crop].name : '空田') : '荒地', x, y, CELL, CELL)) onPlotTap(app, i, x + CELL / 2, y + CELL / 2);
  }
  // 作物：按行从后往前画（前排盖住后排），随风摆动
  for (const { i, x, y } of crops) {
    const pl = st.plots[i], cd = CROP_BY_ID[pl.crop!];
    const ripe = isRipe(pl), stage = cropStage(Math.min(1, pl.growth / cd.days), ripe);
    const spots = SPOTS[SPOT_COUNT[pl.crop!] ?? 3];
    const wind = Math.sin(app.t * 1.5 + x * 0.04 + y * 0.02) * 0.035 + Math.sin(app.t * 0.7 + x * 0.01) * 0.02;
    const art = cropSprite(pl.crop!, stage, px * 1.18);      // 手绘作物：一格一整丛
    const spr = art ?? sprite(`crop:${pl.crop}:${stage}:${d.season}`, CROP_BOX.w, CROP_BOX.h, CROP_BOX.ox, CROP_BOX.oy, px * 0.72, (pp) => drawCropStatic(pp, pl.crop!, stage));
    const bob = ripe ? Math.abs(Math.sin(app.t * 2.4 + i)) * -1.2 : 0;
    if (ripe) { const k2 = 0.5 + 0.5 * Math.sin(app.t * 3 + i); pen.oval(x + CELL / 2, y + CELL - 9, 21, 7, `rgba(255,224,110,${0.34 + 0.2 * k2})`); pen.oval(x + CELL / 2, y + CELL - 9, 13, 4, `rgba(255,244,190,${0.4 + 0.2 * k2})`); }   // 熟了：脚下一圈金光，哪怕图上看不太出区别（比如茶）
    c.save(); c.beginPath(); c.rect(x + 2, y + 1, CELL - 4, CELL - 2); c.clip();    // 作物只长在自己的格子里
    for (const [dx, dy, sc] of art ? [[0, 0, 1.18]] as [number, number, number][] : spots) {
      const bx = x + CELL / 2 + dx, by = art ? y + CELL - 4 + bob : y + CELL / 2 + dy + 17 + bob;       // 手绘作物：根部落在格子下沿内侧，放大一点好看清
      c.save(); c.translate(bx, by); c.rotate(wind * (stage + 1) * 0.7); c.translate(-bx, -by);
      blit(c, spr, bx, by, sc);
      c.restore();
    }
    c.restore();
    if (ripe) glint(pen, x + CELL - 12, y + 12, app.t, i);
    else if (!(pl.wet || isCanalWatered(st, i) || st.weather === 'rain' || st.weather === 'storm' || st.weather === 'snow')) { drop(pen, x + 11, y + 12 + Math.sin(app.t * 3 + i) * 1.2, 4.6, '#d8d0b8'); }
  }
  // 节庆装扮
  if (app.decor) {
    const d = app.decor, t = app.t, top = r.y, bot = gy + gh + 8, hb = r.y + SB - 10;
    if (d === 'spring') { nightWash(pen, 0, top, LW, bot - top, 0.22, '30,44,120'); glow(pen, 58, hb - 16, 48, 0.58); glow(pen, LW - 64, hb - 16, 48, 0.58); lanternString(pen, 8, LW - 8, top + SB - 30, t, 9); fireworks(pen, 24, LW - 24, top + 4, top + SB - 20, t, 3); }
    else if (d === 'zhongqiu') { nightWash(pen, 0, top, LW, bot - top, 0.12, '34,50,130'); glow(pen, LW * 0.7, top + 34, 200, 0.2, '210,230,255'); bigMoon(pen, LW * 0.7, top + 34, 18); glow(pen, 58, hb - 16, 36, 0.36); lanternString(pen, 8, LW - 8, top + SB - 30, t, 7, true); }
    else if (d === 'qingming') { pen.rect(0, top, LW, bot - top, 0, 'rgba(176,230,186,0.14)'); kite(pen, LW * 0.3, top + 34 + Math.sin(t) * 4, t, '#ef6a5a', LW * 0.3 - 20, top + SB); kite(pen, LW * 0.68, top + 28 + Math.sin(t + 1) * 4, t, '#4f9ad0', LW * 0.68 + 24, top + SB); }
    else if (d === 'duanwu') { mugwort(pen, 78, hb); mugwort(pen, LW - 44, hb); mugwort(pen, gx - 4, gy + 20); }
  }
  // 选中框：金色圆角框，轻轻呼吸
  if (app.sel.plot >= 0) {
    const i = app.sel.plot, x = gx + (i % FARM_COLS) * (CELL + GAP), y = gy + Math.floor(i / FARM_COLS) * (CELL + GAP);
    const k = 0.5 + 0.5 * Math.sin(app.t * 5);
    pen.rect(x - 1.5, y - 1.5, CELL + 3, CELL + 3, 8, undefined, '#fff', 4.6); pen.rect(x - 1.5, y - 1.5, CELL + 3, CELL + 3, 8, undefined, GOLD.mid, 2.4 + k * 0.8);
  }
  if (wide) { c.restore(); ui.ox -= X0; ui.oy -= Y0; ui.sc = 1; }
  // 飞入仓库的收成
  app.flies = app.flies.filter((f) => drawFly(pen, f, app.t));
  // 面板：手机在田下方；宽屏在田右侧，整栏贴着田块顶部
  const px0 = X0 + blockW + 36;
  if (wide) {
    const PW = panelW, lw0 = LW;
    c.save(); c.translate(px0, 0); ui.ox += px0; setLW(PW);
    drawFarmPanel(app, ui, pen, Y0 + 2, r.y + r.h - (Y0 + 2) - 10, ripeN, dryN, emptyN);
    setLW(lw0); ui.ox -= px0; c.restore();
  } else drawFarmPanel(app, ui, pen, gy + gh + 14, r.y + r.h - (gy + gh + 14) + 2, ripeN, dryN, emptyN);
}

function drawFarmPanel(app: App, ui: Ui, pen: Pen, py: number, ph: number, ripeN: number, dryN: number, emptyN: number): void {
  const st = app.session!.state, d = dateOf(st.day);
  paperPanel(pen, 6, py, LW - 12, ph, 16);
  const bw = (LW - 16 - 24 - 3 * 6) / 4;
  const by = py + 8;
  if (ui.button('farm:water', '全部浇水', 20, by, bw, 40, { fill: C.waterD, size: 13, sub: dryN ? `${dryN} 块缺水` : '无需', disabled: !dryN })) { const n = waterAll(st); app.toast(`浇了 ${n} 块`); app.sfx('water'); app.touch(); }
  if (ui.button('farm:harvest', '全部收获', 20 + (bw + 6), by, bw, 40, { fill: C.gold, size: 13, sub: ripeN ? `${ripeN} 块熟了` : '未熟', disabled: !ripeN })) { spawnFlies(app, true); const n = harvestAll(st); app.toast(`收了 ${n} 份`); app.sfx('harvest'); app.touch(); }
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
    if (isRipe(p) && ui.button('farm:h1', '收获', 20, y + 38, half, 36, { fill: C.gold })) { spawnFlies(app, false, i); harvest(st, i); app.sfx('harvest'); app.touch(); }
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

function onPlotTap(app: App, i: number, cx: number, cy: number): void {
  const st = app.session!.state;
  const p = st.plots[i];
  app.sfx('tap');
  if (p.cleared && p.crop && isRipe(p)) { spawnFlies(app, false, i); harvest(st, i); app.sfx('harvest'); app.touch(); app.sel.plot = i; return; }
  if (p.cleared && p.crop && !p.wet && app.sel.plot === i) { water(st, i); app.sfx('water'); app.touch(); return; }
  app.sel.plot = i;
}

/** 收获时让每块熟田飞出一份收成，落进粮仓。 */
function spawnFlies(app: App, all: boolean, only = -1): void {
  const st = app.session!.state;
  const barn = app.barn;
  if (!barn) return;
  const gw = FARM_COLS * CELL + (FARM_COLS - 1) * GAP;
  const { x0, y0, z, gx, gy } = app.farmGeom;
  let k = 0;
  st.plots.forEach((pl, i) => {
    if (!pl.crop || !isRipe(pl) || (!all && i !== only)) return;
    const cd = CROP_BY_ID[pl.crop];
    const x = x0 + (gx + (i % FARM_COLS) * (CELL + GAP) + CELL / 2) * z, y = y0 + (gy + Math.floor(i / FARM_COLS) * (CELL + GAP) + CELL / 2) * z;
    app.flies.push({ x, y, tx: barn.x, ty: barn.y, t0: app.t + k * 0.05, color: cd.ripe, label: `+${expectedYield(st, pl, pl.crop)}`, dur: 0.75 + (i % 4) * 0.04 });
    k++;
  });
  if (app.flies.length > 60) app.flies.splice(0, app.flies.length - 60);
}
