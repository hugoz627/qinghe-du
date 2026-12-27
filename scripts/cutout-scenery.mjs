// 场景插画入库：把手绘的建筑表、树木表、背景、地面纹理处理成游戏用的文件，写进 art/scenery/ 并更新 manifest.json。只读源目录。
// 用法：node scripts/cutout-scenery.mjs <源目录> [文件名前缀 ...]
// 文件名约定：
//   b-<建筑id>.jpg            一排三档（破旧、普通、兴旺 = 1、3、5 级），从左到右
//   p-trees.jpg / p-trees-autumn.jpg / p-trees-winter.jpg   樟树、柳、松、梅、竹丛、草垛、水井（base=春夏，autumn，winter）
//   bg-title.jpg、bg-<地点>.jpg   竖屏背景
//   t-ground.jpg              四格地面纹理：左上草地、右上土路、左下水面、右下石板
import sharp from 'sharp';
import { readdirSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutoutScenery, splitColumns, bboxOf } from './cutout-scenery-lib.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const [srcDir, ...only] = process.argv.slice(2);
if (!srcDir) { console.error('用法：node scripts/cutout-scenery.mjs <源目录> [前缀 ...]'); process.exit(1); }
const out = join(root, 'art', 'scenery'), out2 = out;
for (const d of ['building', 'prop', 'bg', 'ground']) mkdirSync(join(out, d), { recursive: true });
const mfPath = join(out, 'manifest.json');
const manifest = existsSync(mfPath) ? JSON.parse(readFileSync(mfPath, 'utf8')) : { version: 1 };
manifest.buildings ??= {}; manifest.props ??= {}; manifest.bg ??= {}; manifest.ground ??= {}; manifest.crops ??= {}; manifest.soil ??= {}; manifest.fest ??= {};
const PNG = { palette: true, quality: 90, compressionLevel: 9, effort: 8 };
/** 一座建筑最宽的那一档在设计单位里有多宽（代码画的 5 级建筑约 ±60） */
const WIDEST = 120;
/** 个别建筑的最宽一档要小一点（学堂三档带大樟树，别压住邻居；水渠、堤堰带大片水面） */
const WIDEST_OF = { school: 96, canal: 112, weir: 112 };
/** 门的位置 [门中心 x 比例, 门底 y 比例, 门高比例]（对各档裁出的外框而言，目测）。没写的用默认。 */
const DOORS = {
  house: [[0.27, 0.87, 0.38], [0.22, 0.88, 0.37], [0.30, 0.84, 0.22]],
  brewery: [[0.30, 0.86, 0.36], [0.26, 0.88, 0.36], [0.23, 0.86, 0.34]],
};
const want = (name) => !only.length || only.some((p) => name.startsWith(p));
const shortName = (f) => basename(f, extname(f));
const crop = (rgba, W, bb) => { const w = bb.x1 - bb.x0 + 1, h = bb.y1 - bb.y0 + 1, buf = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) rgba.copy(buf, y * w * 4, ((bb.y0 + y) * W + bb.x0) * 4, ((bb.y0 + y) * W + bb.x0 + w) * 4); return { buf, w, h }; };

for (const f of readdirSync(srcDir).filter((x) => /\.(jpe?g|png)$/i.test(x))) {
  const name = shortName(f);
  if (!want(name)) continue;
  const file = join(srcDir, f);
  if (name.startsWith('b-')) {
    const id = name.slice(2);
    const { rgba, W, H } = await cutoutScenery(file, 'bld');
    const cols = splitColumns(rgba, W, H, 3);
    const parts = cols.map(([c0, c1]) => { const bb = bboxOf(rgba, W, H, c0, c1); return { bb, ...crop(rgba, W, { x0: Math.max(c0, bb.x0), x1: Math.min(c1 - 1, bb.x1), y0: bb.y0, y1: bb.y1 }) }; });
    const k = (WIDEST_OF[id] ?? WIDEST) / Math.max(...parts.map((p) => p.w));
    const tiers = [];
    for (let i = 0; i < 3; i++) {
      const p = parts[i], file = `building/${id}-${i + 1}.png`;
      // 画布下方留一点边，让脚下的土地渲染得到
      await sharp(p.buf, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(Math.min(p.w, 420), null, { kernel: 'lanczos3' }).png(PNG).toFile(join(out, file));
      tiers.push({ file, w: +(p.w * k).toFixed(1), h: +(p.h * k).toFixed(1), foot: [0.5, 0.9], door: (DOORS[id] ?? [])[i] ?? [0.3, 0.88, 0.36], ...(DOORS[id] ? { couplets: true } : {}) });
    }
    manifest.buildings[id] = { tiers };
    console.log(`${id}: ${parts.map((p) => `${p.w}×${p.h}`).join('  ')}  设计宽 ${tiers.map((t) => t.w).join('/')}`);
  } else if (name.startsWith('p-trees')) {
    const set = name === 'p-trees' ? 'base' : name.slice('p-trees-'.length);
    if (!['base', 'autumn', 'winter'].includes(set)) { console.warn('未知的树木套：' + name); continue; }
    const KINDS = ['camphor', 'willow', 'pine', 'plum', 'bamboo', 'haystack', 'well'];
    const HEIGHT = { camphor: 66, willow: 72, pine: 62, plum: 60, bamboo: 70, haystack: 36, well: 40 };   // 设计高（树约 ±55 宽）
    const { rgba, W, H } = await cutoutScenery(file, 'prop');
    const cols = splitColumns(rgba, W, H, KINDS.length);
    manifest.props[set] ??= {};
    for (let i = 0; i < KINDS.length; i++) {
      const [c0, c1] = cols[i], bb = bboxOf(rgba, W, H, c0, c1), p = crop(rgba, W, { x0: Math.max(c0, bb.x0), x1: Math.min(c1 - 1, bb.x1), y0: bb.y0, y1: bb.y1 });
      const rel = `prop/${set}-${KINDS[i]}.png`, k = HEIGHT[KINDS[i]] / p.h;
      await sharp(p.buf, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(null, Math.min(p.h, 380), { kernel: 'lanczos3' }).png(PNG).toFile(join(out, rel));
      manifest.props[set][KINDS[i]] = { file: rel, w: +(p.w * k).toFixed(1), h: HEIGHT[KINDS[i]], foot: [0.5, 0.86] };
    }
    console.log(`树木 ${set}：${KINDS.length} 件`);
  } else if (name.startsWith('crop-')) {
    // 一张四个阶段（出苗、幼苗、长成、成熟）。各阶段用同一个缩放，保持相对大小；整体放进一格田（设计 56）里看得清
    const ID = { qingcai: 'cai', radish: 'luo' }, key = name.slice(5), id = ID[key] ?? key;
    const { rgba, W, H } = await cutoutScenery(file, 'prop', { lo: 30, hi: 58, minArea: 120 });
    const cols = splitColumns(rgba, W, H, 4);
    const parts = cols.map(([c0, c1]) => { const bb = bboxOf(rgba, W, H, c0, c1); return crop(rgba, W, { x0: Math.max(c0, bb.x0), x1: Math.min(c1 - 1, bb.x1), y0: bb.y0, y1: bb.y1 }); });
    const k = Math.min(44 / Math.max(...parts.map((p) => p.h)), 52 / Math.max(...parts.map((p) => p.w)));
    manifest.crops[id] = [];
    for (let i = 0; i < 4; i++) {
      const p = parts[i], rel = `crop/${id}-${i}.png`;
      mkdirSync(join(out, 'crop'), { recursive: true });
      await sharp(p.buf, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(null, Math.min(p.h, 240), { kernel: 'lanczos3' }).png(PNG).toFile(join(out, rel));
      manifest.crops[id].push({ file: rel, w: +(p.w * k).toFixed(1), h: +(p.h * k).toFixed(1), foot: [0.5, 0.96] });
    }
    console.log(`作物 ${id}：${parts.map((p) => `${p.w}×${p.h}`).join(' ')}  缩放 ${k.toFixed(3)}`);
  } else if (name === 'farm-soil') {
    // 干、湿、肥、荒：每块取中间 88%（避开毛边），缩成 128 的正方形，一张盖住一格田
    const KS = ['dry', 'wet', 'fert', 'wild'];
    const { rgba, W, H } = await cutoutScenery(file, 'prop', { lo: 16, hi: 40, minArea: 400 });
    const cols = splitColumns(rgba, W, H, 4);
    mkdirSync(join(out, 'soil'), { recursive: true });
    for (let i = 0; i < 4; i++) {
      const [c0, c1] = cols[i], bb = bboxOf(rgba, W, H, c0, c1), w = bb.x1 - bb.x0 + 1, h = bb.y1 - bb.y0 + 1, ix = Math.round(w * 0.07), iy = Math.round(h * 0.07);
      const rel = `soil/${KS[i]}.jpg`;
      await sharp(file).extract({ left: Math.max(c0, bb.x0) + ix, top: bb.y0 + iy, width: w - 2 * ix, height: h - 2 * iy }).resize(128, 128, { fit: 'fill' }).jpeg({ quality: 84, mozjpeg: true }).toFile(join(out, rel));
      manifest.soil[KS[i]] = rel;
    }
    console.log('田块：干、湿、肥、荒');
  } else if (name === 'fest-props') {
    // 大灯笼、灯笼串、春联一对、鞭炮、窗花、艾草菖蒲束、燕子风筝、月饼（设计高、锚点按用途定）
    const ITEMS = [['lantern', 26, [0.5, 0.02]], ['string', 44, [0.5, 0.02]], ['couplet', 40, [0.5, 0.02]], ['cracker', 30, [0.5, 0.02]], ['window', 18, [0.5, 0.5]], ['mugwort', 26, [0.5, 0.98]], ['kite', 34, [0.5, 0.5]], ['mooncake', 16, [0.5, 0.8]]];
    const { rgba, W, H } = await cutoutScenery(file, 'prop', { lo: 14, hi: 40, minArea: 200 });
    const cols = splitColumns(rgba, W, H, ITEMS.length);
    mkdirSync(join(out, 'fest'), { recursive: true }); manifest.fest = {};
    for (let i = 0; i < ITEMS.length; i++) {
      const [nm, dh, foot] = ITEMS[i], [c0, c1] = cols[i], bb = bboxOf(rgba, W, H, c0, c1), p = crop(rgba, W, { x0: Math.max(c0, bb.x0), x1: Math.min(c1 - 1, bb.x1), y0: bb.y0, y1: bb.y1 }), rel = `fest/${nm}.png`, k = dh / p.h;
      await sharp(p.buf, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(null, Math.min(p.h, 280), { kernel: 'lanczos3' }).png(PNG).toFile(join(out, rel));
      manifest.fest[nm] = { file: rel, w: +(p.w * k).toFixed(1), h: dh, foot };
    }
    console.log('节日小件：' + ITEMS.map((x) => x[0]).join(' '));
  } else if (name.startsWith('bg-')) {
    const key = name.slice(3), rel = `bg/${key}.jpg`;
    const meta = await sharp(file).metadata();
    await sharp(file).resize(720, 1280, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(join(out, rel));
    manifest.bg[key] = rel;
    console.log(`背景 ${key}：${meta.width}×${meta.height}`);
  } else if (name === 't-ground') {
    const meta = await sharp(file).metadata(), hw = meta.width >> 1, hh = meta.height >> 1;
    const Q = { grass: [0, 0], road: [hw, 0], water: [0, hh], stone: [hw, hh] };
    for (const [k, [x, y]] of Object.entries(Q)) {
      const rel = `ground/${k}.jpg`, S = 256;
      // 取四格中间的 84%，缩成 256×256，做成无缝平铺（与错开半格的自己交叉淡入），再压低对比
      const { data } = await sharp(file).extract({ left: x + Math.round(hw * 0.08), top: y + Math.round(hh * 0.08), width: Math.round(hw * 0.84), height: Math.round(hh * 0.84) }).resize(S, S, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const buf = Buffer.alloc(S * S * 3), mean = [0, 0, 0];
      for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) mean[c] += data[i * 3 + c] / (S * S);
      const bump = (t) => 0.5 - 0.5 * Math.cos(2 * Math.PI * t);          // 0 在边、1 在正中
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
        const w = bump(xx / S) * bump(yy / S), sx = (xx + S / 2) % S, sy = (yy + S / 2) % S;
        for (let c = 0; c < 3; c++) {
          const v = data[(yy * S + xx) * 3 + c] * w + data[(sy * S + sx) * 3 + c] * (1 - w);
          buf[(yy * S + xx) * 3 + c] = Math.max(0, Math.min(255, mean[c] + (v - mean[c]) * 0.6));   // 对比压到 60%
        }
      }
      await sharp(buf, { raw: { width: S, height: S, channels: 3 } }).jpeg({ quality: 84, mozjpeg: true }).toFile(join(out2, rel));
      manifest.ground[k] = rel;
    }
    console.log('地面纹理：草地、土路、水面、石板');
  }
}
writeFileSync(mfPath, JSON.stringify(manifest, null, 2) + '\n');
