import { GAME_SUBTITLE, GAME_TITLE } from '../../core/brand';
import { Session } from '../../core/session';
import type { App } from '../app';
import { LW } from '../app';
import { blit, sprite } from '../gfx/cache';
import { drawFigure } from '../gfx/people';
import { INK, Pen } from '../gfx/pen';
import { drawTitleLive, drawTitleStatic, titleGeom } from '../gfx/titleart';
import { bgState, drawBgCover, sceneryVersion } from '../gfx/scenery';
import { GOLD, WOOD } from '../gfx/palette';
import { paperPanel } from './widgets';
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

/** 自制标题字样：木匾 + 描边渐变字 + 两束稻穗 + 布幡副题。 */
function drawLogo(p: Pen, cx: number, y: number, scale: number, t: number): void {
  p.at(cx, y, scale, () => {
    const w = 262, h = 92;
    // 悬挂绳
    for (const sx of [-1, 1]) { p.seg(sx * 96, -22, sx * 96, 4, INK, 5); p.seg(sx * 96, -22, sx * 96, 4, '#c8a468', 2.4); }
    p.rect(-w / 2 + 3, 6, w, h, 14, 'rgba(36,24,14,0.32)');
    p.rect(-w / 2, 0, w, h, 14, p.vgrad(0, h, '#e6b074', '#b9733d', '#8a4f28'), INK, 3.4);
    p.rect(-w / 2 + 6, 6, w - 12, h - 12, 10, p.vgrad(6, h - 12, '#f4dba4', '#e0b672'), INK, 2);
    for (let i = 0; i < 5; i++) p.seg(-w / 2 + 14, 16 + i * 15, w / 2 - 14, 18 + i * 15, 'rgba(120,70,30,0.12)', 1.6);
    for (const [nx, ny] of [[-w / 2 + 12, 12], [w / 2 - 12, 12], [-w / 2 + 12, h - 12], [w / 2 - 12, h - 12]]) { p.circle(nx, ny, 3, '#b8b0a0', INK, 1.4); }
    // 字：粗描边 + 米色内描 + 青绿渐变
    const c = p.c;
    c.font = '900 66px "STKaiti","KaiTi","Kaiti SC","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = 15; c.strokeStyle = INK; c.strokeText(GAME_TITLE, 0, h / 2 + 3);
    c.lineWidth = 8; c.strokeStyle = '#fff4d0'; c.strokeText(GAME_TITLE, 0, h / 2 + 3);
    c.fillStyle = p.vgrad(14, 66, '#9fdc5c', '#4b9a3c', '#2a6a38'); c.fillText(GAME_TITLE, 0, h / 2 + 3);
    p.seg(-62, 22, -40, 21, 'rgba(255,255,255,0.65)', 2.4);
    // 稻穗
    for (const sx of [-1, 1]) {
      p.at(sx * (w / 2 + 2), h / 2 + 10, 1, () => {
        p.path(`M0 ${h / 2} Q${sx * 6} 0 ${sx * 2} ${-h / 2 - 6}`, undefined, INK, 6); p.path(`M0 ${h / 2} Q${sx * 6} 0 ${sx * 2} ${-h / 2 - 6}`, undefined, '#5aa045', 3);
        for (let i = 0; i < 5; i++) { const yy = -h / 2 + i * 15, sw = Math.sin(t * 1.6 + i) * 1.5; p.oval(sx * (7 + sw), yy, 4.4, 8.4, p.vgrad(yy - 8, 16, '#ffe27a', '#e8a838'), INK, 1.8, sx * 0.9); }
      });
    }
    // 副题：布幡
    const sw = 168, sy = h + 8;
    p.path(`M${-sw / 2} ${sy} H${sw / 2} V${sy + 22} L${sw / 2 - 8} ${sy + 17} L${sw / 2 - 16} ${sy + 22} H${-sw / 2 + 16} L${-sw / 2 + 8} ${sy + 17} L${-sw / 2} ${sy + 22} Z`, p.vgrad(sy, 22, '#e9564a', '#b8301f'), INK, 2.4);
    p.text(GAME_SUBTITLE, 0, sy + 9, 12.5, '#fff0c8', undefined, 0, 'center', 900);
  });
}

export function drawTitle(app: App, ui: Ui): void {
  const c = ui.ctx, t = app.t, H = app.LH, W = LW;
  const p = new Pen(c);
  const wide = W > 600;
  const hasF = Session.hasSave('formal', app.plat.storage), hasT = Session.hasSave('trial', app.plat.storage);
  const nBtn = hasF || hasT ? 2 : 1, ch = 112 + nBtn * 46, cw = 172, gap = 12, x0 = wide ? W - cw * 2 - gap - 70 : (W - cw * 2 - gap) / 2;
  const y0 = H - ch - 62;
  // ---- 背景：手绘的渡口清晨。图没到先铺一层同色的晨光；没有这张图就退回代码画的渡口。
  const bs = bgState('title');
  const bgOk = bs === 'ready' && drawBgCover(c, 'title', 0, 0, W, H, wide ? 0.5 : 0.52, wide ? 0.5 : 0);
  if (!bgOk && bs === 'loading') { const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#e9c79a'); g0.addColorStop(0.6, '#cfdcc4'); g0.addColorStop(1, '#7a9a5a'); c.fillStyle = g0; c.fillRect(0, 0, W, H); }
  const g = titleGeom(W, H), px = app.scale * app.dpr;
  const hero = Math.round((wide ? H * 0.46 : H * 0.3));
  let figY = y0 + 22;
  if (!bgOk && bs !== 'loading') {
    blit(c, sprite(`title:${sceneryVersion()}:${Math.round(W)}x${Math.round(H)}`, W, H, 0, 0, px, (pp) => drawTitleStatic(pp, g)), 0, 0);
    const big = wide ? 1.15 : 1;
    drawTitleLive(p, g, t, (bx, by) => drawFigure(p, 'lugui', bx - 27 * 0.7, by + 0.4, 46 * big, { pose: 'work', t, dir: 1, expr: 'calm', seed: 3 }));
    figY = g.bank + 12;
  } else if (bgOk) {
    // 活的部分：贴着水面飘的薄雾、几只飞鸟、岸边草丛的轻摆在图里已经有，这里只加雾和鸟
    const wy = H * (wide ? 0.5 : 0.62);
    for (let i = 0; i < 4; i++) { const x = ((t * (4 + i * 1.5) + i * 150) % (W + 320)) - 160; p.oval(x, wy + i * 14, 120 + i * 24, 7 + i * 2, `rgba(255,255,255,${0.16 - i * 0.025})`); }
    for (let i = 0; i < 3; i++) { const bx = ((t * 20 + i * 130) % (W + 60)) - 30, by = H * 0.34 + Math.sin(t * 2 + i) * 5 + i * 14; p.path(`M${bx - 6} ${by} q3 -4 6 0 q3 -4 6 0`, undefined, 'rgba(70,52,44,0.8)', 1.6); }
    if (wide) figY = H * 0.9;
  }
  // 人物站在岸边（草地）：主角在前，阿拾在左后；脚部被下面的卡片遮一点点，像站在柜台后
  drawFigure(p, 'ashi', W * (wide ? 0.33 : 0.3), figY - 2, hero * 0.8, { pose: 'idle', t, dir: 1, expr: 'calm', seed: 1 });
  drawFigure(p, 'guanshi', W * (wide ? 0.44 : 0.62), figY, hero, { pose: 'idle', t, dir: -1, expr: 'calm', seed: 5 });
  drawLogo(p, W / 2, 34 + app.safeTop, wide ? 1.3 : 1.12, t);

  const card = (x: number, name: string, desc: string, col: string) => {
    paperPanel(p, x, y0, cw, ch, 16);
    p.rect(x + 4, y0 + 4, cw - 8, 30, 12, p.vgrad(y0 + 4, 30, tone2(col, 0.2), col), INK, 1.8);
    p.text(name, x + cw / 2, y0 + 20, 17, '#fff6dc', INK, 3.4, 'center', 900);
    ui.para(desc, x + 12, y0 + 42, cw - 24, { size: 12, lh: 17, color: C.ink2 });
  };
  card(x0, '正式', '从一座荒废的渡口开始。五章主线，离线收益有上限。', '#5d8a4a');
  if (hasF && ui.button('title:cont-formal', '继续', x0 + 12, y0 + 98, cw - 24, 40, { fill: C.green })) app.startGame('formal', false);
  if (ui.button('title:new-formal', hasF ? '重新开始' : '开始游戏', x0 + 12, y0 + (hasF ? 144 : 98), cw - 24, 40, { fill: hasF ? C.ink3 : C.green })) {
    if (hasF) confirmPopup(app, '覆盖正式存档？', '重新开始会覆盖现有的正式存档，无法恢复。如果想留着，请先在"更多"里导出。', '覆盖并重来', () => app.startGame('formal', true));
    else app.startGame('formal', true);
  }
  const x1 = x0 + cw + gap;
  card(x1, '体验', '资源无限，建造即成，可跳季节、触发春节。不影响正式存档。', '#e0802a');
  if (hasT && ui.button('title:cont-trial', '继续体验', x1 + 12, y0 + 98, cw - 24, 40, { fill: C.orange })) app.startGame('trial', false);
  if (ui.button('title:new-trial', hasT ? '新的体验' : '进入体验', x1 + 12, y0 + (hasT ? 144 : 98), cw - 24, 40, { fill: hasT ? C.ink3 : C.orange })) {
    if (hasT) confirmPopup(app, '覆盖体验存档？', '会覆盖体验存档（不影响正式存档）。', '覆盖并重来', () => app.startGame('trial', true));
    else app.startGame('trial', true);
  }
  if (ui.button('title:import', '导入存档', x0, y0 + ch + 10, cw, 36, { fill: '#8a6a48', size: 14 })) void importFlow(app);
  if (ui.button('title:about', '关于', x1, y0 + ch + 10, cw, 36, { fill: '#8a6a48', size: 14 })) infoPopup(app, '关于', `${GAME_TITLE}是一款原创的古风种田经营小游戏：人物、剧情、美术、音乐都是为它单独创作的，画面是原创的手绘水彩，加上代码绘制的界面与细节，音乐音效由程序合成。\n\n没有充值、没有广告、没有抽卡。`);
  if (app.titleMsg) p.text(app.titleMsg, W / 2, y0 + ch + 58, 12, '#ffd0c0', INK, 3, 'center', 900);
  void GOLD; void WOOD;
}
import { tone as tone2 } from '../gfx/pen';
