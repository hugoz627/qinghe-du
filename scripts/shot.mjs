// 本地看画面用：node scripts/shot.mjs <url> <out.png> [steps...]
import { chromium } from '@playwright/test';
const [url, out, ...steps] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text()); });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(url);
await page.waitForTimeout(500);
const click = async (label) => {
  let b;
  for (let i = 0; i < 25 && !b; i++) {
    b = await page.evaluate((l) => window.__qinghe.buttons().find((x) => x.label === l || x.id === l), label);
    if (!b) { await page.mouse.move(195, 420); await page.mouse.wheel(0, 260); await page.waitForTimeout(80); }
  }
  if (!b) throw new Error('no button ' + label + ' in ' + JSON.stringify(await page.evaluate(() => window.__qinghe.buttons().map((x) => x.label))));
  await page.mouse.click(b.cx, b.cy);
  await page.waitForTimeout(150);
};
for (const s of steps) {
  if (s.startsWith('shot:')) await page.screenshot({ path: s.slice(5) });
  else if (s.startsWith('adv:')) await page.evaluate((n) => window.__qinghe.advance(n), +s.slice(4));
  else if (s.startsWith('viewport:')) { const [w, h] = s.slice(9).split('x').map(Number); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); }
  else if (s.startsWith('wait:')) await page.waitForTimeout(+s.slice(5));
  else await click(s);
}
await page.screenshot({ path: out });
await browser.close();
