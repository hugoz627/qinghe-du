import { BUILDINGS, BUILDING_BY_ID, TOWN_COLS, TOWN_ROWS } from '../../core/data/buildings';
import { RESIDENTS, RESIDENT_BY_ID } from '../../core/data/residents';
import { goodName } from '../../core/data/goods';
import { buyItem } from '../../core/economy';
import { assign, postName, residentAt } from '../../core/residents';
import { activeAdjacency, buildingCount, openTownRows, tileCol, tileRow } from '../../core/state';
import { activeAdjacencySafe } from '../../core/botUtil';
import { build, canAfford, canBuildAt, levelCost, setRecipe, upgrade, upgradeCost, isUnlocked, type Cost } from '../../core/town';
import type { App } from '../app';
import { LW } from '../app';
import { dateOf } from '../../core/calendar';
import { drawBuilding, drawFlowers, drawGrassTuft, drawHills, drawIcon, drawLantern, drawPortrait, drawTree, drawWalker, shade } from '../art';
import { drawBriefing } from './briefing';
import { C, type Rect, type Ui } from '../ui';
import type { GameState } from '../../core/types';

const TILE = 68, GAP = 4, LABEL = 16;

export function drawTown(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const c = ui.ctx;
  const season = dateOf(st.day).season;
  const gw = TOWN_COLS * TILE + (TOWN_COLS - 1) * GAP;
  const gx = (LW - gw) / 2;
  const SB = Math.max(54, Math.min(84, r.h - (TOWN_ROWS * (TILE + GAP)) - 190));
  const gy = r.y + SB + 4;
  // ---- 远景：山、江、帆影
  drawHills(c, 0, r.y, LW, SB - 14, season);
  c.fillStyle = '#7fb0c4'; c.fillRect(0, r.y + SB - 18, LW, 20);
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.2; c.beginPath();
  for (let i = 0; i < 9; i++) { const x = ((i * 47 + app.t * 16) % (LW + 30)) - 20; c.moveTo(x, r.y + SB - 12 + (i % 3) * 4); c.lineTo(x + 14, r.y + SB - 12 + (i % 3) * 4); }
  c.stroke();
  const bx = ((app.t * 9) % (LW + 80)) - 40, by = r.y + SB - 10;
  c.fillStyle = '#5a4634'; c.beginPath(); c.moveTo(bx - 16, by); c.lineTo(bx + 16, by); c.lineTo(bx + 10, by + 6); c.lineTo(bx - 10, by + 6); c.fill();
  c.fillStyle = '#e8dcc0'; c.fillRect(bx - 1, by - 16, 2, 16); c.beginPath(); c.moveTo(bx + 1, by - 16); c.lineTo(bx + 11, by - 5); c.lineTo(bx + 1, by - 5); c.fill();
  // ---- 地面与道路
  const gh = TOWN_ROWS * (TILE + GAP) - GAP;
  c.fillStyle = ['#a9c58a', '#8fbb6a', '#c9ad74', '#dfe3e0'][season];
  c.fillRect(0, gy - 6, LW, gh + 12);
  c.fillStyle = '#dcc9a0';
  for (let row = 0; row <= TOWN_ROWS; row++) c.fillRect(gx - 8, gy + row * (TILE + GAP) - GAP - 1, gw + 16, GAP + 2);
  for (let col = 0; col <= TOWN_COLS; col++) c.fillRect(gx + col * (TILE + GAP) - GAP - 1, gy - 4, GAP + 2, gh + 8);
  const rows = openTownRows(st);
  const festive = app.festive;
  let working = 0;
  for (let i = 0; i < TOWN_COLS * TOWN_ROWS; i++) {
    const col = tileCol(i), row = tileRow(i);
    const x = gx + col * (TILE + GAP), y = gy + row * (TILE + GAP);
    const open = row < rows;
    const b = st.buildings[i];
    const artH = TILE - LABEL;
    c.fillStyle = open ? ['#b6d094', '#9cc474', '#d2b67e', '#e8ecea'][season] : 'rgba(110,104,94,0.8)';
    c.beginPath(); c.rect(x, y, TILE, TILE); c.fill();
    if (!open) {
      c.fillStyle = 'rgba(70,64,56,0.7)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + 12 + ((k * 17 + i * 5) % 44), y + 16 + ((k * 13 + i) % 30), 7, 4, 0.4, 0, 6.3); c.fill(); }
      ui.text(`第${row - 1}章后`, x + TILE / 2, y + TILE / 2, { size: 11, color: '#f0e8d4', align: 'center', base: 'middle', bold: true });
      continue;
    }
    c.save(); c.beginPath(); c.rect(x, y, TILE, artH); c.clip();
    if (b) {
      const def = BUILDING_BY_ID[b.id];
      drawBuilding(c, x + 4, y + 3, TILE - 8, b.id, b.level, def.color, app.t, b.level === 0);
    } else {
      // 空地：随机的树、花、草
      const kind = (i * 7 + 3) % 5;
      if (kind === 0 || kind === 3) drawTree(c, x + 22 + (i % 3) * 8, y + artH - 8, 30, season, i, app.t);
      if (kind === 1) { drawFlowers(c, x + 20, y + artH - 12, season, i); drawFlowers(c, x + 38, y + artH - 20, season, i + 2); }
      drawGrassTuft(c, x + 12, y + artH - 6, season, i); drawGrassTuft(c, x + 50, y + artH - 10, season, i + 1);
      ui.text('+', x + TILE - 14, y + 4, { size: 16, color: 'rgba(90,70,40,0.45)', align: 'center' });
    }
    c.restore();
    // 固定底栏：名字
    ui.rrect(x, y + artH, TILE, LABEL, 4, b ? 'rgba(70,54,38,0.86)' : 'rgba(110,96,70,0.45)');
    ui.text(b ? BUILDING_BY_ID[b.id].name : '空地', x + TILE / 2, y + artH + LABEL / 2, { size: 11, bold: true, color: '#fff', align: 'center', base: 'middle' });
    if (b) {
      const def = BUILDING_BY_ID[b.id];
      ui.rrect(x + 3, y + 3, 26, 14, 7, 'rgba(60,45,30,0.78)');
      ui.text(b.level === 0 ? '废' : `${b.level}级`, x + 16, y + 10, { size: 10, color: '#fff', align: 'center', base: 'middle', bold: true });
      const w = def.post ? residentAt(st, b.id) : null;
      if (w) { drawPortrait(c, x + TILE - 22, y + 3, 19, RESIDENT_BY_ID[w].look); working++; }
      if (activeAdjacency(st, i).length) { c.fillStyle = C.green; c.beginPath(); c.arc(x + TILE - 8, y + artH - 8, 5, 0, 6.3); c.fill(); ui.text('+', x + TILE - 8, y + artH - 8, { size: 10, color: '#fff', align: 'center', base: 'middle', bold: true }); }
      if (def.recipes && w === null && b.level > 0) ui.text('无人', x + TILE - 5, y + 22, { size: 10, color: C.red, align: 'right', bold: true });
      if (festive && ['house', 'temple', 'dock', 'market', 'school'].includes(b.id)) { drawLantern(c, x + 8, y + 20, 12, app.t + i, '#c8382c'); drawLantern(c, x + TILE - 10, y + 20, 12, app.t + i + 1, '#d8452c'); }
    }
    if (app.sel.tile === i) { c.strokeStyle = C.orange; c.lineWidth = 2.5; c.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2); }
    if (ui.hit('tile:' + i, b ? BUILDING_BY_ID[b.id].name : '空地', x, y, TILE, TILE)) { app.sel.tile = i; app.sfx('tap'); openTile(app, i); }
  }
  // ---- 街上走动的居民
  const present = RESIDENTS.filter((rr) => st.residents[rr.id].present);
  present.forEach((rr, k) => {
    const rs = st.residents[rr.id];
    const home = rs.post ? st.buildings.findIndex((b) => b && b.id === rs.post && b.level > 0) : -1;
    let px: number, py: number, dir = 1;
    if (home >= 0) {
      const hx = gx + tileCol(home) * (TILE + GAP) + TILE / 2, hy = gy + tileRow(home) * (TILE + GAP) + TILE + 1;
      const ph = Math.sin(app.t * 0.9 + k * 1.7); px = hx + ph * 22; py = hy; dir = Math.cos(app.t * 0.9 + k * 1.7) >= 0 ? 1 : -1;
    } else {
      const lane = (k * 2 + 1) % (TOWN_ROWS + 1);
      const span = gw + 10; const phase = (app.t * 10 + k * 97) % (span * 2);
      px = gx - 4 + (phase < span ? phase : span * 2 - phase); dir = phase < span ? 1 : -1;
      py = gy + lane * (TILE + GAP) - GAP + 1;
    }
    drawWalker(c, px, py + 2, 16, rr.look, app.t + k, dir, home >= 0);
  });
  // ---- 简报
  const by2 = gy + gh + 12;
  ui.rrect(8, by2 - 6, LW - 16, r.y + r.h - by2 + 8, 12, 'rgba(244,236,216,0.93)', C.line);
  ui.text(`点空地建造，点建筑升级、派人；绿点＝相邻加成。在岗 ${working} 人。`, 18, by2 + 2, { size: 11.5, color: C.ink2, max: LW - 36 });
  drawBriefing(app, ui, 16, by2 + 22, LW - 32, r.y + r.h - by2 - 26, 'brief-town');
}
function popCap(st: GameState): number { let cap = 6; for (const b of st.buildings) if (b && b.id === 'house') cap += b.level * 4; return cap; }

function costText(st: GameState, c: Cost): { text: string; ok: boolean } {
  const parts = [`${c.coin} 文`];
  if (c.wood) parts.push(`木 ${c.wood}`);
  if (c.stone) parts.push(`石 ${c.stone}`);
  return { text: parts.join(' · '), ok: canAfford(st, c) };
}
/** 缺的木石折算到集市买入的价钱 */
function shortfall(st: GameState, c: Cost): { wood: number; stone: number; price: number } {
  const wood = Math.max(0, c.wood - (st.items.wood ?? 0)), stone = Math.max(0, c.stone - (st.items.stone ?? 0));
  return { wood, stone, price: wood * 10 + stone * 14 };
}
function topUpButton(app: App, ui: Ui, st: GameState, c: Cost, x: number, y: number, w: number): number {
  const s = shortfall(st, c);
  if (!s.wood && !s.stone) return 0;
  if (ui.button('town:topup', '买齐木石', x, y, w, 30, { fill: C.ink2, size: 13, sub: undefined, disabled: st.coin < s.price + c.coin })) {
    if (s.wood) buyItem(st, 'wood', s.wood);
    if (s.stone) buyItem(st, 'stone', s.stone);
    app.sfx('coin'); app.touch();
  }
  ui.text(`差：${s.wood ? '木' + s.wood + ' ' : ''}${s.stone ? '石' + s.stone : ''}，约 ${s.price} 文`, x + w - 4, y - 14, { size: 11, color: C.red, align: 'right' });
  return 36;
}

function openTile(app: App, i: number): void {
  const st = app.session!.state;
  if (tileRow(i) >= openTownRows(st)) { app.toast('这一片还没清出来，要等下一章。'); return; }
  const b = st.buildings[i];
  if (!b) {
    app.openPopup({
      title: '建造',
      draw: (ui, x, y, w, close) => {
        let h = 0;
        for (const def of BUILDINGS) {
          if (!isUnlocked(st, def)) continue;
          const why = canBuildAt(st, i, def.id);
          if (why === '这种建筑已经够了') continue;
          const cost = levelCost(st, def, 1);
          const ct = costText(st, cost);
          const adj = activeAdjacencySafe(st, i, def.id);
          const dh = ui.paraHeight(def.desc, w - 90, 12, 17);
          const cardH = 56 + dh;
          ui.rrect(x, y + h, w, cardH, 10, 'rgba(255,250,240,0.9)', C.line);
          drawBuilding(ui.ctx, x + 2, y + h + 4, 56, def.id, 1, def.color, app.t);
          ui.text(def.name, x + 62, y + h + 8, { size: 15, bold: true });
          ui.text(ct.text, x + 62 + ui.measure(def.name, 15, true) + 8, y + h + 10, { size: 12, color: ct.ok ? C.greenD : C.red });
          ui.para(def.desc + (adj ? `（此处相邻关系 ${adj} 条）` : ''), x + 62, y + h + 30, w - 150, { size: 12, lh: 17, color: C.ink2 });
          const can = !why && ct.ok;
          if (ui.button('build:' + def.id, '建造', x + w - 74, y + h + cardH / 2 - 18, 66, 36, { fill: can ? C.green : '#c9bfa4', disabled: !can })) {
            if (build(st, i, def.id)) { app.sfx('build'); app.touch(); close(); }
          }
          h += cardH + 8;
        }
        if (h === 0) h = ui.para('现在没有可建的东西。', x, y, w) + 8;
        return h;
      },
    });
    return;
  }
  const def = BUILDING_BY_ID[b.id];
  app.openPopup({
    title: `${def.name}${b.level ? ` · ${b.level} 级` : '（残垣）'}`,
    draw: (ui, x, y, w, close) => {
      let h = 0;
      drawBuilding(ui.ctx, x, y, 64, b.id, b.level, def.color, app.t, b.level === 0);
      h += ui.para(b.level === 0 ? '一片废墟，修一修还能用。' : def.desc, x + 72, y + 2, w - 72, { size: 13, lh: 19, color: C.ink2 }) + 6;
      h = Math.max(h, 70);
      const adj = activeAdjacency(st, i);
      if (adj.length) { for (const t of adj) h += ui.para('· ' + t, x, y + h, w, { size: 12, lh: 17, color: C.greenD }); h += 4; }
      // 升级
      const cost = upgradeCost(st, i);
      if (cost) {
        const ct = costText(st, cost);
        ui.text(b.level === 0 ? '修复所需' : `升到 ${b.level + 1} 级所需`, x, y + h, { size: 13, bold: true });
        ui.text(ct.text, x + w, y + h, { size: 13, align: 'right', color: ct.ok ? C.greenD : C.red });
        h += 24;
        h += topUpButton(app, ui, st, cost, x, y + h + 14, w) ? 50 : 0;
        if (ui.button('town:upgrade', b.level === 0 ? '修复' : '升级', x, y + h, w, 40, { fill: ct.ok ? C.green : '#c9bfa4', disabled: !ct.ok })) {
          if (upgrade(st, i)) { app.sfx('build'); app.touch(); }
        }
        h += 48;
      } else { ui.text('已是最高等级', x, y + h, { size: 13, color: C.ink3 }); h += 26; }
      // 配方
      if (def.recipes && b.level > 0) {
        ui.text('配方', x, y + h, { size: 13, bold: true }); h += 22;
        def.recipes.forEach((rc, k) => {
          const on = b.recipe === k;
          const ins = Object.entries(rc.inputs).map(([id, n]) => `${goodName(id)}×${n}`).join('+');
          if (ui.button('recipe:' + k, rc.name, x, y + h, w, 40, { fill: on ? C.green : '#d8cdb0', text: on ? '#fff' : C.ink, size: 13, sub: `${ins} → ${goodName(rc.out)}×${rc.outN} · ${rc.days}日` })) { setRecipe(st, i, k); app.touch(); }
          h += 46;
        });
        if (residentAt(st, b.id)) { const rc = def.recipes[b.recipe]; ui.bar(x, y + h, w, 8, b.progress / rc.days, C.gold); h += 16; }
      }
      // 派人
      if (def.post && b.level > 0) {
        ui.text(`坐镇（专长：${SKILL[def.post]}）`, x, y + h, { size: 13, bold: true }); h += 22;
        const cur = residentAt(st, b.id);
        const list = RESIDENTS.filter((r) => st.residents[r.id].present);
        if (!list.length) h += ui.para('还没有可派的人。', x, y + h, w, { size: 12, color: C.ink3 });
        list.forEach((r) => {
          const on = cur === r.id;
          const rs = st.residents[r.id];
          const label = r.name + (on ? '（在岗）' : rs.post ? `（${postName(rs.post)}）` : '');
          if (ui.button('post:' + r.id, label, x + 0, y + h, w, 34, { fill: on ? C.green : '#d8cdb0', text: on ? '#fff' : C.ink, size: 13, sub: undefined })) {
            assign(st, r.id, on ? null : b.id); app.touch();
          }
          h += 38;
        });
      }
      void close; void shade; void drawIcon; void buildingCount;
      return h + 6;
    },
  });
}
const SKILL: Record<string, string> = { farm: '农', craft: '工', trade: '商', water: '水', lore: '文' };
