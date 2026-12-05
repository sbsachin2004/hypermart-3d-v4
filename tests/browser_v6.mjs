import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4166;
const URL = `http://127.0.0.1:${PORT}`;
const CHROME_EXE = 'C:\\Users\\sachin\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe';
const SHOT_DIR = path.resolve('docs/screenshots-v6');
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(`${URL}/api/version`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server failed to start in time');
}

async function main() {
  const srv = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'ignore',
  });

  const consoleErrors = [];
  const consoleWarnings = [];
  const httpFailures = [];
  const pageErrors = [];
  const shots = [];

  let browser;
  try {
    await waitForServer();
    const launchOpts = { headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
    if (fs.existsSync(CHROME_EXE)) launchOpts.executablePath = CHROME_EXE;

    browser = await chromium.launch(launchOpts);
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();

    // Second independent multiplayer session context
    const contextB = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pageB = await contextB.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') { consoleErrors.push(msg.text()); console.error('[ERR]', msg.text()); }
      if (msg.type() === 'warning' && /PCFSoftShadowMap|deprecated|THREE\./i.test(msg.text())) {
        consoleWarnings.push(msg.text());
        console.warn('[WARN]', msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        httpFailures.push(`${res.status()} ${res.url()}`);
        console.error('[HTTP]', res.status(), res.url());
      }
    });
    page.on('pageerror', (err) => { pageErrors.push(String(err)); console.error('[PAGEERR]', err); });

    const t0 = Date.now();
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__world?.running && window.__world?.characters?.ready && window.__world?.env), undefined, { timeout: 60000 });
    await page.evaluate(() => window.__world.setQuality('balanced', false));
    const startupMs = Date.now() - t0;

    // Connect peer B inside Floor 1 Plaza cleanly (lightweight Eco mode in background tab)
    await pageB.addInitScript(() => localStorage.setItem('hm_quality', 'performance'));
    await pageB.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await pageB.waitForFunction(() => Boolean(window.__world?.running), undefined, { timeout: 60000 });
    await pageB.evaluate(() => {
      window.__world.pos.x = 1.6;
      window.__world.pos.z = 16.5;
      return window.__pushPresence();
    });
    await page.evaluate(() => window.__pushPresence());
    await page.waitForFunction(() => (window.__world.characters?.peerActors?.size || 0) >= 1, undefined, { timeout: 20000 });
    const peerCount = await page.evaluate(() => window.__world.characters?.peerActors?.size || 0);
    assert(peerCount >= 1, `Expected live multiplayer peer avatar on Floor 1 (got ${peerCount})`);

    await page.click('#enter');
    await page.waitForTimeout(300);

    // Sign in / quick register authenticated shopper account so COD checkout executes end-to-end
    await page.click('#account');
    await page.waitForTimeout(150);
    await page.fill('#l-email', `v6e2e_${Date.now()}@hypermart.in`);
    await page.click('#l-reg');
    await page.waitForTimeout(450);

    const snap = async (file, note) => {
      await page.screenshot({ path: path.join(SHOT_DIR, file), fullPage: false });
      shots.push({ file, note });
    };
    const setPose = async (x, y, z, yaw = 0, pitch = -0.02, floor = 1) => {
      await page.evaluate(({ x, y, z, yaw, pitch, floor }) => {
        const w = window.__world;
        w.pos.x = x; w.pos.y = y; w.pos.z = z; w.pos.yaw = yaw; w.pos.pitch = pitch; w.pos.floor = floor;
        w.pos.inStairs = false;
        w.env?.setActiveFloor?.(floor, true);
        w.onFloorChange?.(floor);
      }, { x, y, z, yaw, pitch, floor });
      await page.waitForTimeout(450);
    };

    // 1. Exterior Road & Vehicles
    await setPose(-6, 0, 29.0, Math.PI * 0.88, -0.04, 1);
    await page.waitForTimeout(500);
    await snap('01-night-road.png', 'V4 Wet-Puddle Reflective Night Road & Lit Skyline');

    await setPose(2, 0, 30.0, Math.PI * 0.96, -0.04, 1);
    await snap('02-vehicles-traffic.png', 'Indian Hatchbacks, SUVs, Auto-Rickshaws & Scooters w/ Riders');

    // 2. Mall Exterior & Automatic Glass Entrance
    await setPose(0, 0, 32.0, 0, 0.06, 1);
    await snap('03-mall-exterior.png', 'V4 Architectural Facade, Canopy, Ad Lightboxes & Upper Mall Floors');

    await setPose(0, 0, 22.8, 0, 0.0, 1);
    await snap('04-glass-entrance.png', 'Sliding Automatic Glass Doors Opening Into Illuminated Interior');

    // 3. Floor 1 Supermarket Interior, Biscuits, Indian Packaging & Produce
    await setPose(0, 0, 17.5, 0, -0.04, 1);
    await snap('05-supermarket-interior.png', 'Floor 1 Ceiling Luminaires, Walnut Slat Wall & Stocked Aisles');

    await setPose(11.0, 0, -9.9, 0, -0.08, 1); // facing Aisle 4 Snacks & Biscuits (Britannia/Parle/Haldiram)
    await snap('06-biscuit-shelves.png', 'Biscuits & Snacks Shelves With 18 Sculpted Packages Per SKU');

    await setPose(-12.0, 0, 6.2, 0, -0.06, 1); // facing Aisle 9 Spices (Aachi/Sakthi/Everest/Tata)
    await snap('07-indian-packaging.png', 'Indian Spices & Masalas Bilingual Signage & Packaging');

    await setPose(-12.0, 0, -9.6, 0, -0.10, 1); // facing Aisle 1 Walnut Fresh Produce Island
    await snap('08-fresh-produce.png', 'Fresh Produce Walnut Island With 3D Apples, Bananas & Avocados');

    // 4. Trolley Collection, Hands & Physical Basket Contents (Add 3 -> Verify 3 -> Remove 1 -> Verify 2)
    await setPose(-5.7, 0, 17.0, 0, -0.18, 1);
    await page.click('#take-trolley');
    await page.waitForTimeout(350);
    await snap('09-first-person-trolley.png', 'V4 Realistic Sleeves, Wristwatch & Hands Gripping Trolley');

    // Add Milk Bikis (p13), Aavin Milk (p9), Gold Winner Oil (p29) via Shelf/Catalog Interaction
    await page.evaluate(() => {
      const pick = (id) => {
        const p = window.__world.allCatalogProducts.find((x) => x.id === id);
        window.__world.onPickProduct(p);
      };
      pick('p13'); pick('p9'); pick('p29');
    });
    await page.waitForTimeout(700);
    const basketCount3 = await page.evaluate(() => window.__world.trolleyItemsGrp.children.length);
    assert.equal(basketCount3, 3, `Expected 3 physical 3D items in trolley basket, got ${basketCount3}`);
    await snap('10-trolley-selected-products.png', 'Physical 3D Milk Bikis, Aavin Milk & Gold Winner Inside Trolley Basket');

    // Remove 1 item via Cart Drawer & confirm physical mesh count drops 3 -> 2
    await page.click('#cart-button');
    await page.waitForTimeout(200);
    await page.locator('[data-rem="2"]').click();
    await page.click('#d-close');
    await page.waitForTimeout(350);
    const basketCount2 = await page.evaluate(() => window.__world.trolleyItemsGrp.children.length);
    assert.equal(basketCount2, 2, `Expected 2 physical items remaining after removal, got ${basketCount2}`);

    // Re-add p29 for 3-item checkout test & verify Third-Person Avatar
    await page.evaluate(() => window.__world.onPickProduct(window.__world.allCatalogProducts.find((x) => x.id === 'p29')));
    await page.keyboard.press('KeyV'); // Third-Person Mode
    await setPose(0, 0, 8.0, 0, -0.12, 1);
    await snap('11-third-person-character.png', 'Third-Person Mixamo Shopper Pushing Trolley With Products');
    await page.keyboard.press('KeyV'); // Back to First-Person

    // 5. Escalator block w/ trolley + Lift Travel to Floor 2 & Floor 3 + Staircase view
    await setPose(-4.0, 0, -14.1, 0, -0.04, 1);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(550);
    await page.keyboard.up('KeyW');
    await snap('20-escalators.png', 'Animated Escalators Blocking Trolley With Lift Safety Prompt');

    await setPose(-10.5, 0, -15.2, Math.PI, -0.04, 1);
    await page.evaluate(() => window.__world.callLift('lift-west', 2));
    await page.waitForFunction(() => window.__world.pos.floor === 2 && window.__world.pos.y >= 5.4, undefined, { timeout: 45000 });
    await page.waitForTimeout(400);
    const f2Basket = await page.evaluate(() => window.__world.trolleyItemsGrp.children.length);
    assert.equal(f2Basket, 3, 'Trolley items must remain visible across Floor 1 -> Floor 2 lift transition');
    await snap('19-elevators.png', 'West Panoramic Glass Lift on Floor 2 Retaining Trolley Contents');

    await setPose(-12.5, 5.5, -6.5, Math.PI * 0.35, -0.08, 2);
    await snap('15-floor2-fashion-showroom.png', 'Floor 2 Fashion Showrooms: Hanging Shirts, Saree Tables, Footwear & Mannequins');

    await setPose(-12.2, 11.0, -4.5, Math.PI * 0.42, -0.08, 3);
    await snap('16-floor3-electronics-showroom.png', 'Floor 3 TechZone Open Laptops, Smartphones, 4K OLED TVs & Appliances');

    await setPose(11.5, 11.0, -3.5, -Math.PI * 0.5, -0.08, 3);
    await snap('17-food-court.png', 'Floor 3 Dakshin Food Court Dining Sets With Food Trays, Menu & Staff');

    await setPose(10.0, 11.0, 11.2, -Math.PI * 0.45, -0.04, 3);
    await snap('18-cinema-lobby.png', 'Floor 3 CinePlex Multiplex Velvet Lounge, Stanchions, Posters & Arcade');

    await setPose(-16.2, 5.5, -18.2, 0, -0.05, 2);
    await snap('21-staircases.png', 'Grand Switchback Staircase With Handrails & Nose Trim');

    // 6. Physical 3D Checkout Unloading -> Cashier Scanner -> Bag Packing -> Order Completion
    await setPose(5.6, 0, 15.6, Math.PI, -0.10, 1);
    await page.click('#checkout-short');
    await page.waitForTimeout(450);

    await page.locator('[data-unload="p13"]').click();
    await page.waitForTimeout(320); // mid-conveyor unload moment
    await snap('12-manual-unloading.png', 'Manual Billing: Product Unloaded From Trolley Onto Conveyor');
    await page.waitForTimeout(450); // mid-laser scan moment
    await snap('13-cashier-scanning.png', 'Mixamo Cashier Scanning Product Under Red Laser With Live POS Update');
    await page.waitForTimeout(800);

    await page.click('#b-assist');
    await page.waitForFunction(() => document.querySelector('#b-review') && !document.querySelector('#b-review').disabled, undefined, { timeout: 15000 });
    await page.waitForFunction(() => {
      const btn = document.querySelector('#b-assist');
      return btn && btn.disabled && !window.__world?.scan;
    }, undefined, { timeout: 15000 });
    await snap('14-shopping-bag-packing.png', 'All Items Packed Into Kraft Shopping Bag Ready For Final Bill');

    await page.click('#b-review');
    await page.waitForTimeout(250);
    await page.click('#b-pay-cod');
    await page.waitForTimeout(450);

    // 7. Return Trolley & Exit Through Sliding Doors
    await setPose(-5.7, 0, 17.0, 0, -0.06, 1);
    await page.click('#take-trolley');
    await page.evaluate(() => window.__pushPresence(true));
    await page.waitForTimeout(350);
    await setPose(0, 0, 21.8, 0, 0.02, 1);
    await snap('22-nighttime-mall-exit.png', 'Exited Mall Safely After Returning Trolley');

    // 8. Real Performance Benchmarks (Eco, Balanced, High)
    const benchmarks = {};
    await setPose(0, 0, 8.0, 0, -0.04, 1);
    for (const preset of ['performance', 'balanced', 'high']) {
      await page.evaluate((p) => window.__world.setQuality(p, false), preset);
      await page.waitForTimeout(1400);
      benchmarks[preset] = await page.evaluate(() => ({ ...window.__world.perfStats }));
    }

    const report = {
      timestamp: new Date().toISOString(),
      environment: 'Headless Chromium 1366x768 (SwiftShader software rasterizer)',
      startupMs,
      peerCountObserved: peerCount,
      trolleyBasketVerified: { afterAdd: basketCount3, afterRemove: basketCount2, floor2Preserved: f2Basket },
      consoleErrors,
      consoleWarnings,
      httpFailures,
      pageErrors,
      screenshotsCaptured: shots.length,
      shots,
      benchmarks,
    };
    fs.writeFileSync(path.resolve('docs/browser-test-v6.json'), JSON.stringify(report, null, 2));

    assert.equal(httpFailures.length, 0, `HTTP failures: ${httpFailures.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(consoleWarnings.length, 0, `Three.js deprecation warnings: ${consoleWarnings.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);

    console.log('V6 Browser E2E Verification Passed!', { startupMs, peerCount, shots: shots.length, benchmarks });
  } finally {
    await browser?.close?.().catch(() => {});
    srv?.kill?.();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
