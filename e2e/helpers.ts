import type { Page } from '@playwright/test';

export interface Btn { id: string; label: string; cx: number; cy: number }
export async function buttons(page: Page): Promise<Btn[]> {
  return page.evaluate(() => (window as unknown as { __qinghe: { buttons(): Btn[] } }).__qinghe.buttons());
}
export async function click(page: Page, key: string): Promise<void> {
  // 等按钮出现（画布每帧重绘）
  let b: Btn | undefined;
  for (let i = 0; i < 40 && !b; i++) {
    b = (await buttons(page)).find((x) => x.id === key || x.label === key);
    if (!b) await page.waitForTimeout(50);
  }
  if (!b) throw new Error(`找不到按钮 ${key}；现有：${(await buttons(page)).map((x) => x.label).join('|')}`);
  await page.mouse.click(b.cx, b.cy);
  await page.waitForTimeout(60);
}
/** 目标按钮在滚动区外时，先滚动再点 */
export async function clickScroll(page: Page, key: string): Promise<void> {
  for (let i = 0; i < 25; i++) {
    const b = (await buttons(page)).find((x) => x.id === key || x.label === key);
    if (b) { await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(60); return; }
    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, 260);
    await page.waitForTimeout(80);
  }
  throw new Error(`滚动后仍找不到按钮 ${key}`);
}
export async function has(page: Page, key: string): Promise<boolean> {
  return (await buttons(page)).some((x) => x.id === key || x.label === key);
}
export async function state(page: Page): Promise<any> {
  return page.evaluate(() => (window as unknown as { __qinghe: { state(): unknown } }).__qinghe.state());
}
export async function advance(page: Page, n: number): Promise<void> {
  await page.evaluate((k) => (window as unknown as { __qinghe: { advance(n: number): void } }).__qinghe.advance(k), n);
}
export async function skipIntro(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    if (await has(page, 'story:next')) await click(page, 'story:next');
    else break;
  }
  if (await has(page, 'choice:go')) await click(page, 'choice:go');
}

/** 事件弹窗（随机事件）会挡住界面：逐个点掉，选最后一个（保守选项） */
export async function dismissStories(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const bs = await buttons(page);
    const choices = bs.filter((b) => b.id.startsWith('choice:'));
    if (bs.some((b) => b.id === 'story:close')) await click(page, 'story:close');
    else if (bs.some((b) => b.id === 'story:next')) await click(page, 'story:next');
    else if (choices.length) { const c = choices[choices.length - 1]; await page.mouse.click(c.cx, c.cy); await page.waitForTimeout(80); }
    else return;
  }
}
