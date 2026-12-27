// 微信小游戏入口。只依赖 wx 与 Canvas 2D，不碰 DOM。
import { advanceDay } from '../core/tick';
import { createWechatPlatform } from '../platform/wechat';
import { App } from '../ui/app';

const plat = createWechatPlatform();
const app = new App(plat);
// 与网页端同样的排错/冒烟测试入口
GameGlobal.__qinghe = {
  app,
  buttons: () => app.ui.buttons.map((b) => ({ ...b, cx: app.offX + (b.x + b.w / 2) * app.scale, cy: app.offY + (b.y + b.h / 2) * app.scale })),
  state: () => (app.session ? JSON.parse(JSON.stringify(app.session.state)) : null),
  scene: () => app.scene,
  advance: (n: number) => { const st = app.session!.state; for (let i = 0; i < n; i++) advanceDay(st); app.session!.touch(); },
  exportText: () => app.session!.exportText(),
};
