import { App } from '../ui/app';
import { advanceDay } from '../core/tick';
import { createWebPlatform, fitCanvas } from '../platform/web';
import { setArtSource } from '../ui/gfx/portraits';
import { setScenerySource, preloadScenery, sceneryVersion, hasBuildingArt, bgState } from '../ui/gfx/scenery';
import { webArtSources } from './artSource';

declare global { interface Window { __qinghe?: unknown } }
const canvas = document.getElementById('game') as HTMLCanvasElement;
const qs = new URLSearchParams(location.search);
// 画廊页（开发用，?gallery=buildings|people）：不能在模块顶层 throw——打包后会让后面的预加载辅助变量没初始化，页面黑屏。
const galleryOnly = qs.has('gallery');
if (galleryOnly) void import('./gallery').then((g) => g.runGallery(canvas, qs.get('gallery')!, +(qs.get('season') ?? 0), qs.get('ids')?.split(',')));
else boot();

function boot(): void {
const plat = createWebPlatform(canvas);
{ const src = webArtSources(); setArtSource(src.people); setScenerySource(src.scenery); preloadScenery(); }
fitCanvas(canvas, plat);
const app = new App(plat);
if (qs.has('seed')) app.fixedSeed = +(qs.get('seed') ?? 0) | 0;
const onResize = () => { fitCanvas(canvas, plat); app.resize(); };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

// 测试与排错用：不改变游戏行为
window.__qinghe = {
  app,
  buttons: () => app.ui.buttons.map((b) => ({ ...b, cx: app.offX + (b.x + b.w / 2) * app.scale, cy: app.offY + (b.y + b.h / 2) * app.scale })),
  state: () => (app.session ? JSON.parse(JSON.stringify(app.session.state)) : null),
  scene: () => app.scene,
  advance: (n: number) => { const st = app.session!.state; for (let i = 0; i < n; i++) advanceDay(st); app.session!.touch(); },
  exportText: () => app.session!.exportText(),
  /** 插画加载情况（测试用）：建筑图、背景图是否已就绪 */
  art: () => ({ version: sceneryVersion(), house: hasBuildingArt('house', 3), brewery: hasBuildingArt('brewery', 5), bgTitle: bgState('title'), bgField: bgState('field') }),
};
}
