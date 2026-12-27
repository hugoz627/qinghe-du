// 人物插画打包：读 art/people/manifest.json，校验、缩到各用途需要的最大尺寸、压成调色板 PNG（保留透明），
// 结果缓存在 node_modules/.cache/qinghe-art。网页 / 单文件 / 微信三个构建共用。
// 没有清单、或清单里没有可用的图：返回空结果，构建照常进行（运行时退回代码画法）。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { build } from 'esbuild';

/** 各用途的最大边长（逻辑上最大显示约 260 高 × 3 倍屏，再留余量） */
export const MAX_SIZE = { full: [900, 1200], bust: [480, 480], map: [220, 260] };

async function loadNormalizer(root) {
  const r = await build({ entryPoints: [join(root, 'src/ui/gfx/artManifest.ts')], bundle: true, format: 'esm', write: false, platform: 'neutral', target: 'es2019' });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}
const fmt = (n) => (n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB');

export async function prepareArt(root, { quiet = false } = {}) {
  const dir = join(root, 'art', 'people'), mf = join(dir, 'manifest.json');
  const empty = { manifest: null, files: new Map(), rawBytes: 0, bytes: 0, warnings: [], dir };
  if (!existsSync(mf)) return empty;
  let raw;
  try { raw = JSON.parse(readFileSync(mf, 'utf8')); } catch (e) { return { ...empty, warnings: ['art/people/manifest.json 不是合法 JSON：' + e.message] }; }
  const N = await loadNormalizer(root);
  const norm = N.normalizeManifest(raw);
  const roles = new Map(); // path → full|bust|map
  for (const a of Object.values(norm)) {
    for (const [role, e] of [['full', a.full], ['bust', a.bust]]) if (e) for (const p of Object.values(e)) roles.set(p, role);
    for (const fr of Object.values(a.map)) for (const p of fr ?? []) roles.set(p, 'map');
  }
  const warnings = [], files = new Map();
  let sharp = null;
  try { sharp = (await import('sharp')).default; } catch { warnings.push('没有安装 sharp，插画按原样打包（未压缩）'); }
  const cacheDir = join(root, 'node_modules', '.cache', 'qinghe-art'); mkdirSync(cacheDir, { recursive: true });
  let rawBytes = 0, bytes = 0;
  for (const [path, role] of roles) {
    const abs = join(dir, path);
    if (!existsSync(abs) || !statSync(abs).isFile()) { warnings.push(`清单引用了不存在的图：${path}（运行时这张图退回代码画法）`); continue; }
    if (extname(abs).toLowerCase() !== '.png') { warnings.push(`只支持 PNG：${path}`); continue; }
    const src = readFileSync(abs); rawBytes += src.length;
    let out = src;
    if (sharp) {
      const [mw, mh] = MAX_SIZE[role];
      const key = createHash('sha1').update(src).update(`${role}:${mw}x${mh}:v1`).digest('hex');
      const cf = join(cacheDir, key + '.png');
      if (existsSync(cf)) out = readFileSync(cf);
      else {
        out = await sharp(src).resize(mw, mh, { fit: 'inside', withoutEnlargement: true }).png({ palette: true, quality: 82, compressionLevel: 9, effort: 8 }).toBuffer();
        if (out.length >= src.length) out = src;
        writeFileSync(cf, out);
      }
    }
    bytes += out.length;
    files.set(path, { data: out, bytes: out.length, raw: src.length, role });
  }
  if (!quiet) {
    console.log(`人物插画：${files.size} 张，原图 ${fmt(rawBytes)} → 打包 ${fmt(bytes)}`);
    for (const w of warnings) console.warn('  ！' + w);
  }
  return { manifest: files.size ? raw : null, files, rawBytes, bytes, warnings, dir };
}
