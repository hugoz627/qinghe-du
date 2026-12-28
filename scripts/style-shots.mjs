// 画风样张：在真实游戏里布景并截图。用法：node scripts/style-shots.mjs <outdir> [url] [only]
// 先 `npm run dev`（或 vite preview）。只开 1 个浏览器。
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [outDir = '.shots/style', base = 'http://127.0.0.1:5173/', only = ''] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const want = (n) => !only || only.split(',').includes(n);

async function open(viewport, dsf) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, hasTouch: viewport.width < 900, isMobile: viewport.width < 900 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text()); });
  await page.goto(base); await page.waitForTimeout(600);
  return { ctx, page };
}
const click = async (page, key) => {
  for (let i = 0; i < 40; i++) {
    const b = await page.evaluate((k) => window.__qinghe.buttons().find((x) => x.id === k || x.label === k) ?? null, key);
    if (b) { await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(80); return; }
    await page.waitForTimeout(50);
  }
  throw new Error('no button ' + key);
};
/** 开一局正式局，跳过开场，铺好 6 种建筑、居民、作物 */
async function setup(page, o) {
  await click(page, 'title:new-formal');
  await page.waitForTimeout(300);
  await page.evaluate((o) => {
    const q = window.__qinghe, app = q.app, st = app.session.state;
    app.story = null; st.chapterStage = 'play'; st.chapter = 4; st.events.pending.length = 0;
    st.day = o.day; st.dayClock = 0; st.weather = o.weather ?? 'sunny';
    st.coin = 1860; st.items.wood = 120; st.items.stone = 64; st.pop = 31; st.morale = 78;
    const B = (id, level) => ({ id, level, recipe: 0, progress: 0 });
    st.buildings.fill(null);
    const put = (i, id, L) => { st.buildings[i] = B(id, L); };
    // 5×6 地块：第 0 行
    put(0, 'house', 5); put(2, 'dock', 5); put(4, 'market', 3);
    put(6, 'granary', 3); put(8, 'mill', 5); put(5, 'house', 1); put(9, 'temple', 1);
    put(11, 'house', 3); put(13, 'temple', 3); put(12, 'granary', 1); put(10, 'market', 1); put(16, 'mill', 1); put(17, 'granary', 5);
    put(15, 'dock', 1); put(19, 'house', 2); put(21, 'market', 5);
    for (const r of Object.keys(st.residents)) { st.residents[r].present = true; st.residents[r].post = null; }
    st.residents.tianbo.post = 'farm'; st.residents.hantie.post = 'dock'; st.residents.qin.post = 'market'; st.residents.liu.post = 'mill';
    // 农田：3 种作物 × 4 阶段
    const days = { su: 7, cai: 4, gua: 8 };
    const rows = ['su', 'cai', 'gua'];
    st.plots.forEach((p) => { p.cleared = false; p.crop = null; p.growth = 0; p.fert = 40; p.wet = false; });
    const fr = [0.12, 0.42, 0.8, 1];
    st.plots.forEach((p, i) => {
      const col = i % 6, row = Math.floor(i / 6);
      p.cleared = row < 4 || col < 3; p.fert = 30 + ((i * 17) % 60); p.wet = (i % 3) !== 1;
      if (row < 3 && col < 4) { const id = rows[row]; p.crop = id; p.growth = Math.round(days[id] * fr[col] * 100) / 100; p.wet = col !== 2; }
      else if (row === 3 && col < 2) { p.crop = 'su'; p.growth = 3; }
    });
    if (o.sel != null) app.sel.tile = o.sel;
    app.tab = o.tab; app.buildMode = !!o.build; if (o.spring != null) app.springForce = o.spring; if (o.decor !== undefined) app.decorForce = o.decor;
    app.touch();
  }, o);
  await page.waitForTimeout(o.wait ?? 700);
}
const shot = async (page, name) => { await page.screenshot({ path: `${outDir}/${name}.png` }); console.log('shot', name); };

if (want('title')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await page.waitForTimeout(900); await shot(page, 'title-390'); await ctx.close();
  const w = await open({ width: 1280, height: 800 }, 1);
  await w.page.waitForTimeout(900); await shot(w.page, 'title-1280'); await w.ctx.close();
}
if (want('town') || want('farm')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 30, tab: 'farm' });
  if (want('farm')) await shot(page, 'farm-390');
  if (want('town')) {
    await page.evaluate(() => { const a = window.__qinghe.app; a.tab = 'town'; a.sel.tile = -1; });
    await page.waitForTimeout(700); await shot(page, 'town-390');
    await page.evaluate(() => { const a = window.__qinghe.app; a.sel.tile = 2; }); await page.waitForTimeout(500); await shot(page, 'town-390-sel');
    await page.evaluate(() => { const a = window.__qinghe.app; a.sel.tile = -1; a.buildMode = true; }); await page.waitForTimeout(500); await shot(page, 'town-390-build');
  }
  await ctx.close();
}
if (want('town')) {
  const { ctx, page } = await open({ width: 1280, height: 800 }, 1);
  await setup(page, { day: 30, tab: 'town' });
  await shot(page, 'town-1280');
  await page.evaluate(() => { const a = window.__qinghe.app; a.sel.tile = 2; }); await page.waitForTimeout(500); await shot(page, 'town-1280-sel');
  await ctx.close();
}
if (want('ui')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 30, tab: 'people' });
  for (const t of ['people', 'market', 'quest', 'more']) { await page.evaluate((t) => { window.__qinghe.app.tab = t; }, t); await page.waitForTimeout(500); await shot(page, 'ui-' + t + '-390'); }
  await page.evaluate(() => { window.__qinghe.app.tab = 'people'; }); await page.waitForTimeout(300); await click(page, 'res:tianbo'); await page.waitForTimeout(500); await shot(page, 'ui-popup-390');
  await ctx.close();
  const w = await open({ width: 1280, height: 800 }, 1);
  await setup(w.page, { day: 30, tab: 'farm' }); await shot(w.page, 'farm-1280');
  for (const t of ['people', 'market', 'quest', 'more']) { await w.page.evaluate((t) => { window.__qinghe.app.tab = t; }, t); await w.page.waitForTimeout(500); await shot(w.page, 'ui-' + t + '-1280'); }
  await w.ctx.close();
}
if (want('fix')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 30, tab: 'town' });
  await page.evaluate(() => { const a = window.__qinghe.app; a.decorForce = 'spring'; a.tab = 'town'; }); await page.waitForTimeout(700); await shot(page, 'fix-spring-banner');
  for (const [name, sz, safe] of [['375', [375, 667], false], ['safe', [390, 844], true]]) {
    await page.setViewportSize({ width: sz[0], height: sz[1] });
    await page.evaluate((safe) => { const a = window.__qinghe.app; const o = a.plat.screen.bind(a.plat); a.plat.screen = () => ({ ...o(), safeTop: safe ? 47 : 0, safeBottom: safe ? 34 : 0 }); a.resize(); }, safe);
    for (const tab of ['town', 'farm']) { await page.evaluate((t) => { window.__qinghe.app.tab = t; }, tab); await page.waitForTimeout(500); await shot(page, `fix-${name}-${tab}`); }
  }
  await ctx.close();
  const c2 = await open({ width: 390, height: 844 }, 2); await setup(c2.page, { day: 30, tab: 'town' });
  await c2.page.evaluate(() => { const a = window.__qinghe.app; a.buildMode = true; }); await c2.page.waitForTimeout(300); await click(c2.page, 'tile:20'); await c2.page.waitForTimeout(500); await shot(c2.page, 'fix-build-popup');
  for (const [tab, mt] of [['market', 4], ['more', 0]]) { await c2.page.evaluate(([t, m]) => { const a = window.__qinghe.app; a.popups = []; a.tab = t; a.sel.marketTab = m; }, [tab, mt]); await c2.page.waitForTimeout(500); await shot(c2.page, 'fix-' + tab); }
  await c2.ctx.close();
}
if (want('style2')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 30, tab: 'farm' });
  await page.waitForTimeout(800); await shot(page, 'farm-390');
  await page.evaluate(() => { window.__qinghe.app.tab = 'town'; }); await page.waitForTimeout(1500); await shot(page, 'town-390');
  await page.evaluate(() => { window.__qinghe.app.tab = 'people'; }); await page.waitForTimeout(500);
  await click(page, 'res:tianbo'); await page.waitForTimeout(900); await shot(page, 'popup-tianbo-390');
  await page.evaluate(() => { window.__qinghe.app.popups = []; });
  const talk = (id, title, pages, choice) => page.evaluate(([id, title, pages, choice]) => { const a = window.__qinghe.app; a.popups = []; a.story = null; a.openStory({ id, title, pages, choices: [{ id: 'ok', label: choice, effects: [], result: '' }] }, () => ''); }, [id, title, pages, choice]);
  await talk('ashi_demo', '田埂边', ['阿拾把竹篓放在田埂上，抓出一把还带着泥的草。「这个止血，」她说，「那个是喂牲口的，别认错。」', '田伯在一旁笑着摇头：「这孩子认得的草，比我种过的庄稼还多。」'], '记下了'); await page.waitForTimeout(900); await shot(page, 'story-ashi-390');
  await talk('liu_demo', '酒坊门前', ['柳三娘把坛口的粗布掖紧，抬头看了你一眼。「新酿的，还差十来天。」她拍了拍坛身，「急不得，急了就酸。」'], '等着'); await page.waitForTimeout(900); await shot(page, 'story-liu-390');
  await talk('tianbo_demo', '谷穗', ['田伯捻着一穗粟，对着光看了又看。「今年的粒子饱，」他说，「就是水跟得慢了点。」'], '好'); await page.waitForTimeout(900); await shot(page, 'story-tianbo-390');
  await ctx.close();
}
if (want('v4')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 90, tab: 'town' });
  await page.evaluate(() => { const a = window.__qinghe.app; a.decorForce = 'spring'; });
  await page.waitForTimeout(900); await shot(page, 'v4-spring-390');
  // 拖动地图：滚到底再看
  const b0 = await page.evaluate(() => ({ y: 300 }));
  await page.mouse.move(195, 420); await page.mouse.wheel(0, 260); await page.waitForTimeout(500); await shot(page, 'v4-spring-390-scrolled');
  await page.evaluate(() => { const a = window.__qinghe.app; a.decorForce = 'spring'; a.openStory({ id: 'x_demo', title: '年夜', pages: ['除夕的钟声还没响，街上的灯笼一盏接一盏亮了起来。'], choices: [{ id: 'ok', label: '好', effects: [], result: '' }] }, () => ''); });
  await page.waitForTimeout(900); await shot(page, 'v4-spring-story-390');
  await page.evaluate(() => { const a = window.__qinghe.app; a.story = null; a.tab = 'farm'; }); await page.waitForTimeout(700); await shot(page, 'v4-spring-farm-390');
  for (const [name, w, h, safe] of [['375', 375, 667, false], ['safe', 390, 844, true]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate((safe) => { const a = window.__qinghe.app; const o = a.plat.screen.bind(a.plat); a.plat.screen = () => ({ ...o(), safeTop: safe ? 47 : 0, safeBottom: safe ? 34 : 0 }); a.resize(); a.tab = 'town'; }, safe);
    await page.waitForTimeout(800); await shot(page, `v4-spring-${name}`);
  }
  await ctx.close();
  const w = await open({ width: 1280, height: 800 }, 1);
  await setup(w.page, { day: 30, tab: 'town' }); await shot(w.page, 'v4-town-1280');
  await w.page.evaluate(() => { window.__qinghe.app.decorForce = 'spring'; }); await w.page.waitForTimeout(900); await shot(w.page, 'v4-spring-1280'); await w.ctx.close();
}
if (want('v5')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 90, tab: 'town' });
  await page.evaluate(() => { const a = window.__qinghe.app; a.decorForce = 'spring'; a.sel.tile = 2; });
  await page.waitForTimeout(1200); await shot(page, 'v5-spring-sel-390');
  await page.evaluate(() => { const a = window.__qinghe.app; a.sel.tile = -1; a.buildMode = true; });
  await page.waitForTimeout(400); await click(page, 'tile:20').catch(() => {}); await page.waitForTimeout(900); await shot(page, 'v5-spring-build-390');
  await page.evaluate(() => { const a = window.__qinghe.app; a.popups = []; a.buildMode = false; a.sel.tile = -1; a.tab = 'town'; });
  await page.waitForTimeout(800); await shot(page, 'v5-spring-town-390');
  await page.evaluate(() => { const a = window.__qinghe.app; a.tab = 'more'; }); await page.waitForTimeout(600);
  await page.mouse.move(195, 420); await page.mouse.wheel(0, 700); await page.waitForTimeout(500); await shot(page, 'v5-spring-more-390');
  await ctx.close();
}
if (want('seasons')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 30, tab: 'town' });
  for (const [name, day] of [['spring', 6], ['summer', 30], ['autumn', 54], ['winter', 78]]) {
    await page.evaluate((d) => { const a = window.__qinghe.app; a.session.state.day = d; a.session.state.weather = 'sunny'; a.tab = 'town'; }, day);
    await page.waitForTimeout(700); await shot(page, 'season-' + name + '-390');
  }
  await ctx.close();
}
if (want('festival')) {
  const { ctx, page } = await open({ width: 390, height: 844 }, 2);
  await setup(page, { day: 90, tab: 'town' });
  for (const d of ['spring', 'qingming', 'duanwu', 'zhongqiu']) {
    await page.evaluate((d) => { const a = window.__qinghe.app; a.decorForce = d; a.tab = 'town'; }, d);
    await page.waitForTimeout(900); await shot(page, 'fest-' + d + '-town');
    if (d === 'spring' || d === 'zhongqiu') { await page.evaluate(() => { window.__qinghe.app.tab = 'farm'; }); await page.waitForTimeout(700); await shot(page, 'fest-' + d + '-farm'); }
  }
  await ctx.close();
  const w = await open({ width: 1280, height: 800 }, 1);
  await setup(w.page, { day: 90, tab: 'town', decor: 'spring' }); await shot(w.page, 'fest-spring-1280'); await w.ctx.close();
}
await browser.close();
