import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const file = resolve('dist', 'qinghe-du-offline.html');
test('单文件离线版：双击（file://）即可玩，存档可用', async ({ page }) => {
  test.skip(!existsSync(file), '需先 npm run build:single');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  const click = async (key: string) => {
    let b;
    for (let i = 0; i < 40 && !b; i++) { b = await page.evaluate((k) => (window as any).__qinghe.buttons().find((x: any) => x.id === k), key); if (!b) await page.waitForTimeout(50); }
    expect(b, key).toBeTruthy();
    await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(60);
  };
  // 单文件版的插画是内嵌的 data URI：标题背景和建筑图都要能加载
  await page.waitForFunction(() => { const a = (window as any).__qinghe.art(); return a.bgTitle === 'ready' && a.house && a.brewery; }, undefined, { timeout: 20000 });
  await click('title:new-formal');
  for (let i = 0; i < 4; i++) { const s = await page.evaluate(() => (window as any).__qinghe.buttons().some((x: any) => x.id === 'story:next')); if (!s) break; await click('story:next'); }
  await click('choice:go');
  await click('plot:0'); await click('farm:reclaim');
  await click('tab:more'); await click('more:save');
  const has = await page.evaluate(() => (localStorage.getItem('qinghe:save:formal') ?? '').startsWith('QHD1:'));
  expect(has).toBe(true);
  expect(errors).toEqual([]);
});
