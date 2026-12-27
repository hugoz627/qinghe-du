import { GAME_TITLE } from '../../core/brand';
import { exportSave } from '../../core/save';
import type { App } from '../app';
import { LW } from '../app';
import { C, type Rect, type Ui } from '../ui';
import { confirmPopup, infoPopup } from './popup';
import { importFlow } from './title';
import { openTrialPanel } from './trialPanel';

export function drawMore(app: App, ui: Ui, r: Rect): void {
  const st = app.session!.state;
  ui.rrect(8, r.y + 6, LW - 16, r.h - 8, 12, 'rgba(244,236,216,0.94)', C.line);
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
  ui.para(`已玩 ${st.stats.daysPlayed} 日 · 累计收获 ${st.stats.harvested} · 订单 ${st.stats.ordersDone}`, 20, y, w, { size: 12, color: C.ink3 });
}

export function exportFlow(app: App): void {
  const text = exportSave(app.session!.state);
  const mode = app.session!.state.mode === 'trial' ? 'trial' : 'formal';
  void app.plat.clipboard.write(text).then((ok) => {
    if (app.plat.saveFile) { app.plat.saveFile(`qinghe-${mode}.txt`, text); app.toast(ok ? '已复制并下载存档文件' : '已下载存档文件'); }
    else app.toast(ok ? '存档文本已复制到剪贴板' : '复制失败，请稍后再试');
  });
}
