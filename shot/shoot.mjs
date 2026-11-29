// Screenshot rig for Contraption Yard (scratch tooling, not part of the entry).
// Takes every shot listed in repo/shots.json: waits for window.__shotReady,
// captures a JPEG, and re-shoots at lower quality until each file fits the
// 256 KiB limit. Run from anywhere: node shot/shoot.mjs
import { readFileSync, statSync } from 'node:fs';
import { chromium } from 'playwright-core';

const REPO = '/home/hatch/workspace/makefun/best-physics-sandbox-game-20261129-0300/';
const SHOTS = JSON.parse(readFileSync(`${REPO}shots.json`, 'utf8'));
const BASE = `file://${REPO}game/index.html`;
const LIMIT = 262144;

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--allow-file-access-from-files',
    '--use-angle=swiftshader',
    '--disable-features=LocalNetworkAccessChecks',
  ],
});
const problems = [];
for (const shot of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  await page.goto(`${BASE}${shot.query}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction('window.__shotReady === true', { timeout: 30000 });
  } catch {
    errors.push('timeout waiting for __shotReady');
  }
  await page.waitForTimeout(400);
  const target = `${REPO}screenshots/${shot.name}`;
  let quality = 82;
  let bytes = Infinity;
  while (quality >= 40) {
    await page.screenshot({ path: target, type: 'jpeg', quality });
    bytes = statSync(target).size;
    if (bytes <= LIMIT) break;
    quality -= 12;
  }
  console.log(`${shot.name}: 1280x800 quality=${quality} bytes=${bytes} ${bytes <= LIMIT ? 'OK' : 'OVER LIMIT'}`);
  if (errors.length) {
    problems.push(`${shot.name}: ${errors.join(' | ')}`);
    console.log(`  errors: ${errors.join(' | ')}`);
  }
  await page.close();
}
await browser.close();
if (problems.length) {
  console.log(`\n${problems.length} shot(s) reported page errors.`);
  process.exitCode = 2;
} else {
  console.log('\nAll shots taken with no page errors.');
}
