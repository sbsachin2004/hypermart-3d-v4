import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { CHECKOUT_STATES, ITEM_STATES, World } from '../public/world.js';
import { products, sections, mallProducts, mallSections } from '../catalog.mjs';

test('V6 removes deprecated PCFSoftShadowMap and uses PCFShadowMap cleanly', () => {
  const rp = fs.readFileSync('public/engine/RendererPipeline.js', 'utf8');
  assert(!rp.includes('PCFSoftShadowMap'), 'PCFSoftShadowMap must be replaced with PCFShadowMap');
  assert(rp.includes('PCFShadowMap'));
});

test('V6 exposes explicit checkout state machine enums and cart->trolley 3D sync', () => {
  assert.equal(CHECKOUT_STATES.IDLE, 'IDLE');
  assert.equal(CHECKOUT_STATES.COUNTER_ASSIGNED, 'COUNTER_ASSIGNED');
  assert.equal(CHECKOUT_STATES.COMPLETED, 'COMPLETED');
  assert.equal(ITEM_STATES.IN_TROLLEY, 'IN_TROLLEY');
  assert.equal(ITEM_STATES.ON_CONVEYOR, 'ON_CONVEYOR');
  assert.equal(ITEM_STATES.WITH_CASHIER, 'WITH_CASHIER');
  assert.equal(ITEM_STATES.PACKED, 'PACKED');

  const w = new World(null, { products, sections, mallProducts, mallSections });
  w.setCart([{ id: 'p1', quantity: 2 }, { id: 'p13', quantity: 1 }]);
  assert.equal(w.cart.p1, 2);
  assert.equal(w.cart.p13, 1);
  w.setCart([{ id: 'p1', quantity: 1 }]);
  assert.equal(w.cart.p1, 1);
  assert.equal(w.cart.p13, undefined);
});

test('V6 Floor 2/3 detailed showroom, electronics, food court & cinema GLBs exist', () => {
  for (const rel of [
    'public/assets/models/clothing_rack_detailed.glb',
    'public/assets/models/saree_folded_table.glb',
    'public/assets/models/footwear_rack.glb',
    'public/assets/models/electronics_table.glb',
    'public/assets/models/foodcourt_dining.glb',
    'public/assets/models/cinema_lounge.glb',
  ]) {
    assert(fs.existsSync(rel), `Missing V6 model: ${rel}`);
    assert(fs.statSync(rel).size > 5000, `Model too small: ${rel}`);
  }
});

test('V6 backend presence recovers valid trolleyPermit on restart and returns authoritative state on 409', async () => {
  const port = 4168;
  const url = `http://127.0.0.1:${port}`;
  let srv = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ADMIN_KEY: 'v6-test-secret-key' }, stdio: 'ignore' });
  const wait = async () => {
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(`${url}/api/version`); if (r.ok) return r.json(); } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('Server boot failed');
  };
  try {
    const ver = await wait();
    assert.equal(ver.buildVersion, '6.0.0');

    const pid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    // 1. Collect trolley legally at RETURN_STATION (-5.7, 17, floor 1) -> get signed permit
    const r1 = await fetch(`${url}/api/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: pid, seq: 1, x: -5.7, z: 17, yaw: 0, floor: 1, trolley: true }),
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert(j1.trolleyPermit, 'Expected signed trolleyPermit');

    // 2. Simulate server restart (wipe in-memory presence map) and reconnect cleanly with permit on Floor 2!
    srv.kill();
    await new Promise((r) => setTimeout(r, 250));
    srv = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ADMIN_KEY: 'v6-test-secret-key' }, stdio: 'ignore' });
    await wait();

    const r2 = await fetch(`${url}/api/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: pid, seq: 2, x: -12, z: 0, yaw: 0, floor: 2, trolley: true, trolleyPermit: j1.trolleyPermit }),
    });
    assert.equal(r2.status, 200);

    // 3. Attempting to leave exterior with trolley strictly fails 409 WITH authoritative recovery object
    const r3 = await fetch(`${url}/api/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: pid, seq: 3, x: 0, z: 25, yaw: 0, floor: 1, trolley: true }),
    });
    assert.equal(r3.status, 409);
    const j3 = await r3.json();
    assert.equal(j3.code, 'PRESENCE_CONFLICT');
    assert.equal(j3.authoritative.floor, 2);
    assert.equal(j3.authoritative.trolley, true);
  } finally {
    srv.kill();
  }
});
