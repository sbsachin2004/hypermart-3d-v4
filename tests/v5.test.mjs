import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { products, sections, mallProducts, mallSections } from '../catalog.mjs';
import {
  ELEVATORS,
  ESCALATORS,
  TROLLEY_TRANSPORT_NOTICE,
  floorY,
  isNonTrolleyTransport,
  trolleyAllowed,
  validatePresence,
  zoneAt,
} from '../public/zones.js';
import { PRESETS, settingsFor } from '../public/upgrade.js';
import { PhysicsWorld } from '../public/engine/PhysicsWorld.js';
import { ProductPipeline } from '../public/engine/ProductPipeline.js';

test('V5 catalog covers 3 floors with bilingual EN/TA/HI groceries, fashion, tech, food court & cinema', () => {
  assert.equal(sections.length, 16);
  assert.equal(products.length, 64);
  for (const s of sections) {
    assert(s.nameTa && s.nameTa.length > 0, `Missing Tamil section name: ${s.name}`);
    assert(s.nameHi && s.nameHi.length > 0, `Missing Hindi section name: ${s.name}`);
  }
  assert.equal(mallSections.length, 8);
  assert(mallProducts.some((p) => p.floor === 2 && Array.isArray(p.sizes) && Array.isArray(p.colors)));
  assert(mallProducts.some((p) => p.floor === 3 && p.demoOnly === true));
});

test('V5 vertical transport rules block trolleys on escalators/stairs while allowing glass lifts', () => {
  assert.equal(ELEVATORS.length, 2);
  assert.equal(ESCALATORS.length, 4);
  assert.equal(floorY(1), 0);
  assert.equal(floorY(2), 5.5);
  assert.equal(floorY(3), 11.0);

  // Inside Lift 1 on Floors 1, 2, 3 -> trolley allowed
  assert(trolleyAllowed(-10.5, -15.2, 1));
  assert(trolleyAllowed(-10.5, -15.2, 2));
  assert(trolleyAllowed(-10.5, -15.2, 3));

  // Escalator & Stair entries -> trolley forbidden with explicit safety notice
  assert(isNonTrolleyTransport(-4.0, -16.0));
  assert(isNonTrolleyTransport(-16.0, -17.0));
  assert(!trolleyAllowed(-4.0, -16.0, 1));
  assert(!trolleyAllowed(-16.0, -17.0, 2));
  assert.equal(
    validatePresence({ x: 0, z: 0, floor: 1, trolley: true }, { x: -4.0, z: -16.0, floor: 1, trolley: true }),
    TROLLEY_TRANSPORT_NOTICE
  );
  assert.equal(zoneAt(15, -4, 3), 'food-court');
});

test('V5 PhysicsWorld enforces floor collision, closed elevator doors, lift travel & escalator/stair elevation', () => {
  const pw = new PhysicsWorld();
  // Atrium void barrier on Floor 2 & 3 prevents walking off balcony into void
  assert(pw.blocked(0, 0, 0.4, 2));
  assert(pw.blocked(0, 0, 0.4, 3));
  assert(!pw.blocked(-13.0, -4.0, 0.4, 2)); // open shopping aisle on Floor 2
  assert(!pw.blocked(13.0, 2.0, 0.4, 3));  // open promenade on Floor 3

  // Closed elevator doors block shaft entry until lift arrives and opens
  assert(pw.blocked(-10.5, -14.0, 0.4, 2));
  pw.callElevator('lift-west', 2);
  const player = { x: -10.5, y: 0, z: -15.2, floor: 2, inStairs: false, stairBaseFloor: 1 };
  for (let i = 0; i < 90; i++) pw.updateLifts(0.05, player);
  const lift = pw.lifts.get('lift-west');
  assert.equal(lift.carFloor, 2);
  assert(lift.doorOpen >= 0.72);
  assert(!pw.doorBlocked(2, -10.5, -14.0, 0.35));
  // Even after waiting 10 seconds inside the arrived lift, door safety sensor keeps doors open for exit
  for (let i = 0; i < 200; i++) pw.updateLifts(0.05, player);
  assert(lift.doorOpen >= 0.9, 'Lift door must stay open while passenger is inside');

  // Escalator carries pedestrian up smoothly from Floor 1 -> Floor 2
  const escRider = { x: -4.0, y: 0, z: -15.0, floor: 1, inStairs: false, stairBaseFloor: 1 };
  for (let i = 0; i < 200; i++) pw.transportStep(escRider, 0.05);
  assert.equal(escRider.floor, 2);
  assert(Math.abs(escRider.y - 5.5) < 0.25);

  // Switchback staircase smoothly interpolates mid-landing y = 2.75
  const stairWalk = { x: -16.2, y: 0, z: -22.0, floor: 1, inStairs: false, stairBaseFloor: 1 };
  pw.transportStep(stairWalk, 0.016);
  assert(Math.abs(stairWalk.y - 2.75) < 0.1);
});

test('V5 graphics presets map Eco cleanly and eliminate flicker root causes', () => {
  assert.equal(settingsFor('eco'), PRESETS.performance);
  assert.equal(PRESETS.performance.shadows, false);
  assert.equal(PRESETS.balanced.bloom, false);
  assert.equal(PRESETS.high.bloom, false);

  const rendererSrc = fs.readFileSync('public/engine/RendererPipeline.js', 'utf8');
  const envSrc = fs.readFileSync('public/engine/EnvironmentBuilder.js', 'utf8');
  assert(rendererSrc.includes('toneMappingExposure = 1.0'));
  assert(!envSrc.includes('envIndoor'), 'Dynamic IBL swapping must not exist');
});

test('V5 watertight Indian vehicles with drivers/riders and grounded mall prop GLBs exist', () => {
  for (const rel of [
    'public/assets/vehicles/indian_hatchback.glb',
    'public/assets/vehicles/indian_suv.glb',
    'public/assets/vehicles/indian_sedan.glb',
    'public/assets/vehicles/indian_autorickshaw.glb',
    'public/assets/vehicles/indian_scooter.glb',
    'public/assets/vehicles/indian_motorcycle.glb',
    'public/assets/vehicles/indian_city_bus.glb',
    'public/assets/vehicles/hypermart_delivery_van.glb',
    'public/assets/models/pot_ceramic.glb',
    'public/assets/models/palm_tree.glb',
    'public/assets/models/clothing_rack.glb',
    'public/assets/models/mannequin.glb',
    'public/assets/models/mall_bench.glb',
    'public/assets/models/electronics_table.glb',
    'public/assets/models/tv_display.glb',
    'public/assets/models/appliance_washer.glb',
    'public/assets/models/arcade_cabinet.glb',
  ]) {
    assert(fs.existsSync(rel), `Missing V5 GLB: ${rel}`);
    assert(fs.statSync(rel).size > 2000, `Empty/tiny GLB: ${rel}`);
  }
  const trafficSrc = fs.readFileSync('public/engine/TrafficSystem.js', 'utf8');
  assert(!trafficSrc.includes('car_concept.glb'), 'Broken car_concept.glb must not be spawned');
  assert(!trafficSrc.includes('ferrari.glb'), 'Broken ferrari.glb must not be spawned');
  assert(trafficSrc.includes("o.name?.startsWith('Driver')") && trafficSrc.includes("o.name?.startsWith('Rider')"));
  assert.equal(typeof ProductPipeline, 'function');
});
