// 美术画廊：?gallery=buildings|people|crops 打开，用来逐项检查画风（开发用，不影响游戏）。
import { drawBuildingAnim, drawBuildingStatic } from '../ui/gfx/buildings';
import { Pen } from '../ui/gfx/pen';
import { LOOKS, drawFigure, drawPortrait, type Expr, type Pose } from '../ui/gfx/people';

export function runGallery(canvas: HTMLCanvasElement, kind: string, season: number, ids?: string[]): void {
  const ctx = canvas.getContext('2d')!;
  const dpr = 2;
  const W = 1200, H = 800;
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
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
          drawBuildingStatic(p, id, { L, season, festive: false });
          drawBuildingAnim(p, id, { L, season, festive: false }, t);
          ctx.restore();
        });
      });
    }
    if (kind === 'people') {
      const p = new Pen(ctx);
      const ids = Object.keys(LOOKS);
      const poses: Pose[] = ['idle', 'walk', 'work', 'rest'];
      const ex: Expr[] = ['calm', 'smile', 'stern', 'sad', 'smile', 'calm', 'calm'];
      ids.forEach((id, i) => {
        const x = 90 + i * 165;
        ctx.save(); ctx.beginPath(); ctx.arc(x, 100, 70, 0, 6.3); ctx.fillStyle = '#f4ecd8'; ctx.fill(); ctx.strokeStyle = '#46302a'; ctx.lineWidth = 4; ctx.stroke(); ctx.clip();
        drawPortrait(p, id, x - 70, 30, 140, ex[i], t);
        ctx.restore();
        poses.forEach((ps, j) => drawFigure(p, id, x - 40 + (j % 2) * 70, 330 + Math.floor(j / 2) * 150 + 20, 120, { pose: ps, t, dir: 1, expr: ex[i] }));
        drawFigure(p, id, x, 700, 30, { pose: 'walk', t, dir: 1 });
        drawFigure(p, id, x + 40, 700, 42, { pose: 'work', t, dir: -1 });
      });
    }
  };
  let t0 = 0;
  const loop = (ms: number) => { if (!t0) t0 = ms; draw((ms - t0) / 1000); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
