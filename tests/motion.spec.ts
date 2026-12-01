import { test, expect } from '@playwright/test';

test('ink loop closes exactly, controls change the artwork, and PNG exports', async ({ page }) => {
 const errors: string[] = [];
 page.on('pageerror', e => errors.push(e.message));
 await page.goto('/?view=motion');
 await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
 await page.getByRole('button', { name: '일시 정지', exact: true }).click();
 const frames = await page.evaluate(async () => {
  const path = '/src/motion/ink.ts';
  const { createInk } = await import(path);
  const c = document.createElement('canvas'); c.width = 240; c.height = 240;
  const renderer = createInk(c);
  const render = (phase: number) => { renderer.draw(phase, 1, 1, 0, 3.2); return c.toDataURL(); };
  const first = render(0), end = render(1), middle = render(.5), nearEnd = render(.99999);
  renderer.dispose();
  return { seam: first === end, animated: first !== middle, nearEnd: nearEnd.length, first: first.length };
 });
 expect(frames.seam).toBe(true);
 expect(frames.animated).toBe(true);
 expect(frames.first).toBeGreaterThan(10000);
 const canvas = page.locator('canvas');
 const before = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
 await page.getByRole('button', { name: /침잠/ }).click();
 await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL())).not.toBe(before);
 await page.getByLabel('타임라인').fill('0.5');
 await expect(page.locator('.timecode')).toContainText('06.0');
 const download = page.waitForEvent('download');
 await page.getByRole('button', { name: /현재 프레임 저장/ }).click();
 expect((await download).suggestedFilename()).toBe('afterimage-frame.png');
 await page.getByRole('button', { name: '집중 보기', exact: true }).click();
 await expect(page.locator('.settings')).toBeHidden();
 await page.keyboard.press('Escape');
 await expect(page.locator('.settings')).toBeVisible();
 expect(errors).toEqual([]);
 await page.screenshot({ path: '/tmp/afterimage-desktop.png', fullPage: true });
});

test('mobile layout fits and a complete video loop exports', async ({ page }) => {
 await page.setViewportSize({ width: 390, height: 844 });
 await page.goto('/?view=motion');
 expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
 await page.locator('#duration').fill('6');
 const download = page.waitForEvent('download', { timeout: 20000 });
 await page.getByRole('button', { name: '루프 영상 저장', exact: false }).click();
 const result = await download;
 expect(result.suggestedFilename()).toBe('afterimage-loop.webm');
 expect(await result.failure()).toBeNull();
 await page.screenshot({ path: '/tmp/afterimage-mobile.png', fullPage: true });
});
