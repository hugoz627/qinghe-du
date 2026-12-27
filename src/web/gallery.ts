// 美术画廊：?gallery=buildings|people|crops 打开，用来逐项检查画风（开发用，不影响游戏）。
import { drawBuildingAnim, drawBuildingStatic } from '../ui/gfx/buildings';
import { setCanvasFactory } from '../ui/gfx/cache';
import { setArtSource, setImageLoader } from '../ui/gfx/portraits';
import { preloadScenery, setScenerySource, sceneryVersion } from '../ui/gfx/scenery';
import { webArtSources } from './artSource';
import { Pen } from '../ui/gfx/pen';
import { LOOKS, drawFigure, drawPortraitCard, type Expr, type Pose } from '../ui/gfx/people';

export function runGallery(canvas: HTMLCanvasElement, kind: string, season: number, ids?: string[]): void {
  // 画廊也接上插画：人物与场景图（和游戏里同一套来源与加载器）
  setImageLoader((src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('图片加载失败')); im.src = src; }));
  const srcs = webArtSources(); setArtSource(srcs.people); setScenerySource(srcs.scenery); preloadScenery();
  setCanvasFactory((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const ctx = canvas.getContext('2d')!;
  const dpr = 2;
  const W = kind === 'people' ? 1200 : 1200, H = 800;
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const festive = season === 4, sn = festive ? 3 : season;   // season=4：春节（雪夜 + 灯笼春联）
  const draw = (t: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#cfe8dc'); g.addColorStop(1, '#a8d070'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (kind === 'buildings') {
      const list = ids ?? ['house', 'granary', 'dock', 'market', 'mill', 'temple'];
      list.forEach((id, i) => {
        [1, 3, 5].forEach((L, j) => {
          const block = Math.floor(i / 3), row = i % 3;
          const cx = 100 + block * 600 + j * 200, cy = 190 + row * 240;
          ctx.save(); ctx.translate(cx, cy); ctx.scale(1.55, 1.55);
          const p = new Pen(ctx);
          drawBuildingStatic(p, id, { L, season: sn, festive });
          drawBuildingAnim(p, id, { L, season: sn, festive }, t);
          ctx.restore();
        });
      });
    }
    if (kind === 'people') {
      const p = new Pen(ctx);
      const ids = Object.keys(LOOKS);
      const poses: Pose[] = ['idle', 'walk', 'work', 'rest'];
      const ex: Expr[] = ['kind', 'sly', 'stern', 'calm', 'bright', 'smile', 'sad'];
      ids.forEach((id, i) => {
        const x = 22 + i * 168;
        drawPortraitCard(p, id, x, 40, 136, ex[i], t);
        poses.forEach((ps, j) => drawFigure(p, id, x + 36 + (j % 2) * 70, 300 + Math.floor(j / 2) * 170, 120, { pose: ps, t, dir: 1, expr: ex[i] }));
        drawFigure(p, id, x + 30, 700, 34, { pose: 'walk', t, dir: 1 });
        drawFigure(p, id, x + 70, 700, 34, { pose: 'work', t, dir: -1 });
        drawFigure(p, id, x + 110, 700, 34, { pose: 'rest', t, dir: 1 });
      });
    }
  };
  let t0 = 0;
  const loop = (ms: number) => { if (!t0) t0 = ms; draw((ms - t0) / 1000); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
