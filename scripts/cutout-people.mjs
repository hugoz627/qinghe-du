// 人物插画抠图：把浅灰纸底的全身图变成透明底 PNG，并裁出胸像。只读源目录，输出到 art/people/<id>/。
// 用法：node scripts/cutout-people.mjs <源目录> [id ...]   （源目录里的 <id>.jpg；steward.jpg 对应游戏里的主角 guanshi）
// 做法：1) 由图边向内洪水填充"和纸底同色"的像素；2) 洞（发丝间、锄柄与手臂之间）只在整块都和纸底几乎一样时才算背景，
//       白胡子这类被墨线围住、颜色略不同的地方保留；3) 脚底淡影（底部低饱和灰、与背景连通）去掉；
//       4) 边缘 alpha 做 1px 柔化，并把边缘颜色按纸底反推（去灰边）。
import sharp from 'sharp';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bbox, cutout } from './cutout-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const [srcDir, ...only] = process.argv.slice(2);
if (!srcDir) { console.error('用法：node scripts/cutout-people.mjs <源目录> [id ...]'); process.exit(1); }
const ID_OF = { steward: 'guanshi' };

const SAVE = { palette: true, quality: 92, compressionLevel: 9, effort: 8 };

const files = readdirSync(srcDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).filter((f) => !only.length || only.includes(basename(f, extname(f))));
const manifestPath = join(root, 'art', 'people', 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse((await import('node:fs')).readFileSync(manifestPath, 'utf8')) : { version: 1, people: {} };
for (const f of files) {
  const name = basename(f, extname(f)), id = ID_OF[name] ?? name;
  const { rgba, W, H } = await cutout(join(srcDir, f));
  const bb = bbox(rgba, W, H);
  // 全身：裁到人物外框，四周留 12px
  const pad = 12, fx = Math.max(0, bb.x0 - pad), fy = Math.max(0, bb.y0 - pad), fw = Math.min(W, bb.x1 + pad) - fx, fh = Math.min(H, bb.y1 + pad) - fy;
  const dir = join(root, 'art', 'people', id); mkdirSync(dir, { recursive: true });
  const full = sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: fx, top: fy, width: fw, height: fh });
  await full.clone().png(SAVE).toFile(join(dir, 'full.png'));
  // 胸像：以头肩为准。头顶 = 自上而下第一行"连续不透明段 ≥ 画面宽 5%"（竹篙、锤柄、发髻尖都比这细，不算）；
  // 水平以头部重心为中心；高 = 头顶到脚底的 31%，宽 = 高 × 0.84；竹篙、木槌伸出来的部分被裁掉。
  const runAt = (y) => { let best = 0, cur = 0, bs = 0, st = 0; for (let x = 0; x < W; x++) { if (rgba[(y * W + x) * 4 + 3] > 80) { if (!cur) st = x; cur++; if (cur > best) { best = cur; bs = st; } } else cur = 0; } return [best, bs]; };
  let headTop = bb.y0; for (let y = bb.y0; y < bb.y1; y++) if (runAt(y)[0] >= W * 0.05) { headTop = y; break; }
  const figH = bb.y1 - headTop, top = Math.max(0, Math.min(bb.y0, headTop - 14)), bh = Math.round(figH * 0.31) + (headTop - top);
  let sx = 0, sw = 0; for (let y = headTop; y < headTop + figH * 0.09; y++) { const [len, st] = runAt(y); if (len >= W * 0.05) { sx += (st + len / 2) * len; sw += len; } }
  const cx = sw ? Math.round(sx / sw) : (bb.x0 + bb.x1) >> 1, half = Math.round(bh * 0.42), bl = Math.max(0, cx - half), bwid = Math.min(W - bl, half * 2);
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: bl, top, width: bwid, height: Math.min(bh, H - top) }).png(SAVE).toFile(join(dir, 'bust.png'));
  const entry = manifest.people[id] ?? {};
  manifest.people[id] = { ...entry, full: `${id}/full.png`, bust: `${id}/bust.png`, faces: entry.faces ?? 'right', foot: entry.foot ?? [0.5, 0.985] };
  console.log(`${id}: 全身 ${fw}×${fh}，胸像 ${bwid}×${Math.min(bh, H - top)}`);
}
mkdirSync(join(root, 'art', 'people'), { recursive: true });
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
