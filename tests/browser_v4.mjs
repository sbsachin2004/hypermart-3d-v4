#!/usr/bin/env node
/**
 * HyperMart 3D v4.0 End-to-End Playwright Browser Verification & 14-Shot Visual Audit
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'screenshots-v4');
fs.mkdirSync(OUT, { recursive: true });

const tmpDir = mkdtempSync(path.join(tmpdir(), 'hm-v4-pw-'));
const port = 32199;
const base = `http://127.0.0.1:${port}`;
const serverProc = spawn(process.execPath, ['server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), DATA_FILE: path.join(tmpDir, 'db.json'), ADMIN_KEY: 'pw-admin-v4' },
  stdio: 'ignore',
});

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base + '/api/catalog');
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start');
}

function findChrome() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    'C:/Users/sachin/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

const results = { passed: [], failed: [], benchmarks: {}, consoleErrors: [], pageErrors: [] };

try {
  await waitForServer();
  const exe = findChrome();
  const browser = await chromium.launch({
    headless: true,
    ...(exe ? { executablePath: exe } : {}),
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => results.pageErrors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') results.consoleErrors.push(msg.text());
  });

  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.marketwalkWorld && window.marketwalkWorld.assetsReady === true && document.querySelectorAll('.product-card').length === 64, undefined, { timeout: 90000 });
  results.passed.push('World initialized and all GLB/HDRI/PBR assets streamed');

  // Enter 3D Store (allow initial shader warm-up frame to complete cleanly)
  await page.waitForTimeout(800);
  await page.locator('#enter').click({ timeout: 60000 });
  await page.waitForTimeout(800);

  const shot = async (name, setupFn) => {
    if (setupFn) await page.evaluate(setupFn);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, name), animations: 'disabled', timeout: 60000 });
    console.log('Captured', name);
  };

  // 1. Nighttime road & moving vehicles
  await shot('01-night-road-vehicles.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: -8.5, z: 36.2, yaw: -2.4, pitch: -0.06 });
  });

  // 2. Illuminated supermarket exterior
  await shot('02-illuminated-exterior.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: -4.5, z: 40.5, yaw: -0.15, pitch: 0.06 });
  });

  // 3. Automatic glass entrance
  await shot('03-automatic-glass-entrance.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: 0, z: 23.2, yaw: 0, pitch: 0.03 });
  });

  // 4. Fully textured supermarket interior
  await shot('04-supermarket-interior.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: 0, z: 16.0, yaw: 0, pitch: 0.03 });
  });

  // 5. Biscuit and snack shelves (Aisle 4: x=12, z=-12)
  await shot('05-biscuit-snack-shelves.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: 11.2, z: -9.5, yaw: -0.25, pitch: -0.05 });
  });

  // 6. Fresh produce department (Aisle 1: x=-12, z=-12)
  await shot('06-fresh-produce-department.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: -11.5, z: -9.3, yaw: 0.25, pitch: -0.08 });
  });

  // Open a real second browser context for live multiplayer customer avatar verification
  const peerCtx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const peerPage = await peerCtx.newPage();
  await peerPage.goto(base, { waitUntil: 'domcontentloaded' });
  await peerPage.waitForFunction(() => window.marketwalkWorld && window.marketwalkWorld.assetsReady === true, undefined, { timeout: 90000 });
  await peerPage.locator('#enter').click();
  await peerPage.evaluate(() => {
    Object.assign(window.marketwalkWorld.pos, { x: -1.2, z: 8.5, yaw: 0.3, pitch: 0 });
  });
  await page.waitForFunction(() => window.marketwalkWorld.peers.length > 0, undefined, { timeout: 20000 });
  results.passed.push('Live 2-browser multiplayer presence synchronization verified');

  // 7. Realistic human customers (showing live peer + NPC shoppers in open aisle)
  await shot('07-human-customers.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first'; w.trolley = false;
    Object.assign(w.pos, { x: 0.4, z: 13.0, yaw: 0.25, pitch: -0.05 });
  });

  // Take trolley at designated return station & pick 3 real items
  await page.evaluate(() => {
    Object.assign(window.marketwalkWorld.pos, { x: -5.7, z: 17.0, yaw: 0, pitch: 0 });
  });
  await page.locator('#take-trolley').click();
  await page.waitForFunction(() => window.marketwalkWorld.trolley === true, undefined, { timeout: 10000 });
  results.passed.push('Trolley collected at designated station');

  // Test trolley exit restriction across multiple yaws/directions
  for (const [yaw, key] of [[0, 's'], [Math.PI, 'w'], [Math.PI / 2, 'a']]) {
    await page.evaluate((y) => Object.assign(window.marketwalkWorld.pos, { x: 0, z: 18.85, yaw: y, pitch: 0 }), yaw);
    await page.keyboard.down(key);
    await page.waitForTimeout(700);
    await page.keyboard.up(key);
    const zAfter = await page.evaluate(() => window.marketwalkWorld.pos.z);
    if (zAfter > 19.05) throw new Error(`Trolley restriction bypassed at yaw=${yaw}: z=${zAfter}`);
  }
  results.passed.push('Trolley exit restriction held across all movement directions in live browser');

  // Add 3 products via Search + Pick
  for (const q of ['Whole Milk', 'Potato Chips', 'Butter Cookies']) {
    await page.locator('#search').fill(q);
    await page.locator('.result').first().click();
    await page.locator('[data-action=pick]').click();
  }
  const cartTxt = await page.locator('#cart-count').innerText();
  if (cartTxt !== '3') throw new Error(`Expected 3 items in cart, got ${cartTxt}`);
  results.passed.push('Added 3 products via search & product inspector');

  // 8. First-person trolley perspective
  await shot('08-first-person-trolley.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first';
    Object.assign(w.pos, { x: 0, z: 6.5, yaw: 0, pitch: 0.05 });
  });

  // 9. Third-person trolley perspective
  await shot('09-third-person-trolley.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'third';
    Object.assign(w.pos, { x: -0.4, z: 8.5, yaw: 0, pitch: 0 });
  });

  // Head to checkout and start manual billing
  await page.evaluate(() => {
    const w = window.marketwalkWorld;
    w.mode = 'first';
    Object.assign(w.pos, { x: 6.0, z: 15.0, yaw: Math.PI, pitch: -0.1 });
  });
  await page.locator('#checkout-short').click();
  await page.waitForSelector('#finish-billing', { timeout: 25000 });

  // Verify zero backdrop blur & hidden overlay
  const sharpCheck = await page.evaluate(() => {
    const ov = document.querySelector('#overlay');
    const st = getComputedStyle(ov);
    return { hidden: ov.hidden, display: st.display, backdrop: st.backdropFilter };
  });
  if (!sharpCheck.hidden || sharpCheck.display !== 'none' || sharpCheck.backdrop !== 'none') {
    throw new Error(`Checkout blur/overlay check failed: ${JSON.stringify(sharpCheck)}`);
  }
  results.passed.push('Checkout HUD verified crystal sharp (overlay hidden, backdropFilter=none)');

  // 10. Manual product unloading (Whole Milk travelling onto conveyor belt)
  await page.locator('.unload').first().click();
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(OUT, '10-manual-unloading.png'), animations: 'disabled', timeout: 60000 });
  console.log('Captured 10-manual-unloading.png');

  // 11. Cashier scanning products (Potato Chips held by cashier at glowing laser scanner)
  await page.waitForFunction(() => !document.querySelectorAll('.unload')[1]?.disabled, undefined, { timeout: 8000 });
  await page.locator('.unload').nth(1).click();
  await page.waitForTimeout(820);
  await page.screenshot({ path: path.join(OUT, '11-cashier-scanning.png'), animations: 'disabled', timeout: 60000 });
  console.log('Captured 11-cashier-scanning.png');

  // 12. Shopping bag packing (Butter Cookies packed into HyperMart kraft bag)
  await page.waitForFunction(() => !document.querySelectorAll('.unload')[2]?.disabled, undefined, { timeout: 8000 });
  await page.locator('.unload').nth(2).click();
  await page.waitForTimeout(1280);
  await page.screenshot({ path: path.join(OUT, '12-shopping-bag-packing.png'), animations: 'disabled', timeout: 60000 });
  console.log('Captured 12-shopping-bag-packing.png');

  // Finish & place pickup order
  await page.waitForFunction(() => !document.querySelector('#finish-billing').disabled, undefined, { timeout: 15000 });
  await page.locator('#finish-billing').click();
  await page.locator('#register-toggle').click();
  await page.locator('[name=name]').fill('V4 Browser Tester');
  await page.locator('[name=email]').fill(`v4-${Date.now()}@example.test`);
  await page.locator('[name=password]').fill('testpass123');
  await page.locator('#login-submit').click();
  await page.waitForSelector('#checkout-form', { timeout: 10000 });
  await page.locator('[value=pickup]').check();
  await page.locator('#place-order').click();
  await page.waitForSelector('text=Order placed!', { timeout: 10000 });
  results.passed.push('Completed end-to-end manual scan + assisted scan + order placement');
  await page.locator('[data-action=close]').last().click();

  // 13. Trolley return station & return trolley (facing trolley return bay, wood-slat wall & exit)
  await shot('13-trolley-return-station.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first';
    Object.assign(w.pos, { x: -2.4, z: 15.2, yaw: 2.35, pitch: -0.02 });
  });
  await page.evaluate(() => Object.assign(window.marketwalkWorld.pos, { x: -5.7, z: 17.0, yaw: 0, pitch: 0 }));
  await page.locator('#take-trolley').click();
  await page.waitForFunction(() => window.marketwalkWorld.trolley === false, undefined, { timeout: 10000 });
  results.passed.push('Returned trolley at designated station');

  // 14. Nighttime supermarket exit (walking outside without trolley)
  await shot('14-nighttime-exit.png', () => {
    const w = window.marketwalkWorld;
    w.mode = 'first';
    Object.assign(w.pos, { x: 0.2, z: 18.2, yaw: Math.PI, pitch: 0.02 });
  });

  // Graphics quality benchmarks
  for (const q of ['performance', 'balanced', 'high', 'ultra', 'extreme', 'cinematic']) {
    await page.evaluate((preset) => { window.marketwalkWorld.quality = preset; }, q);
    await page.waitForTimeout(600);
    const fps = await page.evaluate(() => Math.round(window.marketwalkWorld.fps));
    results.benchmarks[q] = fps;
  }

  await peerCtx.close();
  await browser.close();
} catch (err) {
  results.failed.push(err.message);
  console.error('BROWSER TEST FAILURE:', err);
} finally {
  serverProc.kill();
  rmSync(tmpDir, { recursive: true, force: true });
}

fs.writeFileSync(path.join(ROOT, 'docs', 'browser-test-v4.json'), JSON.stringify(results, null, 2));
console.log('Browser Test Results:', JSON.stringify(results, null, 2));
if (results.failed.length || results.pageErrors.length) process.exit(1);
