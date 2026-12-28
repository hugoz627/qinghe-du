// 微信小游戏入口。只依赖 wx 与 Canvas 2D，不碰 DOM。
import { advanceDay } from '../core/tick';
import { createWechatPlatform } from '../platform/wechat';
import { App } from '../ui/app';
import { setArtSource } from '../ui/gfx/portraits';
import { preloadScenery, setScenerySource } from '../ui/gfx/scenery';

// 构建脚本注入：{ people, scenery, pkg }（各自 { manifest, root }）；没有插画时 people/scenery 为 null
declare const __QH_ART__: { people: { manifest: unknown; root: string } | null; scenery: { manifest: unknown; root: string } | null; pkg: string | null } | undefined;

const plat = createWechatPlatform();
if (typeof __QH_ART__ !== 'undefined' && __QH_ART__) {
  const a = __QH_ART__;
  // 两套图共用一个分包：加载一次，两边都等它
  let sub: Promise<void> | null = null;
  const prepare = (): Promise<void> => (a.pkg && wx.loadSubpackage ? (sub ??= new Promise<void>((res, rej) => { wx.loadSubpackage!({ name: a.pkg!, success: () => res(), fail: (e) => rej(e) }); })) : Promise.resolve());
  if (a.people) setArtSource({ manifest: a.people.manifest, url: (p) => a.people!.root + p, prepare });
  if (a.scenery) { setScenerySource({ manifest: a.scenery.manifest, url: (p) => a.scenery!.root + p, prepare }); preloadScenery(); }
}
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
