// 生成可直接导入微信开发者工具的小游戏工程：dist/wechat/
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { prepareAll } from './art-lib.mjs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist', 'wechat');
rmSync(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
mkdirSync(out, { recursive: true });

// 插画（人物 + 场景）：官方限制主包 ≤ 4 MB、整包 ≤ 30 MB、单个普通分包不限大小（developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html、.../subPackage/useSubPackage.html）。
// 预算：代码 + 插画 ≤ 3.2 MB（给主包留 20% 余量）就放主包；否则全部插画放进名为 art 的分包 art/，运行时先 wx.loadSubpackage 再加载图。
const arts = await prepareAll(root);
const artBytes = arts.people.bytes + arts.scenery.bytes;
const MAIN_BUDGET = 3.2 * 1024 * 1024, TOTAL_LIMIT = 30 * 1024 * 1024;
const codeEstimate = 700 * 1024;
const useSub = artBytes > 0 && artBytes + codeEstimate > MAIN_BUDGET;
if (artBytes > TOTAL_LIMIT * 0.8) { console.error(`插画 ${(artBytes / 1048576).toFixed(1)} MB 接近整包 30 MB 上限，请先压缩或减图`); process.exit(1); }
for (const a of [arts.people, arts.scenery]) for (const [path, f] of a.files) { const dst = join(out, 'art', a.kind, path); mkdirSync(join(dst, '..'), { recursive: true }); writeFileSync(dst, f.data); }
const pk = (a) => (a.manifest ? { manifest: a.manifest, root: `art/${a.kind}/` } : null);
const artDef = { people: pk(arts.people), scenery: pk(arts.scenery), pkg: useSub ? 'art' : null };

await build({
  entryPoints: [join(root, 'src/wechat/game.ts')],
  outfile: join(out, 'game.js'),
  bundle: true, format: 'iife', platform: 'neutral', target: 'es2017',
  minify: true, legalComments: 'none', charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"', __QH_ART__: JSON.stringify(artDef) },
});
writeFileSync(join(out, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', showStatusBar: false, networkTimeout: { request: 10000 }, ...(useSub ? { subpackages: [{ name: 'art', root: 'art/' }] } : {}) }, null, 2) + '\n');
// appid 一律用游客占位 touristappid；真实 appid 只在本机的 project.private.config.json 里填（已被 .gitignore 排除）
writeFileSync(join(out, 'project.config.json'), JSON.stringify({
  description: '青禾渡 · 微信小游戏工程',
  miniprogramRoot: '',
  compileType: 'game',
  appid: 'touristappid',
  projectname: 'qinghe-du',
  setting: { urlCheck: false, es6: false, enhance: false, postcss: false, minified: false, compileHotReLoad: false },
  libVersion: '3.0.0',
  condition: {},
}, null, 2) + '\n');

// 主包体积检查（主包 = 除分包目录外的全部文件）
const sizeOf = (d, skip) => { let n = 0; for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (skip && p === join(out, skip)) continue; n += sizeOf(p, skip); } else n += statSync(p).size; } return n; };
const main = sizeOf(out, useSub ? 'art' : null), all = sizeOf(out, null), LIMIT = 4 * 1024 * 1024;
console.log(`wechat 主包体积：${(main / 1024).toFixed(1)} KB（上限 ${LIMIT / 1024} KB）；全包 ${(all / 1024).toFixed(1)} KB（上限 ${TOTAL_LIMIT / 1024} KB）${useSub ? '；插画放在分包 art/' : artBytes ? '；插画在主包' : ''}`);
if (main > LIMIT * 0.9) { console.error('主包超过上限的 90%，请检查（插画可进分包）'); process.exit(1); }
