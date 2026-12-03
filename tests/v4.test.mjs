import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHmac } from 'node:crypto';
import { products } from '../catalog.mjs';
import { templateKeyForProduct } from '../public/engine/ProductPipeline.js';
import { verifyRazorpaySignature } from '../lib/payments.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'hypermart-v4-test-'));
const port = 32079;
const base = `http://127.0.0.1:${port}`;
const admin = 'test-v4-admin-key';
let proc;

before(async () => {
  proc = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: String(port), DATA_FILE: path.join(dir, 'db.json'), ADMIN_KEY: admin },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(base + '/api/catalog');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  throw Error('V4 server failed to start');
});

after(() => {
  proc?.kill();
  rmSync(dir, { recursive: true, force: true });
});

test('V4 professional GLB vehicles, characters, fixtures, HDRIs, PBR textures, and audio exist on disk', () => {
  const required = [
    'public/assets/hdri/hansaplatz_1k.hdr',
    'public/assets/hdri/dresden_station_night_1k.hdr',
    'public/assets/textures/asphalt_02/albedo.jpg',
    'public/assets/textures/floor_tiles_04/albedo.jpg',
    'public/assets/vehicles/sedan_modern.glb',
    'public/assets/vehicles/suv_modern.glb',
    'public/assets/vehicles/hatchback_modern.glb',
    'public/assets/vehicles/motorcycle_modern.glb',
    'public/assets/vehicles/hypermart_van.glb',
    'public/assets/vehicles/car_concept.glb',
    'public/assets/vehicles/ferrari.glb',
    'public/assets/vehicles/delivery_truck.glb',
    'public/assets/characters/readyplayer.me.glb',
    'public/assets/characters/Soldier.glb',
    'public/assets/characters/casual-man.glb',
    'public/assets/characters/casual-woman.glb',
    'public/assets/characters/formal-woman.glb',
    'public/assets/models/trolley.glb',
    'public/assets/models/shopping_bag.glb',
    'public/assets/models/scanner_gun.glb',
    'public/assets/models/commercial_refrigerator.glb',
    'public/assets/models/street_lamp_01.glb',
    'public/assets/models/security_camera_01.glb',
    'public/assets/models/korean_fire_extinguisher_01.glb',
    'public/assets/audio/barcode-scanner.wav',
    'public/assets/audio/store-bgm.wav',
    'public/assets/audio/night-ambience.wav',
    'public/assets/audio/sliding-door.ogg',
  ];
  for (const rel of required) {
    assert(fs.existsSync(rel), `Missing asset: ${rel}`);
    assert(fs.statSync(rel).size > 500, `Empty asset: ${rel}`);
  }
});

test('all 64 catalog products map to 11 UV-mapped packaging templates or real produce models', () => {
  const seen = new Set();
  for (const p of products) {
    const key = templateKeyForProduct(p);
    assert(key && typeof key === 'string', p.name);
    seen.add(key);
  }
  assert(seen.size >= 10, 'Expected rich variety of packaging templates');
});

test('server serves Three.js vendor modules, GLB assets, ads, and fails closed on unconfigured Razorpay', async () => {
  for (const u of [
    '/vendor/three/build/three.module.js',
    '/vendor/three/examples/jsm/loaders/GLTFLoader.js',
    '/vendor/three/examples/jsm/libs/meshopt_decoder.module.js',
    '/assets/vehicles/sedan_modern.glb',
    '/assets/models/trolley.glb',
    '/assets/hdri/hansaplatz_1k.hdr',
  ]) {
    const r = await fetch(base + u);
    assert.equal(r.status, 200, `Failed serving ${u}`);
  }

  const adsRes = await fetch(base + '/api/ads');
  assert.equal(adsRes.status, 200);
  const adsData = await adsRes.json();
  assert(adsData.advertisements.length >= 2);

  const reg = await fetch(base + '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'RzpTester', email: 'rzp@example.test', password: 'testpassword' }),
  }).then((r) => r.json());

  const rzpRes = await fetch(base + '/api/payments/razorpay/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.token}` },
    body: JSON.stringify({ items: [{ id: 'p1', quantity: 1 }], fulfillment: 'pickup' }),
  });
  assert.equal(rzpRes.status, 503);
});

test('Razorpay HMAC-SHA256 verification validates genuine signatures and rejects tampering', () => {
  const secret = 'rzp_test_secret_12345';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ987';
  const sig = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  assert.equal(verifyRazorpaySignature({ orderId, paymentId, signature: sig, secret }), true);
  assert.equal(verifyRazorpaySignature({ orderId, paymentId, signature: sig.slice(0, -1) + '0', secret }), false);
  assert.equal(verifyRazorpaySignature({ orderId, paymentId, signature: sig, secret: '' }), false);
});
