import { GAME_SUBTITLE, GAME_TITLE } from '../../core/brand';
import { Session } from '../../core/session';
import type { App } from '../app';
import { LW } from '../app';
import { drawLantern } from '../art';
import { C, type Ui } from '../ui';
import { confirmPopup, infoPopup } from './popup';

export async function importFlow(app: App): Promise<void> {
  const p = app.plat;
  let text: string | null = null;
  if (p.promptText) text = await p.promptText('粘贴存档文本（以 QHD1: 开头）。留空则尝试读取剪贴板。', '');
  if (!text) text = await p.clipboard.read();
  if (!text) { app.toast('没有拿到存档文本'); return; }
  try {
    const s = Session.importText(text, p.storage, p.now());
    app.adopt(s);
    app.toast(s.state.mode === 'trial' ? '已导入体验存档' : '已导入正式存档');
  } catch (e) {
    app.toast(e instanceof Error ? e.message : '导入失败');
  }
}

export function drawTitle(app: App, ui: Ui): void {
  const c = ui.ctx, t = app.t, H = app.LH;
  // 远山、江、渡口小景
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#dfe9dc'); g.addColorStop(0.55, '#f4ecd8'); g.addColorStop(1, '#d9c9a2');
  c.fillStyle = g; c.fillRect(0, 0, LW, H);
  c.fillStyle = 'rgba(120,150,130,0.35)'; c.beginPath(); c.moveTo(0, 250); c.quadraticCurveTo(80, 170, 160, 240); c.quadraticCurveTo(250, 150, 330, 230); c.quadraticCurveTo(370, 200, 390, 240); c.lineTo(390, 300); c.lineTo(0, 300); c.fill();
  c.fillStyle = 'rgba(100,135,115,0.45)'; c.beginPath(); c.moveTo(0, 280); c.quadraticCurveTo(100, 220, 200, 275); c.quadraticCurveTo(300, 230, 390, 280); c.lineTo(390, 320); c.lineTo(0, 320); c.fill();
  c.fillStyle = 'rgba(106,160,184,0.55)'; c.fillRect(0, 300, LW, 40);
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath();
  for (let i = 0; i < 7; i++) { const x = ((i * 61 + t * 12) % 420) - 15; c.moveTo(x, 312 + (i % 3) * 8); c.lineTo(x + 18, 312 + (i % 3) * 8); }
  c.stroke();
  // 小舟
  const bx = 90 + Math.sin(t * 0.4) * 10, by = 318 + Math.sin(t * 1.3) * 1.5;
  c.fillStyle = '#5a4634'; c.beginPath(); c.moveTo(bx - 22, by); c.lineTo(bx + 22, by); c.lineTo(bx + 14, by + 8); c.lineTo(bx - 14, by + 8); c.fill();
  c.fillStyle = '#d9cdb0'; c.fillRect(bx - 1, by - 24, 2, 24); c.beginPath(); c.moveTo(bx + 1, by - 24); c.lineTo(bx + 15, by - 8); c.lineTo(bx + 1, by - 8); c.fill();
  // 标题
  ui.text(GAME_TITLE, LW / 2, 74 + app.safeTop, { size: 64, bold: true, align: 'center', color: '#2f3d2a' });
  ui.text(GAME_SUBTITLE, LW / 2, 150 + app.safeTop, { size: 15, align: 'center', color: C.ink2 });
  drawLantern(c, 40, 60 + app.safeTop, 22, t); drawLantern(c, LW - 40, 60 + app.safeTop, 22, t + 1);

  const hasF = Session.hasSave('formal', app.plat.storage), hasT = Session.hasSave('trial', app.plat.storage);
  const y0 = Math.max(350, H * 0.45);
  const cw = 170, gap = 12, x0 = (LW - cw * 2 - gap) / 2;
  // 正式
  ui.rrect(x0, y0, cw, 222, 12, 'rgba(255,250,240,0.92)', C.line);
  ui.text('正式', x0 + cw / 2, y0 + 12, { size: 20, bold: true, align: 'center', color: C.greenD });
  ui.para('从一座荒废的渡口开始。五章主线，离线收益有上限，存档独立。', x0 + 12, y0 + 44, cw - 24, { size: 12.5, lh: 18, color: C.ink2 });
  if (hasF && ui.button('title:cont-formal', '继续', x0 + 12, y0 + 122, cw - 24, 40, { fill: C.green })) app.startGame('formal', false);
  if (ui.button('title:new-formal', hasF ? '重新开始' : '开始游戏', x0 + 12, y0 + (hasF ? 170 : 122), cw - 24, 40, { fill: hasF ? C.ink3 : C.green })) {
    if (hasF) confirmPopup(app, '覆盖正式存档？', '重新开始会覆盖现有的正式存档，无法恢复。如果想留着，请先在"更多"里导出。', '覆盖并重来', () => app.startGame('formal', true));
    else app.startGame('formal', true);
  }
  // 体验
  const x1 = x0 + cw + gap;
  ui.rrect(x1, y0, cw, 222, 12, 'rgba(255,246,230,0.92)', C.orange);
  ui.text('体验', x1 + cw / 2, y0 + 12, { size: 20, bold: true, align: 'center', color: C.orange });
  ui.para('资源无限，建造即成，倍速、跳季节、一键满级，随时触发事件与春节。不影响正式存档。', x1 + 12, y0 + 44, cw - 24, { size: 12.5, lh: 18, color: C.ink2 });
  if (hasT && ui.button('title:cont-trial', '继续体验', x1 + 12, y0 + 122, cw - 24, 40, { fill: C.orange })) app.startGame('trial', false);
  if (ui.button('title:new-trial', hasT ? '新的体验' : '进入体验', x1 + 12, y0 + (hasT ? 170 : 122), cw - 24, 40, { fill: hasT ? C.ink3 : C.orange })) {
    if (hasT) confirmPopup(app, '覆盖体验存档？', '会覆盖体验存档（不影响正式存档）。', '覆盖并重来', () => app.startGame('trial', true));
    else app.startGame('trial', true);
  }
  if (ui.button('title:import', '导入存档', x0, y0 + 232, cw, 36, { fill: C.ink2, size: 14 })) void importFlow(app);
  if (ui.button('title:about', '关于', x1, y0 + 232, cw, 36, { fill: C.ink2, size: 14 })) infoPopup(app, '关于', `${GAME_TITLE}是一款原创的古风种田经营小游戏：人物、剧情、美术、音乐都是为它单独创作的，画面由代码绘制，音乐音效由程序合成。\n\n没有充值、没有广告、没有抽卡。`);
  if (app.titleMsg) ui.text(app.titleMsg, LW / 2, y0 + 276, { size: 12, color: C.red, align: 'center' });
}
