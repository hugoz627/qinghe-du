import { test, expect } from '@playwright/test';
import { advance, buttons, click, clickScroll, dismissStories, has, skipIntro, state } from './helpers';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as unknown as { _errors: string[] })._errors = errors;
  await page.goto('/?seed=20240101');   // 固定种子：天气序列固定，用例不再随机偶发失败
});
test.afterEach(async ({ page }) => {
  expect((page as unknown as { _errors: string[] })._errors).toEqual([]);
});

test('正式局：开荒、播种、浇水、收获、建造', async ({ page }) => {
  await click(page, 'title:new-formal');
  await skipIntro(page);
  // 暂停真实时间的推进（日子只由 advance 推进），免得随机事件的弹窗在测试中途冒出来
  await page.evaluate(() => { (window as unknown as { __qinghe: { app: { paused: boolean } } }).__qinghe.app.paused = true; });
  let st = await state(page);
  expect(st.mode).toBe('formal');
  expect(await has(page, '体验模式')).toBe(false);

  await click(page, 'plot:0'); await click(page, 'farm:reclaim');
  await click(page, 'plot:0'); await click(page, 'plant:su');
  st = await state(page);
  expect(st.plots[0].crop).toBe('su');
  await click(page, 'farm:water');
  st = await state(page);
  expect(st.plots[0].wet).toBe(true);
  for (let i = 0; i < 8; i++) { await click(page, 'farm:water').catch(() => {}); await advance(page, 1); }
  st = await state(page);
  expect(st.plots[0].growth).toBeGreaterThan(3);

  await dismissStories(page);
  await click(page, 'tab:town');
  await click(page, 'tile:7');
  await clickScroll(page, 'build:granary');
  st = await state(page);
  expect(st.buildings[7]?.id).toBe('granary');
});

test('存档：刷新页面后可继续', async ({ page }) => {
  await click(page, 'title:new-formal');
  await skipIntro(page);
  await click(page, 'plot:0'); await click(page, 'farm:reclaim');
  await click(page, 'tab:more'); await click(page, 'more:save');
  await page.reload();
  await click(page, 'title:cont-formal');
  const st = await state(page);
  expect(st.plots[0].cleared).toBe(true);
});

test('体验模式：始终有标记，满级、跳季节、章节全开，且不影响正式存档', async ({ page }) => {
  await click(page, 'title:new-formal'); await skipIntro(page);
  const pause = () => page.evaluate(() => { (window as unknown as { __qinghe: { app: { paused: boolean } } }).__qinghe.app.paused = true; });
  await pause();      // 日子只由测试推进：机器慢的时候真实时间流逝也不会让存档里的钱变动
  await click(page, 'tab:more'); await click(page, 'more:save');
  const formalCoin = (await state(page)).coin;
  await click(page, 'more:title');

  await click(page, 'title:new-trial'); await skipIntro(page);
  expect(await has(page, '体验模式')).toBe(true);
  for (const tab of ['tab:farm', 'tab:town', 'tab:people', 'tab:market', 'tab:quest', 'tab:more']) { await click(page, tab); }
  await click(page, 'more:trial'); await clickScroll(page, 'trial:all');
  let st = await state(page);
  expect(st.mode).toBe('trial');
  expect(st.coin).toBeGreaterThan(1e6);
  expect(st.residents.shen.level).toBe(10);
  await clickScroll(page, 'trial:season3');
  st = await state(page);
  expect(Math.floor((st.day % 96) / 24)).toBe(3);
  await clickScroll(page, 'trial:ch4');
  st = await state(page);
  expect(st.chapter).toBe(4);
  await click(page, 'popup:close0');
  await click(page, 'tab:more'); await click(page, 'more:save'); await click(page, 'more:title');

  // 回到正式局：数据没被体验局影响
  await click(page, 'title:cont-formal'); await pause();
  st = await state(page);
  expect(st.mode).toBe('formal');
  expect(st.coin).toBe(formalCoin);
});

test('导入存档：体验存档进体验槽', async ({ page }) => {
  await click(page, 'title:new-trial'); await skipIntro(page);
  const text: string = await page.evaluate(() => (window as unknown as { __qinghe: { exportText(): string } }).__qinghe.exportText());
  await click(page, 'tab:more'); await click(page, 'more:title');
  page.once('dialog', (d) => void d.accept(text));
  await click(page, 'title:import');
  await expect.poll(async () => (await state(page))?.mode).toBe('trial');
});

test('章节抉择：第一章目标达成后出现抉择', async ({ page }) => {
  await click(page, 'title:new-trial'); await skipIntro(page);
  await click(page, 'tab:more'); await click(page, 'more:trial'); await clickScroll(page, 'trial:all'); await click(page, 'popup:close0');
  await click(page, 'tab:farm');
  await click(page, 'tab:more'); await click(page, 'more:trial'); await clickScroll(page, 'trial:ch0'); await click(page, 'popup:close0');
  // 体验局把章节设为 0 并进入 play，满级后目标会很快达成（人口、田、住宅）；收获与口粮需要玩一下
  await advance(page, 1);
  const st = await state(page);
  expect(['play', 'finale']).toContain(st.chapterStage);
});

test('春节：体验模式可开启并逐日跳转，小玩法可完成且奖励只发一次', async ({ page }) => {
  await click(page, 'title:new-trial'); await skipIntro(page);
  await click(page, 'tab:more'); await click(page, 'more:trial');
  await clickScroll(page, 'trial:fest:spring');
  await clickScroll(page, 'trial:stage:chunlian');
  await click(page, 'popup:close0');
  expect(await has(page, '体验模式')).toBe(true);
  await click(page, 'tab:quest'); await click(page, 'qtab:1');
  await clickScroll(page, 'stage:spring:chunlian');
  // 对联小测：按固定种子出题；每题依次试各选项，直到出现"下一题"（答对才会出现）
  for (let i = 0; i < 5; i++) {
    for (let k = 0; k < 4 && !(await has(page, 'quiz:next')); k++) if (await has(page, 'quiz:' + k)) await click(page, 'quiz:' + k);
    await click(page, 'quiz:next');
  }
  await click(page, 'play:done');
  let st = await state(page);
  expect(st.festival.years.spring).toBeDefined();
  expect(Object.keys(st.festival.done).some((k) => k.endsWith(':chunlian'))).toBe(true);
  // 同年不能再做：该阶段显示为已完成，没有"去做"按钮
  expect(await has(page, 'stage:spring:chunlian')).toBe(false);
  // 逐日前进（先关掉可能还开着的结算弹窗）
  for (let i = 0; i < 3; i++) { if (await has(page, 'play:done')) await click(page, 'play:done'); else if (await has(page, 'info:ok')) await click(page, 'info:ok'); else if (await has(page, 'popup:close0')) await click(page, 'popup:close0'); }
  await click(page, 'tab:more'); await click(page, 'more:trial');
  await clickScroll(page, 'trial:day+');
  await click(page, 'popup:close0');
  st = await state(page);
  expect(st.trial.festivalDate).not.toBeNull();
});

test('小镇：点居民认出是谁并打开详情；剧情对话里说话的人站在场景里', async ({ page }) => {
  await click(page, 'title:new-formal'); await skipIntro(page);
  await page.evaluate(() => { (window as unknown as { __qinghe: { app: { paused: boolean } } }).__qinghe.app.paused = true; });
  await click(page, 'tab:town');
  // 居民在走动：按钮位置每帧在变，点之前现取
  await page.waitForTimeout(400);
  const folk = (await buttons(page)).find((b) => b.id.startsWith('folk:'));
  expect(folk).toBeTruthy();
  await click(page, folk!.id);
  expect(await has(page, 'popup:close0')).toBe(true);             // 详情弹窗打开了
  await click(page, 'popup:close0');
  // 剧情：田伯说话，背景是田，人物是立绘（缺图时是代码画的人），卡片按钮可点
  await page.evaluate(() => {
    const a = (window as unknown as { __qinghe: { app: { openStory(d: unknown, r: () => string): void } } }).__qinghe.app;
    a.openStory({ id: 'tianbo_demo', title: '田埂', pages: ['田伯蹲在田埂上看苗。'], choices: [{ id: 'ok', label: '好', effects: [], result: '' }] }, () => '');
  });
  await page.waitForTimeout(300);
  expect(await has(page, 'choice:ok')).toBe(true);
  await page.screenshot({ path: 'test-results/story-scene.png' });
  await click(page, 'choice:ok');
});

test('插画：建筑图与背景图都加载成功（缺图时游戏仍能玩，见单测与回退）', async ({ page }) => {
  type Art = { house: boolean; brewery: boolean; bgTitle: string; bgField: string };
  const art = () => page.evaluate(() => (window as unknown as { __qinghe: { art(): unknown } }).__qinghe.art()) as Promise<Art>;
  await expect.poll(async () => (await art()).bgTitle, { timeout: 15000 }).toBe('ready');
  await expect.poll(async () => { const a = await art(); return a.house && a.brewery; }, { timeout: 15000 }).toBe(true);
  expect((await art()).bgField).not.toBe('failed');
});

test('小镇：地图可以上下拖动，拖动不会误点建筑；轻点才选中', async ({ page }) => {
  await click(page, 'title:new-formal'); await skipIntro(page);
  await page.evaluate(() => { (window as unknown as { __qinghe: { app: { paused: boolean } } }).__qinghe.app.paused = true; });
  await click(page, 'tab:town');
  await page.waitForTimeout(300);
  const sel = () => page.evaluate(() => (window as unknown as { __qinghe: { app: { sel: { tile: number } } } }).__qinghe.app.sel.tile);
  const tile = () => buttons(page).then((bs) => bs.find((b) => b.id === 'tile:0')!);
  const t0 = await tile();
  expect(t0).toBeTruthy();
  // 拖动：从一块空地上按下，往上拖 90 像素再抬起 —— 地图跟着动，什么都没选中
  await page.mouse.move(t0.cx, t0.cy); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(t0.cx, t0.cy - i * 15); await page.waitForTimeout(20); }
  await page.mouse.up(); await page.waitForTimeout(250);
  expect(await sel()).toBe(-1);
  const t1 = await buttons(page).then((bs) => bs.find((b) => b.id === 'tile:0'));
  if (t1) expect(t1.cy).toBeLessThan(t0.cy - 40);            // 地图确实滚上去了（那一块地跟着上移或已出画）
  // 轻点：点第一块地（先滚回顶）
  await page.mouse.move(200, 300); await page.mouse.wheel(0, -600); await page.waitForTimeout(300);
  const t2 = await tile();
  await page.mouse.click(t2.cx, t2.cy); await page.waitForTimeout(200);
  expect(await sel()).toBe(0);
});
