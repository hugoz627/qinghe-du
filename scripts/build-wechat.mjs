// 生成可直接导入微信开发者工具的小游戏工程：dist/wechat/
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist', 'wechat');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(root, 'src/wechat/game.ts')],
  outfile: join(out, 'game.js'),
  bundle: true, format: 'iife', platform: 'neutral', target: 'es2017',
  minify: true, legalComments: 'none', charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"' },
});
writeFileSync(join(out, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', showStatusBar: false, networkTimeout: { request: 10000 } }, null, 2) + '\n');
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

// 主包体积检查（官方：主包 ≤ 4 MB，总包 ≤ 30 MB —— developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html）
let total = 0;
for (const f of readdirSync(out)) total += statSync(join(out, f)).size;
const LIMIT = 4 * 1024 * 1024;
console.log(`wechat 主包体积：${(total / 1024).toFixed(1)} KB（上限 ${LIMIT / 1024} KB）`);
if (total > LIMIT * 0.5) { console.error('主包超过上限的一半，请检查'); process.exit(1); }
