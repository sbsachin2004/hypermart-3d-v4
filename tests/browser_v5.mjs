import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4155;
const URL = `http://127.0.0.1:${PORT}`;
const CHROME_EXE = 'C:\\Users\\sachin\\AppData\\Local\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe';
const SHOT_DIR = path.resolve('docs/screenshots-v5');
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function waitForServer(timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${URL}/api/catalog`);
      if (r.ok) return;
    } catch {}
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
  const pageErrors = [];
  const shots = [];

  let browser;
  try {
    await waitForServer();
    const launchOpts = {
      headless: true,
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    };
    if (fs.existsSync(CHROME_EXE)) launchOpts.executablePath = CHROME_EXE;

    browser = await chromium.launch(launchOpts);
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();

    const httpFailures = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
        console.error('[BROWSER CONSOLE ERR]', msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        httpFailures.push(`${res.status()} ${res.url()}`);
        console.error('[HTTP FAIL]', res.status(), res.url());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
      console.error('[PAGE ERROR]', err);
    });

    const t0 = Date.now();
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__world && window.__world.running && window.__world.env), undefined, { timeout: 60000 });
    await page.evaluate(() => window.__world.setQuality('balanced', false));
    const startupMs = Date.now() - t0;

    // Give initial scene 800ms to render clean first frame
    await page.waitForTimeout(800);
    const snap = async (filename, note) => {
      const p = path.join(SHOT_DIR, filename);
      await page.screenshot({ path: p, fullPage: false });
      shots.push({ file: filename, note });
    };

    const setPose = async (x, y, z, yaw = 0, pitch = -0.04, floor = 1) => {
      await page.evaluate(({ x, y, z, yaw, pitch, floor }) => {
        const w = window.__world;
        w.pos.x = x;
        w.pos.y = y;
        w.pos.z = z;
        w.pos.yaw = yaw;
        w.pos.pitch = pitch;
        w.pos.floor = floor;
        w.pos.inStairs = false;
        w.env?.setActiveFloor?.(floor, true);
        w.onFloorChange?.(floor);
      }, { x, y, z, yaw, pitch, floor });
      await page.waitForTimeout(450);
    };

    await snap('01-welcome-screen.png', 'V5 Welcome Overlay & Initial Mall Scene');
    await page.click('#enter');
    await page.waitForTimeout(400);

    // Exterior checks
    await setPose(0, 0, 33.5, 0, 0.08, 1);
    await snap('02-exterior-mall-facade.png', 'Exterior Mall Facade, Canopy & Sliding Glass Doors');

    await setPose(-6, 0, 29.0, Math.PI * 0.88, -0.05, 1);
    await page.waitForTimeout(600);
    await snap('03-exterior-indian-traffic.png', 'Nighttime 320m Indian Commercial Avenue & Left-Hand Traffic');

    await setPose(-13.5, 0, 26.8, Math.PI * 0.28, -0.02, 1);
    await snap('04-exterior-plants-bus-stop.png', 'MTC Bus Stop, Auto Stand & Palm Trees Grounded in Stone Pits');

    // Floor 1 Indian Hypermarket
    await setPose(0, 0, 17.5, 0, -0.04, 1);
    await snap('05-floor1-groceries-overview.png', 'Floor 1 Hypermarket Neutral Lighting Overview (Zero Flicker)');

    await setPose(-4, 0, -1.6, 0, -0.05, 1);
    await snap('06-floor1-indian-brands.png', 'Floor 1 Indian Products & EN Aisle Signage');

    // Switch language to Tamil
    await page.selectOption('#lang-select', 'ta');
    await page.waitForTimeout(400);
    await snap('07-floor1-tamil-signage.png', 'Tamil Bilingual HUD & 3D Aisle Signage');
    await page.selectOption('#lang-select', 'en');
    await page.waitForTimeout(300);

    // Trolley collection, rigid hands, exit block & escalator block
    await setPose(-5.7, 0, 17.0, 0, -0.18, 1);
    await page.click('#take-trolley');
    await page.waitForTimeout(350);
    const trolleyOn = await page.evaluate(() => window.__world.hasTrolley);
    assert.equal(trolleyOn, true, 'Trolley should be collected at station');
    await snap('08-floor1-trolley-hands.png', 'Rigid Trolley Pushing Pose & Handlebar Grip');

    // Attempt trolley exit beyond TROLLEY_LIMIT (19.05) -> must clamp & warn
    await setPose(0, 0, 18.8, Math.PI, -0.02, 1);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    const clampedZ = await page.evaluate(() => window.__world.pos.z);
    assert(clampedZ <= 19.1, `Trolley must not exit beyond entrance (z=${clampedZ})`);
    await snap('09-floor1-trolley-exit-blocked.png', 'Trolley Exit Blocked at Entrance Doors');

    // Attempt escalator with trolley -> must block & show safety lift message
    await setPose(-4.0, 0, -14.1, 0, -0.04, 1);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyW');
    const escNotice = await page.locator('#toast').textContent();
    assert(escNotice.includes('lift') || escNotice.includes('Trolley'), `Expected lift notice, got: ${escNotice}`);
    await snap('10-floor1-trolley-escalator-blocked.png', 'Trolley Blocked at Escalator With Safety Lift Prompt');

    // Atrium view & Glass Lift Travel (Floor 1 -> Floor 2 with Trolley!)
    await setPose(0, 0, -10.5, 0, 0.08, 1);
    await snap('11-atrium-lifts-escalators-stairs.png', 'Triple-Height Atrium: Glass Lifts, Escalators & Switchback Stairs');

    const tfStart = Date.now();
    await setPose(-10.5, 0, -15.2, Math.PI, -0.04, 1);
    await page.evaluate(() => window.__world.callLift('lift-west', 2));
    await page.waitForFunction(() => window.__world.pos.floor === 2 && window.__world.pos.y >= 5.4, undefined, { timeout: 15000 });
    const floorTransitionMs = Date.now() - tfStart;
    await page.evaluate(() => { window.__world.onInteract({ type: 'lift-panel', liftId: 'lift-west', currentFloor: 2 }); });
    await page.waitForTimeout(300);
    await snap('12-lift-panel-travel.png', 'Inside West Glass Lift on Floor 2 With Floor Panel & Trolley');
    await page.click('#lp-close');

    // Floor 2 Fashion Showrooms, Potted Plants, Variants & Trial Rooms
    await setPose(-10.5, 5.5, 11.5, Math.PI * 0.85, -0.08, 2);
    await snap('13-floor2-fashion-overview.png', 'Floor 2 Fashion Atrium & Showroom Balcony View');

    await setPose(-10.5, 5.5, -5.5, Math.PI * 0.35, -0.06, 2);
    await snap('14-floor2-clothing-racks-mannequins.png', 'Floor 2 Clothing Racks, Mannequins & Ceramic Potted Plants');

    await page.evaluate(() => {
      const f2Item = window.__world.catalog.mallProducts.find((p) => p.floor === 2);
      window.__world.onInteract({ type: 'product', product: f2Item });
    });
    await page.waitForTimeout(300);
    await snap('15-floor2-product-variants.png', 'Floor 2 Fashion Size & Color Picker Modal');
    await page.click('#m-add');

    await setPose(-16.5, 5.5, 15.0, Math.PI * 0.5, -0.02, 2);
    await snap('16-floor2-trial-rooms.png', 'Floor 2 Trial Rooms & Full-Length Mirror');

    // Return trolley properly at Floor 1 Trolley Return Station before taking stairs/escalators
    await setPose(-5.7, 0, 17.0, 0, -0.05, 1);
    await page.click('#take-trolley');
    await page.waitForTimeout(300);
    await setPose(-16.2, 5.5, -18.5, 0, -0.04, 2);
    await snap('17-staircase-walk-f2-f3.png', 'Grand Switchback Staircase Flight (Floor 2 -> Floor 3)');

    // Floor 3 TechZone, HomePlus, Dakshin Food Court, CinePlex & Arcade
    await setPose(-12.0, 11.0, -3.5, Math.PI * 0.5, -0.05, 3);
    await snap('18-floor3-techzone-electronics.png', 'Floor 3 TechZone Electronics & 4K OLED Display');

    await setPose(-14.0, 11.0, 8.0, Math.PI * 0.5, -0.04, 3);
    await snap('19-floor3-appliances.png', 'Floor 3 HomePlus Smart Appliances');

    await setPose(11.0, 11.0, -5.0, -Math.PI * 0.5, -0.04, 3);
    await snap('20-floor3-foodcourt.png', 'Floor 3 Dakshin Food Court & Filter Coffee Lounge');

    await setPose(11.0, 11.0, 12.5, -Math.PI * 0.4, -0.02, 3);
    await snap('21-floor3-cineplex-arcade.png', 'Floor 3 CinePlex Multiplex & Arcade Zone');

    // UI Modals & Crisp Billing Test
    await page.click('#directory-btn');
    await page.waitForTimeout(250);
    await snap('22-mall-directory-modal.png', '3-Floor Mall Directory Modal');
    await page.click('#dir-close');

    await page.click('#settings');
    await page.waitForTimeout(250);
    await snap('23-graphics-presets-eco.png', 'Graphics Settings Modal (Eco to Cinematic 8K + Auto Perf)');
    await page.click('#s-close');

    await page.click('#checkout-short');
    await page.waitForTimeout(350);
    const billingBlurCheck = await page.evaluate(() => document.body.classList.contains('billing-active'));
    assert.equal(billingBlurCheck, true, 'billing-active class must keep checkout crisp');
    await snap('24-checkout-crisp-billing.png', 'Crisp Zero-Blur Checkout & Barcode Scan Modal');
    await page.click('#b-scan-all');
    await page.click('#b-close');

    // Measure live FPS / frame times / draw calls / triangles across Eco, Balanced, High on Floor 1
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
      floorTransitionMs,
      consoleErrors,
      httpFailures,
      pageErrors,
      screenshotsCaptured: shots.length,
      shots,
      benchmarks,
    };
    fs.writeFileSync(path.resolve('docs/browser-test-v5.json'), JSON.stringify(report, null, 2));

    assert.equal(httpFailures.length, 0, `HTTP failures: ${httpFailures.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    console.log('Playwright V5 browser verification passed!', { startupMs, floorTransitionMs, shots: shots.length, benchmarks });
  } finally {
    await browser?.close?.().catch(() => {});
    srv?.kill?.();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
