// Smoke test for Contraption Yard (scratch tooling, not part of the entry).
// Loads the live game (no ?shot), clicks to start, runs the sim, switches
// challenge, places a beam by dragging, and reports any page errors.
import { chromium } from 'playwright-core';

const REPO = '/home/hatch/workspace/makefun/best-physics-sandbox-game-20261129-0300/';
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
await page.goto(`file://${REPO}game/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(800);
// Title screen: click to start building.
await page.mouse.click(640, 400);
await page.waitForTimeout(300);
// Drag a beam across the yard (tool 2 is the default).
await page.mouse.move(300, 500);
await page.mouse.down();
await page.mouse.move(500, 500, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(200);
// Drop a wheel and motorise it.
await page.keyboard.press('3');
await page.mouse.click(350, 500);
await page.keyboard.press('5');
await page.mouse.click(350, 500);
await page.waitForTimeout(200);
// Run the sim for 2 seconds.
await page.keyboard.press(' ');
await page.waitForTimeout(2000);
const hud = await page.evaluate(() => ({
  parts: document.getElementById('partsCount')?.textContent,
  timer: document.getElementById('timer')?.textContent,
  play: document.getElementById('playBtn')?.textContent,
}));
console.log('HUD after run:', JSON.stringify(hud));
// Switch to the flag challenge and back.
await page.selectOption('#challengeSel', 'flag');
await page.waitForTimeout(300);
await page.selectOption('#challengeSel', 'load');
await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/smoke-live.jpg', type: 'jpeg', quality: 70 });
await browser.close();
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No page errors.');
if (errors.length) process.exitCode = 2;
