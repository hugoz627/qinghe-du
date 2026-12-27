// node scripts/gallery.mjs <url> <out.png> [width height] ；环境变量 CLIP="x,y,w,h" 截局部，DSF=2 提高清晰度
import { chromium } from '@playwright/test';
const [url, out, w = '1200', h = '760'] = process.argv.slice(2);
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF ?? 1) });
pg.on('pageerror', (e) => { if (e.message !== 'gallery') console.log('pageerror', e.message); });
await pg.goto(url); await pg.waitForTimeout(900);
const clip = process.env.CLIP ? (([x, y, cw, ch]) => ({ x, y, width: cw, height: ch }))(process.env.CLIP.split(',').map(Number)) : undefined;
await pg.screenshot({ path: out, clip });
await b.close();
