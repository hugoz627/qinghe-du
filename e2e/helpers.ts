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
