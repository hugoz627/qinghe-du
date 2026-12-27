// 地图小人动作图：把一排动作的"动作表"（sheetN）和单张"交错步"（pass）抠成透明底，切成一帧一张，
// 按头到脚的高度对齐，统一画布，写进 art/people/<id>/map-*.png，并更新 manifest.json 的 map 与 mapScale。
// 用法：node scripts/cutout-poses.mjs <poses 目录> [id ...]
// 约定：全部朝右；sheet4 = 站、跨步、干活、坐；sheet5 = 站、跨步、交错、干活、坐；sheet6 = 站、跨步×3、干活、坐（三张跨步取第一张）。
//       没有交错帧的，用同名 -pass.jpg 里的那一张。
import sharp from 'sharp';
import { readdirSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutout, bbox } from './cutout-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const [srcDir, ...only] = process.argv.slice(2);
if (!srcDir) { console.error('用法：node scripts/cutout-poses.mjs <poses 目录> [id ...]'); process.exit(1); }
const ID_OF = { steward: 'guanshi' };
const ORDER = { 4: ['idle', 'walk', 'work', 'rest'], 5: ['idle', 'walk', 'pass', 'work', 'rest'], 6: ['idle', 'walk', 'walk2', 'walk3', 'work', 'rest'] };
const SAVE = { palette: true, quality: 92, compressionLevel: 9, effort: 8 };

/** 把一张透明底的横排图切成 n 列：取 n-1 个最宽的"整列透明"空隙作分界 */
function splitColumns(rgba, W, H, n) {
  const occ = new Uint32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rgba[(y * W + x) * 4 + 3] > 40) occ[x]++;
  const gaps = []; let x = 0;
  while (x < W && !occ[x]) x++;
  let start = x;
  for (; x < W; x++) { if (occ[x]) continue; let e = x; while (e < W && !occ[e]) e++; if (e < W) gaps.push({ at: x, w: e - x }); x = e; }
  gaps.sort((a, b) => b.w - a.w);
  const cuts = gaps.slice(0, n - 1).map((g) => g.at + (g.w >> 1)).sort((a, b) => a - b);
  if (cuts.length !== n - 1) throw new Error(`只找到 ${cuts.length + 1} 个人，应为 ${n}`);
  const bounds = [0, ...cuts, W];
  return bounds.slice(0, -1).map((b, i) => [b, bounds[i + 1]]);
}
/** 头顶：自上而下第一行"连续不透明段 ≥ 该格宽度的 22%"（竹篙、锤柄、发髻尖都比这细） */
function headTopOf(rgba, W, bb) {
  const cw = bb.x1 - bb.x0 + 1;
  for (let y = bb.y0; y <= bb.y1; y++) { let best = 0, cur = 0; for (let x = bb.x0; x <= bb.x1; x++) { if (rgba[(y * W + x) * 4 + 3] > 80) { cur++; if (cur > best) best = cur; } else cur = 0; } if (best >= cw * 0.2) return y; }
  return bb.y0;
}
function crop(rgba, W, bb) {
  const w = bb.x1 - bb.x0 + 1, h = bb.y1 - bb.y0 + 1, out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) rgba.copy(out, y * w * 4, ((bb.y0 + y) * W + bb.x0) * 4, ((bb.y0 + y) * W + bb.x0 + w) * 4);
  return { data: out, w, h };
}
/** 躯干重心 x（头顶到 55% 身高的行）：用来让各帧的身体在画布里对齐 */
function torsoX(f, ht) { let s = 0, n = 0; const y1 = ht + Math.round((f.h - ht) * 0.55); for (let y = ht; y < y1; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 80) { s += x; n++; } return n ? s / n : f.w / 2; }

const files = readdirSync(srcDir).filter((f) => /\.jpe?g$/i.test(f));
const ids = [...new Set(files.map((f) => f.replace(/-(sheet\d|pass)\.jpe?g$/i, '')))].filter((id) => !only.length || only.includes(id));
const manifestPath = join(root, 'art', 'people', 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { version: 1, people: {} };

for (const name of ids) {
  const id = ID_OF[name] ?? name;
  const sheetFile = files.find((f) => f.startsWith(name + '-sheet')), passFile = files.find((f) => f === name + '-pass.jpg');
  if (!sheetFile) { console.warn(`${name}：没有动作表，跳过`); continue; }
  const n = +/sheet(\d)/.exec(sheetFile)[1], order = ORDER[n];
  const { rgba, W, H } = await cutout(join(srcDir, sheetFile), { shadowFrom: 0.4 });
  const cells = splitColumns(rgba, W, H, n);
  const raw = {};
  cells.forEach(([c0, c1], i) => {
    // 只取这一列范围内的像素
    const sub = Buffer.alloc(W * H * 4);
    for (let y = 0; y < H; y++) rgba.copy(sub, (y * W + c0) * 4, (y * W + c0) * 4, (y * W + c1) * 4);
    const bb = bbox(sub, W, H, 40); raw[order[i]] = { ...crop(sub, W, bb), bb };
  });
  if (n === 4) {
    if (!passFile) throw new Error(`${name}：缺交错步 ${name}-pass.jpg`);
    const c = await cutout(join(srcDir, passFile), { shadowFrom: 0.86 });
    const bb = bbox(c.rgba, c.W, c.H, 40); raw.pass = { ...crop(c.rgba, c.W, bb), bb };
  }
  if (n === 6 && passFile) { const c = await cutout(join(srcDir, passFile), { shadowFrom: 0.86 }); const bb = bbox(c.rgba, c.W, c.H, 40); raw.pass = { ...crop(c.rgba, c.W, bb), bb }; }
  if (n === 6 && !raw.pass) throw new Error(`${name}：缺交错步`);
  // 头到脚高度：站立帧为基准；单独一张的交错步按它对齐缩放
  for (const k of Object.keys(raw)) raw[k].ht = headTopOf(raw[k].data, raw[k].w, { x0: 0, x1: raw[k].w - 1, y0: 0, y1: raw[k].h - 1 });
  const stand = raw.idle, standH = stand.h - stand.ht;
  if (raw.pass && n !== 5) {
    const f = raw.pass, k = standH / (f.h - f.ht);
    if (Math.abs(k - 1) > 0.02) { const nw = Math.round(f.w * k), nh = Math.round(f.h * k); f.data = await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(nw, nh, { kernel: 'lanczos3' }).raw().toBuffer(); f.w = nw; f.h = nh; f.ht = Math.round(f.ht * k); }
  }
  const poses = { idle: raw.idle, walk1: raw.walk, walk2: raw.pass, work: raw.work, rest: raw.rest };
  for (const [k, f] of Object.entries(poses)) if (!f) throw new Error(`${name}：缺 ${k}`);
  // 统一画布：脚在底（留 1.5%），躯干重心在中线；宽 = 各帧到重心的最大距离的两倍
  const tx = Object.fromEntries(Object.entries(poses).map(([k, f]) => [k, torsoX(f, f.ht)]));
  const half = Math.ceil(Math.max(...Object.entries(poses).map(([k, f]) => Math.max(tx[k], f.w - tx[k])))), CW = half * 2;
  const bodyH = Math.max(...Object.values(poses).map((f) => f.h));
  const padB = Math.round(bodyH * 0.015), CH = bodyH + padB;
  const dir = join(root, 'art', 'people', id); mkdirSync(dir, { recursive: true });
  const names = { idle: 'map-idle.png', walk1: 'map-walk-1.png', walk2: 'map-walk-2.png', work: 'map-work.png', rest: 'map-rest.png' };
  for (const [k, f] of Object.entries(poses)) {
    const left = Math.round(half - tx[k]), top = CH - padB - f.h;
    await sharp({ create: { width: CW, height: CH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: f.data, raw: { width: f.w, height: f.h, channels: 4 }, left, top }]).png(SAVE).toFile(join(dir, names[k]));
  }
  const entry = manifest.people[id] ?? {};
  entry.map = { idle: [`${id}/map-idle.png`], walk: [`${id}/map-walk-1.png`, `${id}/map-walk-2.png`], work: [`${id}/map-work.png`], rest: [`${id}/map-rest.png`] };
  entry.mapScale = +(CH / (standH + padB)).toFixed(3);
  entry.foot = entry.foot ?? [0.5, 0.985];
  manifest.people[id] = entry;
  console.log(`${id}: 画布 ${CW}×${CH}，站立头到脚 ${standH}，mapScale ${entry.mapScale}`);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
