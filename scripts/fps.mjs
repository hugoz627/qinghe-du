// 手机尺寸下各页的真实帧率（requestAnimationFrame 计数）。用法：node scripts/fps.mjs [url]
// 无头浏览器是软件光栅，数值偏保守；用来比较改动前后，不代表真机。
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://127.0.0.1:4180/';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const pg = await ctx.newPage();
await pg.goto(base + '?seed=1'); await pg.waitForTimeout(500);
const btn = (k) => pg.evaluate((k) => window.__qinghe.buttons().find((x) => x.id === k || x.label === k) ?? null, k);
const click = async (k) => { for (let i = 0; i < 40; i++) { const x = await btn(k); if (x) { await pg.mouse.click(x.cx, x.cy); await pg.waitForTimeout(60); return; } await pg.waitForTimeout(50); } };
// 统计真正重绘的帧（静景页会限到约 30 帧，被跳过的帧不算）
const fps = (label) => pg.evaluate((label) => new Promise((res) => { const a = window.__qinghe.app; const orig = a.frame.bind(a); let drawn = 0; a.frame = (t) => { const before = a.lastFrame; orig(t); if (a.lastFrame !== before) drawn++; }; const t0 = performance.now(); const f = () => { if (performance.now() - t0 < 3000) requestAnimationFrame(f); else { a.frame = orig; res(label + ' ' + (drawn / 3).toFixed(1) + ' fps'); } }; requestAnimationFrame(f); }), label);
console.log(await fps('标题页'));
await click('title:new-formal');
for (let i = 0; i < 6 && (await btn('story:next')); i++) await click('story:next');
if (await btn('choice:go')) await click('choice:go');
await pg.evaluate(() => {
  const app = window.__qinghe.app, st = app.session.state;
  st.chapter = 4; st.chapterStage = 'play'; st.events.pending.length = 0; app.story = null;
  const ids = ['house', 'granary', 'dock', 'market', 'mill', 'temple', 'brewery', 'loom', 'teahouse', 'apothecary', 'school', 'shed', 'canal', 'weir', 'house'];
  ids.forEach((id, i) => { st.buildings[i] = { id, level: (i % 5) + 1, recipe: 0, progress: 0 }; });
  st.plots.forEach((p, i) => { p.cleared = true; p.crop = ['su', 'cai', 'gua'][i % 3]; p.growth = (i % 4) * 2; p.wet = i % 2 === 0; });
});
for (const tab of ['farm', 'town', 'people', 'market']) { await pg.evaluate((t) => { window.__qinghe.app.tab = t; }, tab); await pg.waitForTimeout(400); console.log(await fps(tab)); }
await pg.evaluate(() => { window.__qinghe.app.decorForce = 'spring'; window.__qinghe.app.tab = 'town'; }); await pg.waitForTimeout(400); console.log(await fps('town 春节'));
await b.close();
