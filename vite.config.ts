import { defineConfig, type Plugin } from 'vite';
import { prepareArt } from './scripts/art-lib.mjs';

/** 网页构建：人物插画换成压缩（缩到各用途所需尺寸 + 调色板 PNG）之后的版本再输出 */
function optimizedArt(): Plugin {
  return {
    name: 'qinghe-optimized-art',
    apply: 'build',
    async generateBundle(_o, bundle) {
      const art = await prepareArt(process.cwd(), { quiet: false });
      if (!art.files.size) return;
      for (const asset of Object.values(bundle)) {
        if (asset.type !== 'asset') continue;
        const orig = (asset as unknown as { originalFileNames?: string[] }).originalFileNames?.[0]?.replace(/\\/g, '/') ?? '';
        const m = /art\/people\/(.+\.png)$/.exec(orig);
        const f = m ? art.files.get(m[1]) : undefined;
        if (f) asset.source = f.data;
      }
    },
  };
}
export default defineConfig({
  base: './',
  plugins: [optimizedArt()],
  build: { target: 'es2019', outDir: 'dist/web', sourcemap: false, chunkSizeWarningLimit: 800 },
  server: { host: '127.0.0.1', port: 5173 },
});
