// 生成 docs/screenshots：从真实游戏里截图。用法：node scripts/docs-shots.mjs [url] [outdir]
// 先 `npm run build:web && npx vite preview --port 4180` 或 `npm run dev`。
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [base = 'http://127.0.0.1:4180/', out = 'docs/screenshots'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const checker = await (await browser.newContext()).newPage();
/** 画面近乎单色（全黑/全白/没画出来）就报错：缩到 48×48 看颜色种类和标准差 */
async function assertNotFlat(buf, name) {
  const r = await checker.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = 48; c.height = 48; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data; const seen = new Set(); let sum = 0, sq = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; sq += l * l; n++; }
    const m = sum / n; return { colors: seen.size, std: Math.sqrt(Math.max(0, sq / n - m * m)) };
  }, buf.toString('base64'));
  if (r.colors < 24 || r.std < 12) throw new Error(`截图 ${name} 近乎单色（颜色 ${r.colors} 种，亮度标准差 ${r.std.toFixed(1)}），可能没画出来`);
}
const shot = async (page, name) => { const buf = await page.screenshot({ path: `${out}/${name}.png` }); await assertNotFlat(buf, name); console.log('shot', name); };
async function open(w, h, dsf, q = '?seed=20240101') {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, hasTouch: w < 900, isMobile: w < 900 });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(base + q); await page.waitForTimeout(700); return { ctx, page };
}
const find = (page, key) => page.evaluate((k) => window.__qinghe.buttons().find((x) => x.id === k || x.label === k) ?? null, key);
const click = async (page, key, scroll = false) => {
  for (let i = 0; i < 30; i++) {
    const b = await find(page, key);
    if (b) { await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(160); return; }
    if (scroll) { await page.mouse.move(195, 420); await page.mouse.wheel(0, 260); }
    await page.waitForTimeout(80);
  }
  throw new Error('no button ' + key);
};
const skipIntro = async (page) => { for (let i = 0; i < 6 && (await find(page, 'story:next')); i++) await click(page, 'story:next'); if (await find(page, 'choice:go')) await click(page, 'choice:go'); };
/** 铺一个像样的小镇：14 种建筑（含 5 级）、居民、三种作物各四阶段 */
async function furnish(page, o = {}) {
  await page.evaluate((o) => {
    const app = window.__qinghe.app, st = app.session.state;
    app.story = null; st.chapterStage = 'play'; st.chapter = 4; st.events.pending.length = 0;
    st.day = o.day ?? 30; st.dayClock = 0; st.weather = 'sunny';
    st.coin = 1860; st.items.wood = 120; st.items.stone = 64; st.pop = 31; st.morale = 78;
    st.buildings.fill(null);
    const put = (i, id, L) => { st.buildings[i] = { id, level: L, recipe: 0, progress: 0 }; };
    put(0, 'house', 5); put(2, 'dock', 5); put(4, 'market', 3); put(6, 'granary', 3); put(8, 'mill', 5); put(5, 'house', 1); put(9, 'temple', 1);
    put(11, 'house', 3); put(13, 'temple', 3); put(12, 'brewery', 3); put(10, 'market', 1); put(16, 'teahouse', 3); put(17, 'granary', 5);
    put(15, 'dock', 1); put(19, 'school', 3); put(21, 'market', 5); put(1, 'loom', 3); put(3, 'apothecary', 3); put(7, 'shed', 3); put(14, 'brewery', 1);
    for (const r of Object.keys(st.residents)) { st.residents[r].present = true; st.residents[r].post = null; }
    st.residents.tianbo.post = 'farm'; st.residents.hantie.post = 'dock'; st.residents.qin.post = 'market'; st.residents.liu.post = 'mill';
    // 只种当季能种的作物（截图数据要合规则：冬天田里不能有瓜和粟）
    const days = { su: 7, cai: 4, gua: 8, dou: 6, dao: 11, mai: 12, luo: 5 };
    const season = Math.floor((st.day % 96) / 24);
    const rows = [['su', 'cai', 'dou'], ['su', 'gua', 'dao'], ['cai', 'mai', 'dao'], ['mai', 'luo', 'mai']][season], fr = [0.12, 0.42, 0.8, 1];
    st.plots.forEach((p, i) => { const col = i % 6, row = Math.floor(i / 6); p.cleared = row < 4 || col < 3; p.fert = 30 + ((i * 17) % 60); p.wet = i % 3 !== 1; p.crop = null; p.growth = 0;
      if (row < 3 && col < 4) { const id = rows[row]; p.crop = id; p.growth = Math.round(days[id] * fr[col] * 100) / 100; p.wet = col !== 2; } });
    app.tab = o.tab ?? 'town'; app.buildMode = false; app.sel.tile = -1; app.decorForce = o.decor; app.touch();
  }, o);
  await page.waitForTimeout(800);
}

// 手机竖屏
{
  const { ctx, page } = await open(390, 844, 2);
  await page.waitForTimeout(500); await shot(page, '01-title');
  await click(page, 'title:new-formal'); await page.waitForTimeout(500); await shot(page, '02-story');
  await skipIntro(page);
  await furnish(page, { tab: 'farm' }); await shot(page, '03-farm');
  await furnish(page, { tab: 'town' }); await shot(page, '04b-town');
  await page.mouse.move(195, 420); await page.mouse.wheel(0, 300); await page.waitForTimeout(600); await shot(page, '33-town-scrolled');   // 地图可以上下拖动：滚到下面的几排
  await page.mouse.wheel(0, -600); await page.waitForTimeout(300);
  await page.evaluate(() => { const a = window.__qinghe.app; a.buildMode = true; }); await page.waitForTimeout(400); await click(page, 'tile:20', true); await page.waitForTimeout(500); await shot(page, '04-build');
  await page.evaluate(() => { window.__qinghe.app.popups = []; window.__qinghe.app.buildMode = false; });
  await furnish(page, { tab: 'people' }); await shot(page, '05-people');
  await furnish(page, { tab: 'market' }); await page.evaluate(() => { window.__qinghe.app.sel.marketTab = 4; }); await page.waitForTimeout(400); await shot(page, '11-market'); await page.evaluate(() => { window.__qinghe.app.sel.marketTab = 0; });
  await furnish(page, { tab: 'quest' }); await shot(page, '06-quest');
  await furnish(page, { tab: 'more' }); await shot(page, '12-more');
  await furnish(page, { tab: 'people' }); await click(page, 'res:tianbo'); await page.waitForTimeout(400); await shot(page, '13-resident-popup');
  await page.evaluate(() => { window.__qinghe.app.popups = []; });
  // 剧情对话：说话的人站在对应地点的场景里
  const talk = (id, title, pages, choice) => page.evaluate(([id, title, pages, choice]) => { const a = window.__qinghe.app; a.popups = []; a.story = null; a.openStory({ id, title, pages, choices: [{ id: 'ok', label: choice, effects: [], result: '' }] }, () => ''); }, [id, title, pages, choice]);
  await talk('ashi_demo', '田埂边', ['阿拾把竹篓放在田埂上，抓出一把还带着泥的草。「这个止血，」她说，「那个是喂牲口的，别认错。」'], '记下了'); await page.waitForTimeout(900); await shot(page, '26-story-field');
  await talk('liu_demo', '酒坊门前', ['柳三娘把坛口的粗布掖紧，抬头看了你一眼。「新酿的，还差十来天。」她拍了拍坛身，「急不得，急了就酸。」'], '等着'); await page.waitForTimeout(900); await shot(page, '27-story-brewery');
  await talk('lugui_demo', '渡头', ['陆归舟把缆绳在桩上绕了两圈。「汛期要到了，」他望着江面，「这水色，和那年一个样。」'], '听着'); await page.waitForTimeout(900); await shot(page, '28-story-dock');
  await page.evaluate(() => { window.__qinghe.app.story = null; });
  await furnish(page, { tab: 'town' }); await page.waitForTimeout(700);
  { const f = (await page.evaluate(() => window.__qinghe.buttons().find((x) => x.id.startsWith('folk:')) ?? null)); if (f) { await page.mouse.click(f.cx, f.cy); await page.waitForTimeout(700); await shot(page, '29-folk-detail'); await page.evaluate(() => { window.__qinghe.app.popups = []; }); } }
  for (const [name, day] of [['spring', 6], ['summer', 30], ['autumn', 54], ['winter', 78]]) { await furnish(page, { tab: 'town', day }); await shot(page, `14-season-${name}`); }
  for (const [name, day, d] of [['qingming', 8, 'qingming'], ['duanwu', 36, 'duanwu'], ['zhongqiu', 60, 'zhongqiu']]) { await furnish(page, { tab: 'town', day, decor: d }); await shot(page, `15-fest-${name}`); }
  await ctx.close();
}
// 春节（体验模式，走真实流程）
{
  const { ctx, page } = await open(390, 844, 2);
  await click(page, 'title:new-trial'); await skipIntro(page);
  await furnish(page, { tab: 'more' });
  await click(page, 'more:trial'); await click(page, 'trial:fest:spring', true); await click(page, 'trial:stage:chunlian', true); await click(page, 'popup:close0');
  await furnish(page, { tab: 'town', day: 90, decor: undefined });
  await page.evaluate(() => { window.__qinghe.app.decorForce = 'spring'; }); await page.waitForTimeout(900); await shot(page, '09-town-spring');
  await page.evaluate(() => { window.__qinghe.app.tab = 'farm'; }); await page.waitForTimeout(700); await shot(page, '16-farm-spring');
  await page.evaluate(() => { const a = window.__qinghe.app; a.decorForce = 'spring'; a.openStory({ id: 'nianye_demo', title: '年夜', pages: ['除夕的钟声还没响，街上的灯笼一盏接一盏亮了起来。'], choices: [{ id: 'ok', label: '好', effects: [], result: '' }] }, () => ''); }); await page.waitForTimeout(900); await shot(page, '34-story-spring');
  await page.evaluate(() => { window.__qinghe.app.story = null; });
  await page.evaluate(() => { window.__qinghe.app.tab = 'quest'; window.__qinghe.app.sel.questTab = 1; window.__qinghe.app.decorForce = undefined; }); await page.waitForTimeout(500); await shot(page, '07-spring-festival');
  await click(page, 'stage:spring:chunlian', true); await page.waitForTimeout(500); await shot(page, '08-couplet-quiz');
  await page.evaluate(() => { window.__qinghe.app.popups = []; window.__qinghe.app.story = null; });
  // 春节横幅出现后的小屏与安全区：面板不能被盖住
  for (const [name, w, h, safe] of [['375x667', 375, 667, false], ['safe-area', 390, 844, true]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate((safe) => { const a = window.__qinghe.app; const o = a.plat.screen.bind(a.plat); a.plat.screen = () => ({ ...o(), safeTop: safe ? 47 : 0, safeBottom: safe ? 34 : 0 }); a.resize(); }, safe);
    await page.waitForTimeout(700); await page.evaluate(() => { const a = window.__qinghe.app; a.tab = 'town'; a.decorForce = 'spring'; }); await page.waitForTimeout(500); await shot(page, `25-town-spring-${name}`);
  }

  await ctx.close();
}
// 电脑宽屏
{
  const { ctx, page } = await open(1280, 800, 1);
  await click(page, 'title:new-formal'); await skipIntro(page);
  await page.waitForTimeout(300);
  await ctx.close();
  const w = await open(1280, 800, 1);
  await w.page.waitForTimeout(600); await shot(w.page, '17-title-desktop');
  await click(w.page, 'title:new-formal'); await skipIntro(w.page);
  await furnish(w.page, { tab: 'town' }); await shot(w.page, '10-desktop');
  await furnish(w.page, { tab: 'farm' }); await shot(w.page, '18-farm-desktop');
  await furnish(w.page, { tab: 'people' }); await shot(w.page, '19-people-desktop');
  await furnish(w.page, { tab: 'town', day: 90, decor: 'spring' }); await w.page.waitForTimeout(600); await shot(w.page, '20-spring-desktop');
  await w.ctx.close();
}
// 画廊：建筑、人物
{
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  for (const [name, q] of [['21-buildings-a', 'gallery=buildings&ids=house,granary,dock,market,mill,temple'], ['22-buildings-b', 'gallery=buildings&ids=brewery,loom,teahouse,apothecary,school,shed'], ['23-buildings-c', 'gallery=buildings&ids=canal,weir'], ['24-people', 'gallery=people'], ['30-buildings-autumn', 'gallery=buildings&season=2&ids=house,brewery,school,temple,market,mill'], ['31-buildings-winter', 'gallery=buildings&season=3&ids=house,brewery,school,temple,market,mill'], ['32-buildings-festival', 'gallery=buildings&season=4&ids=house,brewery,school,temple,market,mill']]) {
    await page.goto(base + '?' + q); await page.waitForTimeout(2200); await shot(page, name);
  }
  await ctx.close();
}
await browser.close();
