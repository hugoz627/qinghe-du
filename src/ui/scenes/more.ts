import { sceneryVersion } from '../gfx/scenery';
import { GAME_TITLE } from '../../core/brand';
import { exportSave } from '../../core/save';
import type { App } from '../app';
import { LW } from '../app';
import { BUILDINGS } from '../../core/data/buildings';
import { RESIDENTS } from '../../core/data/residents';
import { CHAPTERS } from '../../core/data/chapters';
import { storyFor } from '../../core/data/stories';
import { SEASON_NAMES, dateOf } from '../../core/calendar';
import { festivals } from '../../core/festival';
import { blit, sprite } from '../gfx/cache';
import { drawBuildingStatic, SPRITE_BOX } from '../gfx/buildings';
import { drawFestDoorCloseup } from '../gfx/scenery';
import { drawPortraitCard } from '../gfx/people';
import { INK, Pen } from '../gfx/pen';
import { C, type Rect, type Ui } from '../ui';
import { confirmPopup, infoPopup } from './popup';
import { importFlow } from './title';
import { openTrialPanel } from './trialPanel';

let moreH = 900;
export function drawMore(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  ui.rrect(8, r.y + 6, LW - 16, r.h - 8, 12, 'rgba(244,236,216,0.94)', C.line);
  ui.scrollArea('more', 8, r.y + 10, LW - 16, r.h - 16, moreH, () => {
  let y = r.y + 18;
  const w = LW - 40;
  ui.text(`${GAME_TITLE} · ${st.mode === 'trial' ? '体验模式（独立存档）' : '正式模式'}`, 20, y, { size: 15, bold: true, color: st.mode === 'trial' ? C.orange : C.greenD }); y += 30;
  if (st.mode === 'trial') {
    if (ui.button('more:trial', '体验面板（满级 / 跳转 / 活动）', 20, y, w, 44, { fill: C.orange, size: 15 })) openTrialPanel(app);
    y += 54;
  }
  if (ui.button('more:save', '立即保存', 20, y, (w - 8) / 2, 40, { fill: C.green })) { app.session!.save(app.plat.now()); app.toast('已保存'); }
  if (ui.button('more:export', '导出存档', 20 + (w - 8) / 2 + 8, y, (w - 8) / 2, 40, { fill: C.green })) exportFlow(app);
  y += 48;
  if (ui.button('more:import', '导入存档（会替换对应模式的存档）', 20, y, w, 40, { fill: C.ink2, size: 14 })) {
    confirmPopup(app, '导入存档', '导入会把存档写入它自己所属的模式（正式存档只会进正式槽，体验存档只会进体验槽），并立刻切换过去。', '继续导入', () => void importFlow(app));
  }
  y += 52;
  // 音量
  ui.text('音乐', 20, y + 6, { size: 14 });
  ui.bar(70, y + 12, 200, 8, app.musicVol, C.green);
  if (ui.hit('vol:m', '音乐音量', 60, y, 220, 30)) { app.musicVol = app.musicVol >= 0.99 ? 0 : Math.min(1, app.musicVol + 0.25); app.plat.audio.setVolume(app.musicVol, app.sfxVol); }
  ui.text(`${Math.round(app.musicVol * 100)}%`, 280, y + 6, { size: 13, color: C.ink2 });
  y += 34;
  ui.text('音效', 20, y + 6, { size: 14 });
  ui.bar(70, y + 12, 200, 8, app.sfxVol, C.gold);
  if (ui.hit('vol:s', '音效音量', 60, y, 220, 30)) { app.sfxVol = app.sfxVol >= 0.99 ? 0 : Math.min(1, app.sfxVol + 0.25); app.plat.audio.setVolume(app.musicVol, app.sfxVol); app.sfx('coin'); }
  ui.text(`${Math.round(app.sfxVol * 100)}%`, 280, y + 6, { size: 13, color: C.ink2 });
  y += 44;
  if (ui.button('more:title', '回到标题', 20, y, (w - 8) / 2, 40, { fill: C.ink3 })) app.toTitle();
  if (ui.button('more:about', '说明', 20 + (w - 8) / 2 + 8, y, (w - 8) / 2, 40, { fill: C.ink3 })) infoPopup(app, '说明', '一日约 30 秒（正式模式可切 2 倍）。离开游戏后，每 10 分钟折 1 日，最多折 36 日（约 6 小时），期间不会发生需要你决定的事。\n\n存档自动保存；导出的文本在两端通用。');
  y += 52;
  y += 8;
  y = drawChronicle(app, ui, y, w);
  moreH = y - r.y + 24;
  }, '#f1e5c4');
}

export function exportFlow(app: App): void {
  const text = exportSave(app.session!.state);
  const mode = app.session!.state.mode === 'trial' ? 'trial' : 'formal';
  void app.plat.clipboard.write(text).then((ok) => {
    if (app.plat.saveFile) { app.plat.saveFile(`qinghe-${mode}.txt`, text); app.toast(ok ? '已复制并下载存档文件' : '已下载存档文件'); }
    else app.toast(ok ? '存档文本已复制到剪贴板' : '复制失败，请稍后再试');
  });
}

/** 小镇年表：档案、建筑图鉴、居民册、章节、节庆收藏、近况。全部来自存档里已有的数据。 */
function drawChronicle(app: App, ui: Ui, y0: number, w: number): number {
  const st = app.session!.state, p = new Pen(ui.ctx), px = app.scale * app.dpr;
  let y = y0;
  const head = (t: string) => { p.text(t, 20, y + 8, 15, C.greenD, undefined, 0, 'left', 900); p.seg(20 + p.measure(t, 15, 900) + 8, y + 9, 20 + w, y + 9, 'rgba(120,100,70,0.3)', 1.2); y += 26; };
  // 小镇档案
  head('小镇档案');
  const chips: [string, string][] = [['已玩', `${st.stats.daysPlayed} 日`], ['收获', `${st.stats.harvested}`], ['订单', `${st.stats.ordersDone}`], ['建造', `${st.stats.built}`], ['见闻', `${st.stats.eventsSeen}`]];
  const cw = (w - 4 * 6) / 5;
  chips.forEach(([k, v], i) => { const x = 20 + i * (cw + 6); p.rect(x, y, cw, 44, 10, p.vgrad(y, 44, '#fffbef', '#eadfbc'), INK, 1.6); p.text(v, x + cw / 2, y + 17, 15, INK, undefined, 0, 'center', 900); p.text(k, x + cw / 2, y + 34, 10.5, C.ink3, undefined, 0, 'center', 700); });
  y += 58;
  // 建筑图鉴：建成过的显示图和最高等级，没建过的留一个暗框
  head('建筑图鉴');
  const per = 5, bw = (w - (per - 1) * 6) / per, bh = 64;
  BUILDINGS.forEach((def, i) => {
    const x = 20 + (i % per) * (bw + 6), yy = y + Math.floor(i / per) * (bh + 22);
    const lv = st.buildings.reduce((m, b) => (b && b.id === def.id ? Math.max(m, b.level) : m), 0);
    p.rect(x, yy, bw, bh, 10, lv ? p.vgrad(yy, bh, '#e4f1d6', '#bcd8a4') : 'rgba(150,140,120,0.28)', INK, 1.6);
    if (lv) {
      const season = dateOf(st.day).season;
      const spr = sprite(`b:${def.id}:${lv}:${season}:false`, SPRITE_BOX.w, SPRITE_BOX.h, SPRITE_BOX.ox, SPRITE_BOX.oy, px * 0.4, (pp) => drawBuildingStatic(pp, def.id, { L: lv, season, festive: false }));
      const c = ui.ctx; c.save(); c.beginPath(); c.rect(x + 1, yy + 1, bw - 2, bh - 2); c.clip(); if (!(app.spring && drawFestDoorCloseup(c, def.id, lv, x + 1, yy + 1, bw - 2, bh - 2, app.scale * app.dpr, 1.5))) blit(c, spr, x + bw / 2, yy + bh - 8, Math.min(0.42, (bw - 6) / 120)); c.restore();
      p.circle(x + 9, yy + 9, 7, lv >= 5 ? '#ffe08a' : lv >= 3 ? '#d8f0c8' : '#f6ecd0', INK, 1.6); p.text(String(lv), x + 9, yy + 9.6, 9, INK, undefined, 0, 'center', 900);
    } else p.text('？', x + bw / 2, yy + bh / 2 + 1, 20, 'rgba(90,70,50,0.4)', undefined, 0, 'center', 900);
    p.text(def.name, x + bw / 2, yy + bh + 11, 11, lv ? INK : C.ink3, undefined, 0, 'center', 800);
  });
  y += Math.ceil(BUILDINGS.length / per) * (bh + 22) + 8;
  // 居民册
  head('居民册');
  const pw = (w - 6 * 5) / 6;
  RESIDENTS.forEach((def, i) => {
    const rs = st.residents[def.id], x = 20 + (i % 6) * (pw + 5), yy = y + Math.floor(i / 6) * 84;
    let total = 0; while (storyFor(def.id, total)) total++;
    drawPortraitCard(p, def.id, x + (pw - 40) / 2, yy, 40);
    if (!rs.present) p.rect(x + (pw - 40) / 2, yy, 40, 40, 6, 'rgba(60,50,40,0.55)');
    p.text(def.name.length > 3 ? def.name.slice(0, 3) : def.name, x + pw / 2, yy + 52, 11, rs.present ? INK : C.ink3, undefined, 0, 'center', 900);
    p.text(rs.present ? `${rs.level}级·故事${rs.story}/${total}` : '未到', x + pw / 2, yy + 66, 9, C.ink3, undefined, 0, 'center', 700);
  });
  y += Math.ceil(RESIDENTS.length / 6) * 84 + 4;
  // 章节
  head('走过的章节');
  CHAPTERS.forEach((ch, i) => {
    const done = st.chapter > i, now = st.chapter === i;
    p.circle(28, y + 10, 7, done ? '#8fd05a' : now ? '#ffd27a' : '#d8ccae', INK, 1.5);
    if (done) p.path(`M${24.6} ${y + 10.4} l2.6 2.8 l4.6 -5`, undefined, INK, 1.8);
    ui.text(ch.title, 42, y + 2, { size: 13, bold: done || now, color: done || now ? C.ink : C.ink3, max: w - 90 });
    ui.text(done ? '已完成' : now ? '进行中' : '未至', 20 + w, y + 3, { size: 11, color: done ? C.greenD : now ? C.orange : C.ink3, align: 'right' });
    y += 24;
  });
  y += 6;
  // 节庆收藏
  const fs = festivals(), all = fs.flatMap((f) => f.collection), have = all.filter((c) => st.festival.collection[c.id] !== undefined);
  head(`节庆收藏 ${have.length}/${all.length}`);
  const cwid = (w - 3 * 6) / 4;
  all.forEach((c, i) => {
    const got = st.festival.collection[c.id] !== undefined, x = 20 + (i % 4) * (cwid + 6), yy = y + Math.floor(i / 4) * 34;
    p.rect(x, yy, cwid, 28, 8, got ? p.vgrad(yy, 28, '#fff2c8', '#f2d27a') : 'rgba(150,140,120,0.28)', INK, 1.4);
    ui.text(got ? c.name : '？？？', x + cwid / 2, yy + 14, { size: 11, bold: got, color: got ? INK : C.ink3, align: 'center', base: 'middle', max: cwid - 6 });
  });
  y += Math.ceil(all.length / 4) * 34 + 8;
  // 近况年表
  head('小镇年表');
  const recent = st.log.slice(-8).reverse();
  if (!recent.length) { ui.text('还没有什么好记的。', 20, y, { size: 12, color: C.ink3 }); y += 22; }
  recent.forEach((l) => {
    const d = dateOf(l.day);
    ui.text(`${SEASON_NAMES[d.season]}${d.dayOfSeason}日`, 20, y, { size: 11.5, color: C.orange, bold: true });
    y += ui.para(l.text, 74, y, w - 56, { size: 12, lh: 17, color: C.ink2 }) + 4;
  });
  return y + 6;
}
