import { TOWN_COLS, TOWN_ROWS, BUILDINGS, BUILDING_BY_ID } from '../../core/data/buildings';
import { RESIDENTS } from '../../core/data/residents';
import { goodName } from '../../core/data/goods';
import { buyItem } from '../../core/economy';
import { assign, postName, residentAt } from '../../core/residents';
import { activeAdjacency, openTownRows, tileCol, tileRow } from '../../core/state';
import { activeAdjacencySafe } from '../../core/botUtil';
import { build, canAfford, canBuildAt, levelCost, setRecipe, upgrade, upgradeCost, isUnlocked, type Cost } from '../../core/town';
import { dateOf } from '../../core/calendar';
import type { GameState } from '../../core/types';
import type { App } from '../app';
import { setLW } from '../app';
import { blit, sprite } from '../gfx/cache';
import { drawBuildingAnim, drawBuildingStatic, SPRITE_BOX } from '../gfx/buildings';
import { drawFigure, drawPortrait, type Pose } from '../gfx/people';
import { INK, Pen } from '../gfx/pen';
import { GOLD, WOOD } from '../gfx/palette';
import { gridX0, drawLockedFog, drawTownBg, drawTownLive, MAP_H, MAP_W, PX, PY, SPRITE_SCALE, tileGeom, TOP } from '../gfx/townmap';
import { flowers, grassTuft, tree, type Env } from '../gfx/landscape';
import { C, type Rect, type Ui } from '../ui';
import { drawSidePanel } from './sidepanel';
import { drawBuildButton, drawPlaque } from './widgets';

/** 春节期间小镇换成雪夜 */
export function townEnv(app: App): Env {
  const st = app.session!.state;
  const season = dateOf(st.day).season;
  if (app.spring) return { season: 3, festive: true, snow: true };
  return { season, festive: false, snow: season === 3 };
}

export function drawTown(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const c = ui.ctx;
  const env = townEnv(app);
  const wide = app.wide;
  // ---- 地图区与侧栏
  const sideW = wide ? 372 : 0;
  const view = { x: r.x, y: r.y, w: r.w, h: wide ? r.h : Math.min(MAP_H, r.h - 150) };
  const sc = wide ? Math.min(view.h / MAP_H, 1.5) : 1;
  const W = Math.max(MAP_W, view.w / sc);   // 逻辑宽度（宽屏时两侧会延伸出更多风景）
  const gridW = Math.max(MAP_W, W - sideW / sc);
  const PXt = wide ? Math.min(124, Math.max(PX, (gridW - 70) / TOWN_COLS)) : PX;
  const SS = SPRITE_SCALE * PXt / PX;
  const gx0 = gridX0(gridW, PXt);
  const px = sc * app.scale * app.dpr;
  // 外部（侧栏/面板）可见的点击坐标换算：地图内的 (x,y) -> 屏幕逻辑坐标
  const sx = (x: number) => view.x + (view.w - W * sc) / 2 + x * sc;
  const sy = (y: number) => view.y + y * sc;

  c.save();
  c.beginPath(); c.rect(view.x, view.y, view.w, view.h); c.clip();
  c.translate(view.x + (view.w - W * sc) / 2, view.y); c.scale(sc, sc);
  const p = new Pen(c);
  // 底图（缓存）
  const bg = sprite(`townbg:${env.season}:${env.festive}:${Math.round(W)}:${Math.round(PXt)}:${Math.round(gridW)}`, W, MAP_H, 0, 0, px, (pp) => drawTownBg(pp, W, MAP_H, env, PXt, gridW));
  blit(c, bg, 0, 0);
  drawTownLive(p, W, env, app.t, gx0, PXt);
  const rows = openTownRows(st);
  const buildMode = app.buildMode;
  const nowRow = (row: number) => row;

  // 居民：先算出每人的位置，按 y 排序后与建筑交错绘制
  const folks = RESIDENTS.filter((rr) => st.residents[rr.id].present).map((rr, k) => {
    const rs = st.residents[rr.id];
    const home = rs.post ? st.buildings.findIndex((b, i) => b && b.id === rs.post && b.level > 0 && tileRow(i) < rows) : -1;
    let x: number, y: number, dir = 1; let pose: Pose = 'walk';
    if (home >= 0) {
      const g = tileGeom(home, gx0, PXt);
      x = g.cx + 30 * SS / SPRITE_SCALE + Math.sin(app.t * 0.5 + k) * 3; y = g.base + 6; pose = 'work'; dir = -1;
    } else if (k % 3 === 2) { // 歇着：坐在井边石上
      const g = tileGeom(2 * TOWN_COLS + 3, gx0, PXt); x = g.cx - 40 + (k % 2) * 16; y = g.base + 8; pose = 'rest'; dir = 1;
    } else {
      const row = (k * 2 + 1) % TOWN_ROWS, y0 = TOP + row * PY + PY - 2;
      const span = W - 80, ph = (app.t * (10 + k) + k * 97) % (span * 2);
      x = 40 + (ph < span ? ph : span * 2 - ph); dir = ph < span ? 1 : -1; y = y0;
    }
    return { id: rr.id, x, y, dir, pose, row: Math.max(0, Math.min(TOWN_ROWS - 1, Math.floor((y - TOP) / PY))) };
  });

  for (let row = 0; row < TOWN_ROWS; row++) {
    for (let col = 0; col < TOWN_COLS; col++) {
      const i = row * TOWN_COLS + col;
      const g = tileGeom(i, gx0, PXt);
      const open = row < rows;
      const b = st.buildings[i];
      if (open && b) {
        const L = b.level;
        const spr = sprite(`b:${b.id}:${L}:${env.season}:${env.festive}`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, px * SS, (pp) => drawBuildingStatic(pp, b.id, { L, season: env.season, festive: env.festive }));
        p.oval(g.cx, g.base + 2, 44 * SS / SPRITE_SCALE, 11 * SS / SPRITE_SCALE, 'rgba(120,90,50,0.16)'); p.oval(g.cx, g.base + 1, 34 * SS / SPRITE_SCALE, 7.5 * SS / SPRITE_SCALE, 'rgba(235,215,160,0.35)');
        const sel = app.sel.tile === i;
        if (sel) { p.oval(g.cx, g.base + 2, 40 * SS / SPRITE_SCALE, 12 * SS / SPRITE_SCALE, 'rgba(255,214,90,0.5)', GOLD.mid, 2.4); }
        blit(c, spr, g.cx, g.base, SS);
        p.at(g.cx, g.base, SS, () => drawBuildingAnim(p, b.id, { L, season: env.season, festive: env.festive }, app.t));
        // 等级角标与缺人图标
        if (L > 0) drawLevelBadge(p, g.cx - 34 * SS / SPRITE_SCALE * 0.9, g.base - 46 * SS / SPRITE_SCALE, L);
        const def = BUILDING_BY_ID[b.id];
        if (L > 0 && def.post && !residentAt(st, b.id) && b.id !== 'house') drawNeedHand(p, g.cx + 26 * SS / SPRITE_SCALE, g.base - 44 * SS / SPRITE_SCALE, app.t);
      } else if (open) {
        const kind = (i * 7 + 3) % 6;
        if (buildMode) drawPlotMarker(p, g.cx, g.base, app.t, app.sel.tile === i);
        else if (kind === 0 || kind === 3) cachedTree(app, p, g.cx + ((i * 5) % 14) - 7, g.base, 0.8 + (i % 3) * 0.08, i % 4 === 1 ? 2 : 0, env, i, px);
        else if (kind === 1) { flowers(p, g.cx - 14, g.base - 8, env, i); flowers(p, g.cx + 8, g.base - 20, env, i + 2); grassTuft(p, g.cx + 20, g.base - 6, env, i); }
        else if (kind === 4) cachedTree(app, p, g.cx - 14, g.base - 2, 0.7, 1, env, i, px);
        else grassTuft(p, g.cx - 10, g.base - 10, env, i);
      }
      // 本行居民
      if (col === TOWN_COLS - 1) for (const f of folks) if (f.row === row) drawFigure(p, f.id, f.x, f.y, 40 * Math.sqrt(SS / SPRITE_SCALE), { pose: f.pose, t: app.t + f.x * 0.01, dir: f.dir, expr: 'calm' });
    }
  }
  // 未开放的行：云雾锁住
  if (rows < TOWN_ROWS) {
    const y0 = TOP + rows * PY - 6;
    drawLockedFog(p, W, y0, MAP_H, app.t);
    drawPlaque(p, W / 2, y0 + 30, rows >= 1 ? `第${rows - 1 + 1 + 1}章之后再开辟` : '尚未开辟');
  }
  // 选中建筑的名牌
  if (app.sel.tile >= 0 && st.buildings[app.sel.tile] && tileRow(app.sel.tile) < rows) {
    const i = app.sel.tile, b = st.buildings[i]!, g = tileGeom(i, gx0, PXt);
    drawPlaque(p, g.cx, g.base - 96 * SS - 8, `${BUILDING_BY_ID[b.id].name}${b.level ? ' · ' + b.level + '级' : ' · 废墟'}`);
  }
  c.restore();
  void nowRow;

  // ---- 点击区（屏幕逻辑坐标）
  for (let i = 0; i < TOWN_COLS * TOWN_ROWS; i++) {
    const g = tileGeom(i, gx0, PXt);
    if (g.row >= rows) continue;
    const b = st.buildings[i];
    const label = b ? BUILDING_BY_ID[b.id].name : '空地';
    if (ui.hit('tile:' + i, label, sx(g.cx - PXt / 2), sy(g.base - PY + 14), PXt * sc, PY * sc)) onTile(app, i, !!b);
  }
  // ---- 地图上的控件
  if (drawBuildButton(app, ui, view.x + view.w - sideW - 58, view.y + 8, buildMode)) { app.buildMode = !app.buildMode; app.sfx('tap'); }
  // ---- 下方/侧边面板
  if (wide) drawSidePanel(app, ui, { x: r.x + r.w - sideW, y: r.y, w: sideW, h: r.h });
  else drawSidePanel(app, ui, { x: r.x, y: view.y + view.h, w: r.w, h: r.h - view.h });
  void ui; void C; void setLW;
}

/** 树：静态画进精灵图，运行时只做整体微摆（旋转），省掉每帧几十次渐变填充。 */
function cachedTree(app: App, p: Pen, x: number, y: number, s: number, kind: number, env: Env, seed: number, px: number): void {
  const spr = sprite(`tree:${kind}:${env.season}:${env.festive}:${seed % 7}`, 72, 84, 36, 76, px * s, (pp) => tree(pp, 0, 0, 1, kind, env, seed, 0));
  const sway = Math.sin(app.t * 1.1 + seed) * 0.018;
  const c = p.c; c.save(); c.translate(x, y); c.rotate(sway); c.translate(-x, -y); blit(c, spr, x, y, s); c.restore();
}
function drawLevelBadge(p: Pen, x: number, y: number, L: number): void {
  const col = L >= 5 ? ['#ffe08a', '#e8a838'] : L >= 3 ? ['#d8f0c8', '#78b860'] : ['#f6ecd0', '#c8b890'];
  p.circle(x, y, 8.2, p.vgrad(y - 8, 16, col[0], col[1]), INK, 2.2);
  p.text(String(L), x, y + 0.6, 10.5, INK, undefined, 0, 'center', 900);
}
function drawNeedHand(p: Pen, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 4) * 1.6;
  p.circle(x, y + bob, 8, p.vgrad(y - 8 + bob, 16, '#ffb070', '#e8683a'), INK, 2.2);
  p.circle(x, y - 2.4 + bob, 2.6, '#fff4dc', INK, 1.2); p.path(`M${x - 4.6} ${y + 5 + bob} Q${x} ${y - 2.5 + bob} ${x + 4.6} ${y + 5 + bob}`, '#fff4dc', INK, 1.2);
  p.circle(x + 6.6, y - 7 + bob, 3.4, '#e8402a', INK, 1.4); p.text('!', x + 6.6, y - 6.6 + bob, 6, '#fff', undefined, 0, 'center', 900);
}
/** 建造状态下的可建位置：木桩围出的一块空地，轻轻呼吸 */
function drawPlotMarker(p: Pen, cx: number, base: number, t: number, sel: boolean): void {
  const k = 0.5 + 0.5 * Math.sin(t * 3);
  p.poly([cx - 30, base, cx + 26, base, cx + 36, base - 18, cx - 20, base - 18], `rgba(255,248,200,${0.35 + k * 0.15})`, sel ? GOLD.mid : 'rgba(110,80,40,0.8)', sel ? 3 : 2.2);
  for (const [x, y] of [[cx - 30, base], [cx + 26, base], [cx + 36, base - 18], [cx - 20, base - 18]]) p.rect(x - 2.2, y - 6, 4.4, 8, 1.4, WOOD.mid, INK, 1.6);
  p.circle(cx + 3, base - 10, 8.5, p.vgrad(base - 18, 17, '#c8f0a0', '#6cbc58'), INK, 2);
  p.seg(cx - 1.4, base - 10, cx + 7.4, base - 10, '#fff', 2.4); p.seg(cx + 3, base - 14.4, cx + 3, base - 5.6, '#fff', 2.4);
}

function onTile(app: App, i: number, has: boolean): void {
  const st = app.session!.state;
  app.sfx('tap');
  if (!has && !app.buildMode) { app.buildMode = true; }
  app.sel.tile = i;
  if (has || app.buildMode) openTile(app, i);
  void st;
}

// ================================================================ 建造/详情弹窗（第二步统一换皮）
const SKILL: Record<string, string> = { farm: '农', craft: '工', trade: '商', water: '水', lore: '文' };
function costText(st: GameState, c: Cost): { text: string; ok: boolean } {
  const parts = [`${c.coin} 文`];
  if (c.wood) parts.push(`木 ${c.wood}`);
  if (c.stone) parts.push(`石 ${c.stone}`);
  return { text: parts.join(' · '), ok: canAfford(st, c) };
}
function shortfall(st: GameState, c: Cost): { wood: number; stone: number; price: number } {
  const wood = Math.max(0, c.wood - (st.items.wood ?? 0)), stone = Math.max(0, c.stone - (st.items.stone ?? 0));
  return { wood, stone, price: wood * 10 + stone * 14 };
}
function topUpButton(app: App, ui: Ui, st: GameState, c: Cost, x: number, y: number, w: number): number {
  const s = shortfall(st, c);
  if (!s.wood && !s.stone) return 0;
  if (ui.button('town:topup', '买齐木石', x, y, w, 30, { fill: C.ink2, size: 13, disabled: st.coin < s.price + c.coin })) {
    if (s.wood) buyItem(st, 'wood', s.wood);
    if (s.stone) buyItem(st, 'stone', s.stone);
    app.sfx('coin'); app.touch();
  }
  ui.text(`差：${s.wood ? '木' + s.wood + ' ' : ''}${s.stone ? '石' + s.stone : ''}，约 ${s.price} 文`, x + w - 4, y - 14, { size: 11, color: C.red, align: 'right' });
  return 36;
}

export function openTile(app: App, i: number): void {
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
          const dh = ui.paraHeight(def.desc, w - 150, 12, 17);
          const cardH = 56 + dh;
          ui.rrect(x, y + h, w, cardH, 10, 'rgba(255,250,240,0.9)', C.line);
          const spr = sprite(`b:${def.id}:1:${dateOf(st.day).season}:false`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, app.scale * app.dpr * 0.5, (pp) => drawBuildingStatic(pp, def.id, { L: 1, season: dateOf(st.day).season, festive: false }));
          blit(ui.ctx, spr, x + 32, y + h + cardH - 6, 0.5);
          ui.text(def.name, x + 66, y + h + 8, { size: 15, bold: true });
          ui.text(ct.text, x + 66 + ui.measure(def.name, 15, true) + 8, y + h + 10, { size: 12, color: ct.ok ? C.greenD : C.red });
          ui.para(def.desc + (adj ? `（此处相邻关系 ${adj} 条）` : ''), x + 66, y + h + 30, w - 150, { size: 12, lh: 17, color: C.ink2 });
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
    draw: (ui, x, y, w) => {
      let h = 0;
      const spr = sprite(`b:${b.id}:${b.level}:${dateOf(st.day).season}:false`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, app.scale * app.dpr * 0.6, (pp) => drawBuildingStatic(pp, b.id, { L: b.level, season: dateOf(st.day).season, festive: false }));
      blit(ui.ctx, spr, x + 40, y + 66, 0.6);
      h += ui.para(b.level === 0 ? '一片废墟，修一修还能用。' : def.desc, x + 90, y + 2, w - 90, { size: 13, lh: 19, color: C.ink2 }) + 6;
      h = Math.max(h, 78);
      const adj = activeAdjacency(st, i);
      if (adj.length) { for (const t of adj) h += ui.para('· ' + t, x, y + h, w, { size: 12, lh: 17, color: C.greenD }); h += 4; }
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
      if (def.post && b.level > 0) {
        ui.text(`坐镇（专长：${SKILL[def.post]}）`, x, y + h, { size: 13, bold: true }); h += 22;
        const cur = residentAt(st, b.id);
        const list = RESIDENTS.filter((r) => st.residents[r.id].present);
        if (!list.length) h += ui.para('还没有可派的人。', x, y + h, w, { size: 12, color: C.ink3 });
        list.forEach((r) => {
          const on = cur === r.id;
          const rs = st.residents[r.id];
          const label = r.name + (on ? '（在岗）' : rs.post ? `（${postName(rs.post)}）` : '');
          if (ui.button('post:' + r.id, label, x, y + h, w, 34, { fill: on ? C.green : '#d8cdb0', text: on ? '#fff' : C.ink, size: 13 })) { assign(st, r.id, on ? null : b.id); app.touch(); }
          h += 38;
        });
      }
      void drawPortrait;
      return h + 6;
    },
  });
}
