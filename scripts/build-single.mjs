// 生成单文件离线版：dist/qinghe-du-offline.html，双击即可打开（不需要服务器）。
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(join(root, 'dist'), { recursive: true });
const res = await build({
  entryPoints: [join(root, 'src/web/main.ts')],
  bundle: true, format: 'iife', platform: 'browser', target: 'es2019', minify: true, write: false, charset: 'utf8', legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html.replace(/<script type="module" src="[^"]*"><\/script>/, () => `<script>${js}</script>`);
const out = join(root, 'dist', 'qinghe-du-offline.html');
writeFileSync(out, html);
console.log(`单文件离线版：${out}（${(statSync(out).size / 1024).toFixed(0)} KB）`);
