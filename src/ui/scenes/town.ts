import { sceneryVersion } from '../gfx/scenery';
import { ADJACENCY, TOWN_COLS, TOWN_ROWS, BUILDINGS, BUILDING_BY_ID } from '../../core/data/buildings';
import { RESIDENTS } from '../../core/data/residents';
import { goodName } from '../../core/data/goods';
import { buyItem } from '../../core/economy';
import { assign, postName, residentAt } from '../../core/residents';
import { activeAdjacency, neighbors, openTownRows, tileCol, tileRow } from '../../core/state';
import { activeAdjacencySafe } from '../../core/botUtil';
import { build, canAfford, canBuildAt, levelCost, setRecipe, upgrade, upgradeCost, isUnlocked, type Cost } from '../../core/town';
import { dateOf } from '../../core/calendar';
import type { GameState } from '../../core/types';
import type { App } from '../app';
import { setLW } from '../app';
import { bakePx, blit, sprite } from '../gfx/cache';
import { drawBuildingAnim, drawBuildingStatic, SPRITE_BOX } from '../gfx/buildings';
import { buildingDoor, buildingTier, drawProp, hasBuildingArt } from '../gfx/scenery';
import { drawFigure, drawPortrait, setFigurePx, type Pose } from '../gfx/people';
import { INK, Pen, tone } from '../gfx/pen';
import { GOLD, WOOD } from '../gfx/palette';
import { FILLER_BOX, FILLER_KINDS, drawFiller } from '../gfx/fillers';
import { gridX0, drawLockedFog, fogY, mainRoadPts, roadXAt, sampleRoad, drawTownBg, drawTownLive, MAP_H, MAP_W, PX, SPRITE_SCALE, tileGeom, WELL_Y, type Door } from '../gfx/townmap';
import { fenceRun, type Env } from '../gfx/landscape';
import { bigMoon, dragonBoat, fireworks, glow, kite, lanternString, mooncakes, mugwort, nightWash } from '../gfx/festival';
import { C, type Rect, type Ui } from '../ui';
import { drawSidePanel } from './sidepanel';
import { makeRoad, type Want } from './folk';
import { openResident } from './people';
import { drawBuildButton, drawPlaque } from './widgets';

/** 春节期间小镇换成雪夜 */
export function townEnv(app: App): Env {
  const st = app.session!.state;
  const season = dateOf(st.day).season;
  if (app.spring) return { season: 3, festive: true, snow: true };
  return { season, festive: false, snow: season === 3, moon: app.decor === 'zhongqiu' };
}

export function drawTown(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  const c = ui.ctx;
  const env = townEnv(app);
  const wide = app.wide;
  // ---- 版面：手机上地图按 1:1 画（房子不缩小），放不下就让地图可以上下拖动；宽屏整张铺满，右边是信息栏
  const sideW = wide ? 372 : 0;
  const view = { x: r.x, y: r.y, w: r.w, h: wide ? r.h : Math.max(220, r.h - 176) };
  const sc = wide ? Math.min(view.h / MAP_H, 1.5) : 1;
  const W = Math.max(MAP_W, view.w / sc);   // 逻辑宽度（宽屏时两侧会延伸出更多风景）
  const gridW = Math.max(MAP_W, W - sideW / sc);
  const kx = wide ? Math.max(1, Math.min(1.9, (gridW - 24) / MAP_W)) : 1;   // 横向把聚落铺开（只拉开间距，房子不变形）
  const PXt = PX * kx;
  const SS = SPRITE_SCALE * (1 + (kx - 1) * 0.25);
  const kk = SS / 0.64;                     // 代码画的小件（旧坐标系 0.64）按它缩放
  const gx0 = gridX0(gridW, PXt);
  const px = sc * app.scale * app.dpr;
  const ox = (view.w - W * sc) / 2;
  // 地图坐标 -> 屏幕逻辑坐标（滚动区内部的坐标系：滚动为 0 时的位置）
  const sx = (x: number) => view.x + ox + x * sc;
  const sy = (y: number) => view.y + y * sc;
  const rows = openTownRows(st);
  const buildMode = app.buildMode;
  const FH = 32;

  // ---- 门口：路通到这里，房子脚下的泥地也以它为中心
  const doors: Door[] = [];
  st.buildings.forEach((b, i) => {
    if (!b || tileRow(i) >= rows || b.level <= 0) return;
    const g = tileGeom(i, gx0, PXt), dr = buildingDoor(b.id, b.level);
    doors.push({ i, x: g.cx + (dr ? Math.max(-dr.w * 0.4, Math.min(dr.w * 0.4, dr.dx)) * SS : 0), y: g.base + 1, w: (dr ? dr.w : 70) * SS, id: b.id, L: b.level });
  });
  const doorSig = doors.map((d) => `${d.i}${d.id[0]}${d.L >= 5 ? 2 : d.L >= 3 ? 1 : 0}${Math.round(d.x)}`).join(',');

  const drawMap = (): void => {
    c.save();
    if (wide) { c.beginPath(); c.rect(view.x, view.y, view.w, view.h); c.clip(); }
    c.translate(view.x + ox, view.y); c.scale(sc, sc);
    const p = new Pen(c);
    setFigurePx(px);
    // 底图（缓存）：键里带上每座房子的档位和门的位置，建造、升级时才重画
    const bg = sprite(`townbg:${sceneryVersion()}:${env.season}:${env.festive}:${env.moon ? 'm' : ''}:${Math.round(W)}:${Math.round(PXt)}:${Math.round(gridW)}:${doorSig}`, W, MAP_H, 0, 0, px, (pp) => drawTownBg(pp, W, MAP_H, env, PXt, gridW, doors));
    blit(c, bg, 0, 0);
    drawTownLive(p, W, env, app.t, gx0, PXt);

    // ---- 居民：沿主街与支路走动；做工的站在自家门前；歇着的坐在井边。个头按"门高左右"。
    const road = sampleRoad(mainRoadPts(gx0, PXt, MAP_H), 10);
    const roadObj = makeRoad(road);
    const present = RESIDENTS.filter((rr) => st.residents[rr.id].present);
    const blds: { cx: number; base: number; id: string; L: number; tw: number; th: number; door: number }[] = [];
    st.buildings.forEach((b, i) => { if (b && tileRow(i) < rows) { const g = tileGeom(i, gx0, PXt), t = hasBuildingArt(b.id, b.level) ? buildingTier(b.id, b.level) : null; blds.push({ cx: g.cx, base: g.base, id: b.id, L: b.level, tw: (t ? t.w : 70) * SS, th: (t ? t.h * t.foot[1] : 60) * SS, door: (t ? (t.door[0] - t.foot[0]) * t.w : 0) * SS }); } });
    const wellY = WELL_Y + 10, wellX = roadXAt(road, WELL_Y);
    const restSlots: [number, number][] = [[-32, 9], [32, 9], [-16, 19], [18, 20], [0, 26]];
    let restN = 0;
    const festActors = app.decor === 'spring' ? festActorWants(present.map((q) => q.id), doors, FH, wellX, wellY) : null;
    const wants: Want[] = present.map((rr, k) => {
      const fa = festActors?.get(rr.id);
      if (fa) return fa;
      const rs = st.residents[rr.id];
      const home = rs.post && rs.post !== 'farm' ? st.buildings.findIndex((b, i) => b && b.id === rs.post && b.level > 0 && tileRow(i) < rows) : -1;
      if (home >= 0) {
        const d = doors.find((q) => q.i === home);
        if (d) return { id: rr.id, role: 'work' as const, sx: d.x + (k % 2 ? 12 : -12), sy: d.y + 9, sdir: k % 2 ? -1 : 1 };
        const g = tileGeom(home, gx0, PXt);
        return { id: rr.id, role: 'work' as const, sx: g.cx + (k % 2 ? 24 : -24) * kk, sy: g.base + 12, sdir: k % 2 ? -1 : 1 };
      }
      if (rs.post === 'farm' || k % 3 === 2) { // 歇着：围着水井，各占一个座
        const sl = restSlots[restN++ % restSlots.length];
        return { id: rr.id, role: 'rest' as const, sx: wellX + sl[0], sy: wellY + sl[1], sdir: sl[0] > 0 ? -1 : 1 };
      }
      return { id: rr.id, role: 'walk' as const };
    });
    const sim = app.folk.step(app.dt, app.t, wants, roadObj);
    const folks = sim.map((f) => ({ ...f }));
    // 不被建筑挡住：落在某座建筑身后的，挪到它门前；再把挨得太近的人推开
    for (const f of folks) for (const b of blds) if (Math.abs(f.x - b.cx) < b.tw * 0.42 && f.y > b.base - b.th * 0.5 && f.y < b.base + 6) f.y = b.base + 10;
    for (let it = 0; it < 4; it++) for (let a1 = 0; a1 < folks.length; a1++) for (let b1 = a1 + 1; b1 < folks.length; b1++) {
      const A = folks[a1], B = folks[b1], dx = B.x - A.x;
      if (Math.abs(dx) < 15 && Math.abs(B.y - A.y) < 9) { const push = (15 - Math.abs(dx)) / 2 + 0.5, sg = dx >= 0 ? 1 : -1; A.x -= sg * push; B.x += sg * push; }
    }
    // ---- 按 y 排序后前后遮挡：建筑、院落小件、空地景物、居民一起排
    type Item = { y: number; draw: () => void };
    const items: Item[] = [];
    for (let row = 0; row < TOWN_ROWS; row++) {
      for (let col = 0; col < TOWN_COLS; col++) {
        const i = row * TOWN_COLS + col;
        const g = tileGeom(i, gx0, PXt);
        const open = row < rows;
        const b = st.buildings[i];
        if (open && b) {
          items.push({ y: g.base, draw: () => {
            const L = b.level;
            const spr = sprite(`b:${b.id}:${L}:${env.season}:${env.festive}:${sceneryVersion()}`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, px * SS, (pp) => drawBuildingStatic(pp, b.id, { L, season: env.season, festive: env.festive }));
            const tier = hasBuildingArt(b.id, L) ? buildingTier(b.id, L) : null;     // 插画自带脚下的土地和影子
            if (!tier) { p.oval(g.cx, g.base + 2, 44 * kk, 11 * kk, 'rgba(120,90,50,0.16)'); p.oval(g.cx, g.base + 1, 34 * kk, 7.5 * kk, 'rgba(235,215,160,0.35)'); }
            if (!tier && (b.id === 'dock' || b.id === 'temple') && L > 0) plaza(p, g.cx, g.base + 5, (b.id === 'dock' ? 34 : 38) * kk, env);
            if (app.sel.tile === i) p.oval(g.cx, g.base + 3, (tier ? tier.w * 0.48 * SS : 40 * kk), (tier ? tier.w * 0.13 * SS : 12 * kk), 'rgba(255,214,90,0.45)', GOLD.mid, 2.4);
            blit(c, spr, g.cx, g.base, SS);
            p.at(g.cx, g.base, SS, () => drawBuildingAnim(p, b.id, { L, season: env.season, festive: env.festive }, app.t));
            // 等级角标：贴在屋角（左下），缺人小图标贴在右下屋角
            const half = tier ? tier.w * 0.5 * SS * 0.86 : (L >= 5 ? 44 : L >= 3 ? 36 : 28) * SS;
            if (L > 0) drawLevelBadge(p, g.cx - half + 3, g.base - 3, L);
            const def = BUILDING_BY_ID[b.id];
            if (L > 0 && def.post && !residentAt(st, b.id) && b.id !== 'house') drawNeedHand(p, g.cx + half - 2, g.base - 10, app.t);
          } });
          const dc = yardDecor(i, b.id, hasBuildingArt(b.id, b.level) ? buildingTier(b.id, b.level) : null);
          if (dc) items.push({ y: g.base + dc.dy, draw: () => dc.draw(app, p, g.cx, g.base, env, px, SS, i) });
        } else if (open) {
          if (buildMode) items.push({ y: g.base, draw: () => drawPlotMarker(p, g.cx, g.base, app.t, app.sel.tile === i) });
          else items.push({ y: g.base, draw: () => filler(app, p, g.cx, g.base, env, i, px, SS) });
        }
      }
    }
    for (const f of folks) items.push({ y: f.y, draw: () => { drawFigure(p, f.id, f.x, f.y, FH, { pose: f.pose, t: app.t, dir: f.dir, facing: f.facing, expr: 'calm', seed: f.id.length * 1.7 + f.id.charCodeAt(0), step: f.odo }); if (f.bubble) drawBubble(p, f.x, f.y - FH - 4, f.bubble.text); festProp(app, p, f); } });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    drawAdjacencyLinks(app, p, st, gx0, PXt, rows);
    festivalLayer(app, p, { W, H: MAP_H, kk, blds, road, wellX, wellY, doors }, px);
    // 未开放的行：云雾锁住
    if (rows < TOWN_ROWS) {
      const y0 = fogY(rows);
      drawLockedFog(p, W, y0, MAP_H, app.t);
      drawPlaque(p, W / 2, y0 + 34, rows >= 1 ? `第${rows - 1 + 1 + 1}章之后再开辟` : '尚未开辟');
    }
    // 选中建筑的名牌
    if (app.sel.tile >= 0 && st.buildings[app.sel.tile] && tileRow(app.sel.tile) < rows) {
      const i = app.sel.tile, b = st.buildings[i]!, g = tileGeom(i, gx0, PXt), t = hasBuildingArt(b.id, b.level) ? buildingTier(b.id, b.level) : null;
      drawPlaque(p, g.cx, g.base - (t ? t.h * t.foot[1] : 96) * SS - 8, `${BUILDING_BY_ID[b.id].name}${b.level ? ' · ' + b.level + '级' : ' · 废墟'}`);
    }
    c.restore();
    setFigurePx(app.scale * app.dpr);

    // ---- 点击居民：认出是谁、打开详情（先于地块判定）
    for (const f of [...folks].sort((a, b) => b.y - a.y)) {
      const nm = RESIDENTS.find((q) => q.id === f.id)!.name;
      if (ui.hit('folk:' + f.id, nm, sx(f.x - FH * 0.35), sy(f.y - FH - 2), FH * 0.7 * sc, (FH + 6) * sc)) { app.sfx('tap'); openResident(app, f.id); }
    }
    // ---- 点击区（前排的先登记，叠在一起时点到前面那座）。在滚动区里，点击和拖动由 Ui 区分：移动超过 8 像素算拖动，不会点中。
    const order = [...Array(TOWN_COLS * TOWN_ROWS).keys()].filter((i) => tileRow(i) < rows).sort((a, b) => tileGeom(b, gx0, PXt).base - tileGeom(a, gx0, PXt).base);
    for (const i of order) {
      const g = tileGeom(i, gx0, PXt), b = st.buildings[i];
      const t = b && hasBuildingArt(b.id, b.level) ? buildingTier(b.id, b.level) : null;
      const hw = (t ? t.w * 0.42 : 38) * SS / 0.86 * 0.86, hh = (t ? t.h * t.foot[1] : 70) * SS;
      const label = b ? BUILDING_BY_ID[b.id].name : '空地';
      if (ui.hit('tile:' + i, label, sx(g.cx - hw), sy(g.base - hh * 0.9), hw * 2 * sc, (hh * 0.9 + 10) * sc)) onTile(app, i, !!b);
    }
  };
  if (wide) drawMap();
  else ui.scrollArea('townmap', view.x, view.y, view.w, view.h, MAP_H, drawMap);
  // ---- 地图上的控件
  if (drawBuildButton(app, ui, view.x + view.w - sideW - 58, view.y + 8, buildMode)) { app.buildMode = !app.buildMode; app.sfx('tap'); }
  // ---- 下方/侧边面板
  if (wide) drawSidePanel(app, ui, { x: r.x + r.w - sideW, y: r.y, w: sideW, h: r.h });
  else drawSidePanel(app, ui, { x: r.x, y: view.y + view.h, w: r.w, h: r.h - view.h });
  void C; void setLW;
}

/** 院落小件：菜畦、矮篱、草垛、竹丛、碎石——让房子脚下和邻地有过渡。每座房子按编号与类型定一种。 */
function yardDecor(i: number, id: string, tier: { w: number } | null): { dy: number; draw: (app: App, p: Pen, cx: number, base: number, env: Env, px: number, SS: number, i: number) => void } | null {
  if (id === 'dock' || id === 'canal' || id === 'weir') return null;
  const kind = (i * 3 + id.length) % 6, side = (i + id.length) % 2 ? 1 : -1, w = (tier ? tier.w : 70);
  if (kind === 5) return null;
  return {
    dy: kind === 1 ? 14 : 2,
    draw: (app, p, cx, base, env, px, SS, ii) => {
      const x = cx + side * (w * 0.5 + 6) * SS * 0.9;
      if (kind === 0) filler(app, p, x, base + 7, env, ii, px, SS, 0, 0.62);                       // 菜畦
      else if (kind === 1) { p.withInk(0.55, () => fenceRun(p, cx - w * 0.3 * SS + side * 6, base + 14, w * 0.5 * SS, env)); }   // 前面一段矮篱
      else if (kind === 2) { filler(app, p, x, base + 6, env, ii, px, SS, 4, 0.5); }               // 草垛
      else if (kind === 3) { drawProp(p, 'bamboo', env, x, base + 4, 0.62); }                      // 竹丛
      else { drawProp(p, 'camphor', env, x + side * 4, base + 3, 0.52); }                           // 一株树
    },
  };
}
/** 相邻加成：选中的建筑和它真正有加成的邻居之间连一条金色的虚线，没选时只有很淡的一丝 */
function drawAdjacencyLinks(app: App, p: Pen, st: GameState, gx0: number, PXt: number, rows: number): void {
  const c = p.c, t = app.t;
  for (let i = 0; i < TOWN_COLS * TOWN_ROWS; i++) {
    const b = st.buildings[i];
    if (!b || b.level <= 0 || tileRow(i) >= rows) continue;
    for (const j of neighbors(i)) {
      if (j < i) continue;
      const o = st.buildings[j];
      if (!o || o.level <= 0 || tileRow(j) >= rows) continue;
      if (!ADJACENCY.some((a) => (a.a === b.id && a.b === o.id) || (a.b === b.id && a.a === o.id))) continue;
      const sel = app.sel.tile === i || app.sel.tile === j;
      if (!sel && !app.buildMode) { /* 没选中时也留一丝淡线，让人知道这两座是挨着有好处的 */ }
      const A = tileGeom(i, gx0, PXt), B = tileGeom(j, gx0, PXt), ya = A.base - 18, yb = B.base - 18;
      c.save(); c.lineCap = 'round'; c.setLineDash([5, 5]); c.lineDashOffset = -t * 8;
      c.strokeStyle = `rgba(255,214,90,${sel ? 0.95 : 0.34})`; c.lineWidth = sel ? 3 : 1.8;
      c.beginPath(); c.moveTo(A.cx, ya); c.quadraticCurveTo((A.cx + B.cx) / 2, Math.min(ya, yb) - 10, B.cx, yb); c.stroke(); c.setLineDash([]);
      c.restore();
      if (sel) { const mx = (A.cx + B.cx) / 2, my = Math.min(ya, yb) - 5; p.circle(mx, my, 6, p.vgrad(my - 6, 12, '#fff0a8', GOLD.mid), INK, 1.4); p.seg(mx - 2.6, my, mx + 2.6, my, INK, 1.4); p.seg(mx, my - 2.6, mx, my + 2.6, INK, 1.4); }
    }
  }
}

/** 空地上的景（菜畦、竹林、水塘、晒谷场……）：缓存成精灵图，运行时整体微摆。 */
function filler(app: App, p: Pen, x: number, y: number, env: Env, i: number, px: number, SS: number, forceKind?: number, kscale = 1): void {
  const ORDER = [5, 0, 2, 6, 1, 4, 3, 0, 5, 2, 6, 4, 1, 5, 0, 3, 6, 2, 5, 1, 4, 0, 6, 2, 5, 3, 1, 6, 0, 4];
  const kind = forceKind ?? ORDER[i % ORDER.length] % FILLER_KINDS;
  const k = SS / 0.64 * 1.15 * kscale * (kind === 3 ? 0.7 : kind === 1 ? 0.8 : 0.9);
  const spr = sprite(`fill:${sceneryVersion()}:${kind}:${env.season}:${env.festive}:${env.moon ? 'm' : ''}:${i % 4}`, FILLER_BOX.w, FILLER_BOX.h, FILLER_BOX.ox, FILLER_BOX.oy, px * k, (pp) => drawFiller(pp, kind, env, i % 4));
  const sway = kind === 5 || kind === 6 || kind === 1 ? Math.sin(app.t * 1.1 + i) * 0.016 : 0;
  const c = p.c; if (sway) { c.save(); c.translate(x, y); c.rotate(sway); c.translate(-x, -y); }
  blit(c, spr, x, y - 4, k);
  if (sway) c.restore();
}
/** 码头/社庙门前的小广场：青石圆台 */
function plaza(p: Pen, x: number, y: number, rx: number, env: Env): void {
  const base = env.season === 3 ? '#e4e2dc' : '#e6d3a0';
  p.oval(x, y + 3, rx, rx * 0.3, tone(base, -0.2), INK, 2.2);
  p.oval(x, y + 1.6, rx - 3, rx * 0.26, tone(base, 0.08));
  for (let k = -2; k <= 2; k++) p.seg(x + k * rx * 0.34, y - 2, x + k * rx * 0.34 + 3, y + 5, 'rgba(110,80,50,0.28)', 1);
  p.seg(x - rx * 0.7, y + 1, x + rx * 0.7, y + 1, 'rgba(110,80,50,0.2)', 1);
}
/** 节庆装扮：春节雪夜（灯光、灯笼串、烟花）、清明（柳、风筝、薄绿雾）、端午（龙舟、艾草）、中秋（大月亮、圆灯笼、月饼）。 */
function festivalLayer(app: App, p: Pen, o: { W: number; H: number; kk: number; blds: { cx: number; base: number; id: string }[]; road: [number, number][]; wellX: number; wellY: number; TOPY: number }, px: number): void {
  const d = app.decor, t = app.t;
  if (!d) return;
  const { W, H, kk, blds, road } = o;
  const rx = (y: number) => road[Math.max(0, road.findIndex((q) => q[1] >= y))][0];
  // 不动的部分（夜色、窗里的暖光、挂着的灯笼串、门前的月饼……）整张缓存；每帧只画会动的：烟花、风筝、龙舟、飘絮
  const sig = blds.map((b) => `${Math.round(b.cx)},${Math.round(b.base)}`).join(';');
  const stat = sprite(`fest:${sceneryVersion()}:${d}:${Math.round(W)}x${Math.round(H)}:${sig}`, W, H, 0, 0, px, (pp) => {
    if (d === 'spring') {
      nightWash(pp, 0, 0, W, H, 0.44, '22,32,104');
      // 暖光：窗里透出的灯、门前雪地上的一摊光；红与金在冷色里更跳
      for (const b of blds) { pp.oval(b.cx, b.base + 6, 30 * kk, 7 * kk, 'rgba(255,190,96,0.22)'); glow(pp, b.cx, b.base - 12 * kk, 34 * kk, 0.2); glow(pp, b.cx - 12 * kk, b.base - 20 * kk, 9 * kk, 0.5, '255,170,80'); glow(pp, b.cx + 13 * kk, b.base - 20 * kk, 9 * kk, 0.5, '255,170,80'); }
      for (const f of [1.0, 2.05, 3.2, 4.4]) { const y = TOP + PY * f, x = rx(y); lanternString(pp, x - 62, x + 62, y - 6, 0, 6); }
    } else if (d === 'qingming') {
      pp.rect(0, 0, W, H, 0, 'rgba(176,230,186,0.16)');
    } else if (d === 'duanwu') {
      for (const b of blds) mugwort(pp, b.cx + 20 * kk, b.base - 1);
      for (const [x, y] of [[o.wellX - 40, o.wellY - 6], [o.wellX + 40, o.wellY - 6]]) mugwort(pp, x, y);
    } else if (d === 'zhongqiu') {
      nightWash(pp, 0, 0, W, H, 0.2, '28,42,120');
      glow(pp, W * 0.72, 40, 240, 0.2, '210,230,255');   // 月光洒下来：清亮偏冷
      bigMoon(pp, W * 0.72, 40, 20);
      for (const b of blds) { pp.oval(b.cx, b.base + 6, 28 * kk, 7 * kk, 'rgba(255,225,150,0.2)'); glow(pp, b.cx, b.base - 12 * kk, 28 * kk, 0.2); }
      for (const f of [1.2, 2.6, 3.9]) { const y = TOP + PY * f, x = rx(y); lanternString(pp, x - 62, x + 62, y - 6, 0, 5, true); }
      mooncakes(pp, o.wellX + 30, o.wellY + 14);
    }
  }, false);
  blit(p.c, stat, 0, 0);
  if (d === 'spring') {
    fireworks(p, 24, W - 24, 8, 240, t, 3);
    for (const f of [1.0, 3.2]) { const y = TOP + PY * f, x = rx(y), sw = Math.sin(t * 2 + f) * 2; glow(p, x - 30 + sw, y + 8, 12, 0.3 + 0.1 * Math.sin(t * 3 + f)); glow(p, x + 30 - sw, y + 8, 12, 0.3 + 0.1 * Math.sin(t * 3 + f + 1)); }   // 灯笼光轻轻闪
  } else if (d === 'qingming') {
    for (let i = 0; i < 16; i++) { const x = ((i * 53 + t * 14) % (W + 20)) - 10, y = (i * 41 + t * 22) % (H - 100) + 90; p.circle(x + Math.sin(t + i) * 6, y, 1.8, 'rgba(255,255,255,0.8)'); }
    kite(p, W * 0.2, 60 + Math.sin(t) * 5, t, '#ef6a5a', W * 0.2 - 20, 150); kite(p, W * 0.55, 40 + Math.sin(t + 1) * 5, t, '#4f9ad0', W * 0.55 + 30, 140); kite(p, W * 0.82, 70 + Math.sin(t + 2) * 5, t, '#f2c14e', W * 0.82 + 10, 160);
  } else if (d === 'duanwu') {
    dragonBoat(p, ((t * 20) % (W + 220)) - 100, 86, t, 0.62);
  }
}
/** 说话的小气泡：纸色圆角框 + 小尾巴 */
function drawBubble(p: Pen, x: number, y: number, text: string): void {
  const w = p.measure(text, 10.5, 900) + 12, h = 17, bx = x - w / 2, by = y - h - 3;
  p.rect(bx + 0.8, by + 1.8, w, h, 7, 'rgba(36,24,14,0.25)');
  p.path(`M${x - 3} ${by + h - 1} L${x} ${by + h + 4} L${x + 3} ${by + h - 1} Z`, '#fff8e4', INK, 1.4);
  p.rect(bx, by, w, h, 7, p.vgrad(by, h, '#fffdf2', '#f1e5c4'), INK, 1.6);
  p.rect(x - 2.6, by + h - 2, 5.2, 3.2, 0, '#f6ecd4');
  p.text(text, x, by + h / 2 + 0.6, 10.5, INK, undefined, 0, 'center', 900);
}
function drawLevelBadge(p: Pen, x: number, y: number, L: number): void {
  // 等级小圆牌：缓存成精灵图（每帧画十几枚时，比现画省很多）
  const spr = sprite(`badge:${L}`, 20, 20, 10, 10, bakePx(), (pp) => drawLevelBadge0(pp, 10, 10, L));
  blit(p.c, spr, x, y, 1);
}
function drawLevelBadge0(p: Pen, x: number, y: number, L: number): void {
  const col = L >= 5 ? ['#ffe08a', '#e8a838'] : L >= 3 ? ['#d8f0c8', '#78b860'] : ['#f6ecd0', '#c8b890'];
  p.circle(x, y, 7, p.vgrad(y - 7, 14, col[0], col[1]), INK, 2);
  p.text(String(L), x, y + 0.6, 9.5, INK, undefined, 0, 'center', 900);
}
function drawNeedHand(p: Pen, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 4) * 1.6;
  const spr = sprite('needhand', 26, 30, 13, 18, bakePx(), (pp) => drawNeedHand0(pp, 13, 18, 0));
  blit(p.c, spr, x, y + bob, 1);
}
function drawNeedHand0(p: Pen, x: number, y: number, t: number): void {
  const bob = 0; void t;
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
          const dh = ui.paraHeight(def.desc, w - 166, 12, 17);
          const cardH = Math.max(86, 56 + dh);
          ui.rrect(x, y + h, w, cardH, 10, 'rgba(255,250,240,0.9)', C.line);
          const spr = sprite(`b:${def.id}:1:${dateOf(st.day).season}:false`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, app.scale * app.dpr * 0.72, (pp) => drawBuildingStatic(pp, def.id, { L: 1, season: dateOf(st.day).season, festive: false }));
          // 建筑图：放在左侧方框里，按卡片高度放大并垂直居中（建筑约 122 高，底边在原点）
          const bs = Math.min(0.72, (cardH - 12) / 80, 64 / 108);
          ui.rrect(x + 6, y + h + 6, 68, cardH - 12, 10, 'rgba(120,170,100,0.18)', undefined);
          ui.ctx.save(); ui.ctx.beginPath(); ui.ctx.rect(x + 6, y + h + 6, 68, cardH - 12); ui.ctx.clip();
          blit(ui.ctx, spr, x + 40, y + h + cardH / 2 + 30 * bs, bs);
          ui.ctx.restore();
          ui.text(def.name, x + 82, y + h + 8, { size: 15, bold: true });
          ui.text(ct.text, x + 82 + ui.measure(def.name, 15, true) + 8, y + h + 10, { size: 12, color: ct.ok ? C.greenD : C.red });
          ui.para(def.desc + (adj ? `（此处相邻关系 ${adj} 条）` : ''), x + 82, y + h + 30, w - 166, { size: 12, lh: 17, color: C.ink2 });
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
      blit(ui.ctx, spr, x + 40, y + 88, 0.6);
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
