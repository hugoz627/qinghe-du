// 美术画廊：?gallery=buildings|people|crops 打开，用来逐项检查画风（开发用，不影响游戏）。
import { drawBuildingAnim, drawBuildingStatic } from '../ui/gfx/buildings';
import { setCanvasFactory, setScreenPx } from '../ui/gfx/cache';
import { setArtSource, setImageLoader } from '../ui/gfx/portraits';
import { buildingTier, preloadScenery, setScenerySource, sceneryVersion } from '../ui/gfx/scenery';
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
  const marks = new URLSearchParams(location.search).has('marks');
  const zoom = +(new URLSearchParams(location.search).get('zoom') ?? 1.55);
  setScreenPx(dpr * zoom);     // 画廊里建筑是整体放大画的：精灵烘焙的清晰度要跟上（春联的字够大才写字）
  const festive = season === 4, sn = festive ? 3 : season;   // season=4：春节（雪夜 + 灯笼春联）
  const draw = (t: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#cfe8dc'); g.addColorStop(1, '#a8d070'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (kind === 'buildings') {
      const list = ids ?? ['house', 'granary', 'dock', 'market', 'mill', 'temple'];
      // zoom：每座建筑一整行（三档并排）放大看细节；默认 1.55，六座一屏
      const big = zoom > 2;
      list.forEach((id, i) => {
        [1, 3, 5].forEach((L, j) => {
          const cx = big ? 100 + j * 390 : 100 + Math.floor(i / 3) * 600 + j * 200, cy = big ? 230 + (i % 3) * 260 : 190 + (i % 3) * 240;
          ctx.save(); ctx.translate(cx + (big ? 70 : 0), cy + (big ? 20 : 0)); ctx.scale(zoom, zoom);
          const p = new Pen(ctx);
          drawBuildingStatic(p, id, { L, season: sn, festive });
          drawBuildingAnim(p, id, { L, season: sn, festive }, t);
          if (marks) { const tr = buildingTier(id, L); if (tr) { const x = tr.w * tr.door[0] - tr.w * tr.foot[0], yb = tr.h * tr.door[1] - tr.h * tr.foot[1], hh = tr.h * tr.door[2]; ctx.strokeStyle = '#f0f'; ctx.lineWidth = 0.6; ctx.strokeRect(x - 3, yb - hh, 6, hh); ctx.beginPath(); ctx.moveTo(x - 8, yb); ctx.lineTo(x + 8, yb); ctx.stroke(); } }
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
