// node scripts/gallery.mjs <url> <out.png> [width height]
import { chromium } from '@playwright/test';
const [url, out, w = '1200', h = '760'] = process.argv.slice(2);
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: +w, height: +h } });
pg.on('pageerror', (e) => { if (e.message !== 'gallery') console.log('pageerror', e.message); });
await pg.goto(url); await pg.waitForTimeout(900);
await pg.screenshot({ path: out });
await b.close();
