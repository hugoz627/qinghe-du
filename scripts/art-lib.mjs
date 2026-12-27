// 插画打包（人物 art/people、场景 art/scenery 共用）：读 manifest.json，校验、缩到各用途需要的最大尺寸、
// 带透明的压成调色板 PNG、背景与纹理压成 JPEG，结果缓存在 node_modules/.cache/qinghe-art。网页 / 单文件 / 微信三个构建共用。
// 没有清单、或清单里没有可用的图：返回空结果，构建照常进行（运行时退回代码画法）。
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { build } from 'esbuild';

/** 各用途的最大边长（逻辑上最大显示约 260 高 × 3 倍屏，再留余量） */
export const MAX_SIZE = { full: [900, 1200], bust: [480, 480], map: [220, 260], bld: [420, 420], prop: [320, 380], bg: [720, 1280], tex: [256, 256], crop: [256, 256], soil: [160, 160], fest: [256, 300] };
const KINDS = {
  people: { entry: 'src/ui/gfx/artManifest.ts', norm: 'normalizeManifest', roles: 'manifestRoles' },
  scenery: { entry: 'src/ui/gfx/sceneryManifest.ts', norm: 'normalizeScenery', roles: 'sceneryRoles' },
};
const normCache = new Map();
async function loadNormalizer(root, kind) {
  if (normCache.has(kind)) return normCache.get(kind);
  const r = await build({ entryPoints: [join(root, KINDS[kind].entry)], bundle: true, format: 'esm', write: false, platform: 'neutral', target: 'es2019' });
  const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
  normCache.set(kind, m); return m;
}
const fmt = (n) => (n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB');
export const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

export async function prepareArt(root, { kind = 'people', quiet = false } = {}) {
  const dir = join(root, 'art', kind), mf = join(dir, 'manifest.json');
  const empty = { kind, manifest: null, files: new Map(), rawBytes: 0, bytes: 0, warnings: [], dir };
  if (!existsSync(mf)) return empty;
  let raw;
  try { raw = JSON.parse(readFileSync(mf, 'utf8')); } catch (e) { return { ...empty, warnings: [`art/${kind}/manifest.json 不是合法 JSON：` + e.message] }; }
  const N = await loadNormalizer(root, kind);
  const roles = N[KINDS[kind].roles](N[KINDS[kind].norm](raw));   // path → role
  const warnings = [], files = new Map();
  let sharp = null;
  try { sharp = (await import('sharp')).default; } catch { warnings.push('没有安装 sharp，插画按原样打包（未压缩）'); }
  const cacheDir = join(root, 'node_modules', '.cache', 'qinghe-art'); mkdirSync(cacheDir, { recursive: true });
  let rawBytes = 0, bytes = 0;
  for (const [path, role] of roles) {
    const abs = join(dir, path), ext = extname(abs).toLowerCase();
    if (!existsSync(abs) || !statSync(abs).isFile()) { warnings.push(`清单引用了不存在的图：${path}（运行时这张图退回代码画法）`); continue; }
    if (!MIME[ext]) { warnings.push(`只支持 PNG / JPG：${path}`); continue; }
    const src = readFileSync(abs); rawBytes += src.length;
    let out = src;
    if (sharp) {
      const [mw, mh] = MAX_SIZE[role];
      const key = createHash('sha1').update(src).update(`${role}:${mw}x${mh}:${ext}:v2`).digest('hex');
      const cf = join(cacheDir, key + ext);
      if (existsSync(cf)) out = readFileSync(cf);
      else {
        const img = sharp(src).resize(mw, mh, { fit: 'inside', withoutEnlargement: true });
        out = ext === '.png' ? await img.png({ palette: true, quality: 82, compressionLevel: 9, effort: 8 }).toBuffer() : await img.jpeg({ quality: role === 'bg' ? 76 : 82, mozjpeg: true }).toBuffer();
        if (out.length >= src.length) out = src;
        writeFileSync(cf, out);
      }
    }
    bytes += out.length;
    files.set(path, { data: out, bytes: out.length, raw: src.length, role, mime: MIME[ext] });
  }
  if (!quiet) {
    console.log(`${kind === 'people' ? '人物' : '场景'}插画：${files.size} 张，原图 ${fmt(rawBytes)} → 打包 ${fmt(bytes)}`);
    for (const w of warnings) console.warn('  ！' + w);
  }
  return { kind, manifest: files.size ? raw : null, files, rawBytes, bytes, warnings, dir };
}
export async function prepareAll(root, opts = {}) {
  return { people: await prepareArt(root, { ...opts, kind: 'people' }), scenery: await prepareArt(root, { ...opts, kind: 'scenery' }) };
}
