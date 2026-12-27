import { App } from '../ui/app';
import { advanceDay } from '../core/tick';
import { createWebPlatform, fitCanvas } from '../platform/web';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const qs = new URLSearchParams(location.search);
if (qs.has('gallery')) { void import('./gallery').then((g) => g.runGallery(canvas, qs.get('gallery')!, +(qs.get('season') ?? 0), qs.get('ids')?.split(','))); throw new Error('gallery'); }
const plat = createWebPlatform(canvas);
fitCanvas(canvas, plat);
const app = new App(plat);
if (qs.has('seed')) app.fixedSeed = +(qs.get('seed') ?? 0) | 0;
const onResize = () => { fitCanvas(canvas, plat); app.resize(); };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

// 测试与排错用：不改变游戏行为
declare global { interface Window { __qinghe?: unknown } }
window.__qinghe = {
  app,
  buttons: () => app.ui.buttons.map((b) => ({ ...b, cx: app.offX + (b.x + b.w / 2) * app.scale, cy: app.offY + (b.y + b.h / 2) * app.scale })),
  state: () => (app.session ? JSON.parse(JSON.stringify(app.session.state)) : null),
  scene: () => app.scene,
  advance: (n: number) => { const st = app.session!.state; for (let i = 0; i < n; i++) advanceDay(st); app.session!.touch(); },
  exportText: () => app.session!.exportText(),
};
