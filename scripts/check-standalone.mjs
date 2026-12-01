import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFile, stat } from 'node:fs/promises';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
try {
 let page = await browser.newPage({ acceptDownloads: true });
 const errors = [], external = [];
 page.on('pageerror', e => errors.push(e.message));
 await page.route(/^https?:/, route => { external.push(route.request().url()); return route.abort(); });
 const htmlPath = resolve(root, 'dist/afterimage.html');
 let directFile = true;
 try {
  await page.goto(pathToFileURL(htmlPath).href);
 } catch (error) {
  if (!String(error).includes('ERR_BLOCKED_BY_ADMINISTRATOR')) throw error;
  directFile = false;
  console.log('Cloud browser policy blocks file:// navigation; validating identical HTML in an isolated about:blank document instead. Direct file navigation remains unverified on this machine.');
  await page.close();
  page = await browser.newPage({ acceptDownloads: true });
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:/, route => { external.push(route.request().url()); return route.abort(); });
  await page.setContent(await readFile(htmlPath, 'utf8'));
 }
 await page.getByRole('heading', { level: 1 }).waitFor();
 const canvas = page.locator('canvas');
 const first = await canvas.evaluate(c => c.toDataURL());
 await page.getByRole('button', { name: '정면도', exact: true }).click();
 await page.waitForFunction(first => document.querySelector('canvas').toDataURL() !== first, first);
 assert.equal(await page.locator('.exh-error').count(), 0);
 // Force the ordinary download fallback so this also covers embedded previews.
 await page.evaluate(() => { window.showSaveFilePicker = undefined; });
 const htmlDownload = page.waitForEvent('download');
 await page.getByRole('button', { name: 'HTML 파일 다운로드 ↓', exact: true }).click();
 const savedHtml = await htmlDownload;
 assert.equal(savedHtml.suggestedFilename(), 'afterimage.html');
 const savedSource = await readFile(await savedHtml.path(), 'utf8');
 assert.ok(savedSource.includes('data:font/woff2;base64,'));
 assert.ok(savedSource.includes('id="root"></div>'));
 const reopened = await browser.newPage();
 await reopened.route(/^https?:/, route => { external.push(route.request().url()); return route.abort(); });
 await reopened.setContent(savedSource);
 await reopened.getByRole('heading', { level: 1 }).waitFor();
 assert.equal(await reopened.locator('.exh-error').count(), 0);
 await reopened.close();
 const pngDownload = page.waitForEvent('download');
 await page.getByRole('button', { name: /현재 계획도 저장/ }).click();
 const png = await pngDownload;
 assert.equal(png.suggestedFilename(), 'exhibition-plan-front.png');
 assert.ok((await stat(await png.path())).size > 10000);
 await page.setViewportSize({ width: 390, height: 844 });
 assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
 assert.deepEqual(errors, []);
 assert.deepEqual(external, []);
 console.log(`PASS: ${directFile ? 'file:// startup' : 'standalone HTML rendering (file:// blocked by browser policy)'}, HTML download and reload, 3D camera views, PNG, mobile layout, no external network requests or JS errors`);
} finally { await browser.close(); }
