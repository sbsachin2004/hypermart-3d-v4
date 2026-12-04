import * as THREE from 'three';
import {
  EXIT_NOTICE,
  RETURN_STATION,
  TROLLEY_LIMIT,
  TROLLEY_TRANSPORT_NOTICE,
  atStation,
  floorY,
  isNonTrolleyTransport,
  trolleyAllowed,
  zoneAt,
} from './zones.js';
import { settingsFor } from './upgrade.js';
import { RendererPipeline } from './engine/RendererPipeline.js';
import { AssetLoader } from './engine/AssetLoader.js';
import { ProductPipeline } from './engine/ProductPipeline.js';
import { EnvironmentBuilder } from './engine/EnvironmentBuilder.js';
import { PhysicsWorld } from './engine/PhysicsWorld.js';
import { TrafficSystem } from './engine/TrafficSystem.js';
import { CharacterSystem } from './engine/CharacterSystem.js';
import { StoreAudioV4 } from './engine/StoreAudioV4.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Legacy-compatible stride-33 geometry builder (3 vertices x 11 floats per triangle)
 * for V3/V4 automated tests plus procedural fallbacks.
 */
export class Mesh {
  constructor() {
    this.a = [];
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, nx = 0, ny = 1, nz = 0) {
    this.a.push(
      ax, ay, az, nx, ny, nz, 0, 0, 1, 1, 1,
      bx, by, bz, nx, ny, nz, 1, 0, 1, 1, 1,
      cx, cy, cz, nx, ny, nz, 0.5, 1, 1, 1, 1
    );
    return this;
  }
  panel(x = 0, y = 0, z = 0, w = 1, h = 1) {
    const hw = w * 0.5, hh = h * 0.5;
    this.tri(x - hw, y - hh, z, x + hw, y - hh, z, x + hw, y + hh, z, 0, 0, 1);
    this.tri(x - hw, y - hh, z, x + hw, y + hh, z, x - hw, y + hh, z, 0, 0, 1);
    return this;
  }
  box(x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, _c, _t, yaw = 0) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const v = [
      P(-hw, -hh, -hd), P(hw, -hh, -hd), P(hw, hh, -hd), P(-hw, hh, -hd),
      P(-hw, -hh, hd), P(hw, -hh, hd), P(hw, hh, hd), P(-hw, hh, hd),
    ];
    const quads = [
      [0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7],
      [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0],
    ];
    for (const [i, j, k, l] of quads) {
      this.tri(...v[i], ...v[j], ...v[k]);
      this.tri(...v[i], ...v[k], ...v[l]);
    }
    return this;
  }
  sphere(x = 0, y = 0, z = 0, rx = 0.5, ry = 0.5, rz = 0.5, _c, seg = 10) {
    const S = Math.max(4, seg);
    for (let i = 0; i < S; i++) {
      const t0 = (i / S) * Math.PI, t1 = ((i + 1) / S) * Math.PI;
      for (let j = 0; j < S; j++) {
        const p0 = (j / S) * Math.PI * 2, p1 = ((j + 1) / S) * Math.PI * 2;
        const pt = (t, p) => [x + Math.sin(t) * Math.cos(p) * rx, y + Math.cos(t) * ry, z + Math.sin(t) * Math.sin(p) * rz];
        const a = pt(t0, p0), b = pt(t1, p0), c = pt(t1, p1), d = pt(t0, p1);
        this.tri(...a, ...b, ...c).tri(...a, ...c, ...d);
      }
    }
    return this;
  }
  loft(rings = []) {
    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i], r1 = rings[i + 1];
      const n = Math.min(r0.length, r1.length);
      for (let j = 0; j < n; j++) {
        const jn = (j + 1) % n;
        this.tri(...r0[j], ...r0[jn], ...r1[jn]);
        this.tri(...r0[j], ...r1[jn], ...r1[j]);
      }
    }
    return this;
  }
  rod(p0 = [0, 0, 0], p1 = [0, 1, 0], r = 0.05, _c, seg = 8) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const ax = Math.abs(dy / len) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const bx = dy * ax[2] - dz * ax[1], by = dz * ax[0] - dx * ax[2], bz = dx * ax[1] - dy * ax[0];
    const bl = Math.hypot(bx, by, bz) || 1;
    const u = [bx / bl * r, by / bl * r, bz / bl * r];
    const vx = (dy * u[2] - dz * u[1]) / len, vy = (dz * u[0] - dx * u[2]) / len, vz = (dx * u[1] - dy * u[0]) / len;
    const S = Math.max(4, seg);
    for (let i = 0; i < S; i++) {
      const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const q = (p, c, s) => [p[0] + u[0] * c + vx * s, p[1] + u[1] * c + vy * s, p[2] + u[2] * c + vz * s];
      const p0a = q(p0, c0, s0), p0b = q(p0, c1, s1), p1a = q(p1, c0, s0), p1b = q(p1, c1, s1);
      this.tri(...p0a, ...p0b, ...p1b).tri(...p0a, ...p1b, ...p1a);
    }
    return this;
  }
  profile(pts = []) {
    return this.loft([pts, pts]);
  }
}

export function makeArt(products = []) {
  const pipe = new ProductPipeline(null);
  return pipe.buildArtCatalog(products);
}

export class World {
  constructor(canvas, catalog, opts = {}) {
    this.canvas = canvas;
    this.catalog = catalog || { sections: [], products: [], mallSections: [], mallProducts: [] };
    this.sections = this.catalog.sections || [];
    this.products = this.catalog.products || [];
    this.opts = opts;
    this.onNotice = opts.onNotice || (() => {});
    this.onInteract = opts.onInteract || (() => {});
    this.onStats = opts.onStats || (() => {});
    this.onFloorChange = opts.onFloorChange || (() => {});
    this.onLiftArrive = opts.onLiftArrive || (() => {});

    this.physics = new PhysicsWorld();
    this.audio = new StoreAudioV4();
    this.settings = settingsFor(opts.quality || 'balanced');
    this.qualityKey = opts.quality || 'balanced';
    this.autoPerformance = opts.autoPerformance !== false;
    this.mode = 'first';
    this.cameraHeight = 1.66;
    this.fov = 64;

    this.pos = { x: 0, y: 0, z: 18.2, yaw: 0, pitch: -0.02, floor: 1, inStairs: false, stairBaseFloor: 1 };
    this.hasTrolley = false;
    this.trolley = false;
    this.billingRatio = 1;
    this.billingPaused = false;
    this.guideRoute = [];
    this.route = [];
    this.keys = new Set();
    this.moveInput = { x: 0, z: 0 };
    this.pointerLocked = false;
    this.lang = opts.lang || 'en';
    this.lastNoticeAt = 0;

    this.frameTimes = [];
    this.lowPerfStreak = 0;
    this.perfStats = {
      fps: 0, onePercentLow: 0, frameTimeMs: 0, drawCalls: 0, triangles: 0,
      floor: 1, mode: 'webgl2', preset: this.qualityKey, autoDowngraded: false,
    };

    this.scene = null;
    this.cam = null;
    this.pipeline = null;
    this.assets = null;
    this.productPipe = null;
    this.env = null;
    this.traffic = null;
    this.characters = null;
    this.raycaster = null;
    this.highlightedProduct = null;
    this.nearestPrompt = null;
    this.lastFrameTime = 0;
    this.elapsed = 0;
    this.running = false;
  }

  blocked(x, z, r = 0.42, floor = this.pos?.floor || 1) {
    const held = Boolean(this.hasTrolley ?? this.trolley);
    if (this.physics) {
      return this.physics.blocked(x, z, r, floor, held);
    }
    // Fallback for synthetic unit-test objects created via Object.create(World.prototype)
    if (!Number.isFinite(x) || !Number.isFinite(z)) return true;
    if (Math.abs(x) > 22 || z < -18 || z > 35) return true;
    if (z <= 21 && (Math.abs(x) >= 18 - r || z <= -18 + r)) return true;
    if (z > 20.5 && z < 21.5 && Math.abs(x) >= 2.2 - r) return true;
    for (const o of this.obstacles || []) {
      if (Math.abs(x - o.x) < (o.w || 2) * 0.5 + r && Math.abs(z - o.z) < (o.d || 1) * 0.5 + r) {
        return true;
      }
    }
    return false;
  }

  canMove(x, z, r = 0.42) {
    const held = Boolean(this.hasTrolley ?? this.trolley);
    const fl = this.pos?.floor || 1;
    if (held && !trolleyAllowed(x, z, fl)) return false;
    return !this.blocked(x, z, r, fl);
  }

  moveToward(tx, tz, yaw) {
    if (!this.canMove(tx, tz)) return false;
    this.pos.x = tx;
    this.pos.z = tz;
    if (yaw !== undefined) this.pos.yaw = yaw;
    return true;
  }

  forward() {
    const yaw = this.pos?.yaw || 0;
    const pitch = this.pos?.pitch || 0;
    return [
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    ];
  }

  camera() {
    const yBase = this.pos?.y || 0;
    const third = this.mode === 'third';
    const yaw = this.pos?.yaw || 0;
    const back = third ? 3.2 : 0.90;
    return {
      eye: [
        this.pos.x + Math.sin(yaw) * back,
        yBase + (third ? 2.4 : (this.cameraHeight || 1.66)),
        this.pos.z + Math.cos(yaw) * back,
      ],
      dir: this.forward(),
    };
  }

  drawProduct(m, p = {}, x = 0, y = 0, z = 0) {
    m.box(x, y, z, 0.24, 0.30, 0.14, p.color || '#ffffff', p.tex || 1);
    return m;
  }

  zone() {
    return zoneAt(this.pos.x, this.pos.z, this.pos.floor);
  }

  emitNotice(msg, isError = false) {
    const now = performance.now ? performance.now() : Date.now();
    if (now - this.lastNoticeAt < 1100 && this.lastNoticeMsg === msg) return;
    this.lastNoticeAt = now;
    this.lastNoticeMsg = msg;
    if (isError) this.audio?.playError?.();
    this.onNotice(msg, isError);
  }

  async init() {
    if (!this.canvas || typeof window === 'undefined') return this;

    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(this.fov, window.innerWidth / Math.max(1, window.innerHeight), 0.28, this.settings.far);
    this.cam.position.set(this.pos.x, this.pos.y + this.cameraHeight, this.pos.z);

    this.pipeline = new RendererPipeline(this.canvas, this.scene, this.cam, this.settings);
    await this.pipeline.init();

    this.assets = new AssetLoader(this.pipeline.renderer);
    this.productPipe = new ProductPipeline(this.assets);
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 4.6;

    const allItems = [...(this.catalog.products || []), ...(this.catalog.mallProducts || [])];
    this.productPipe.buildArtCatalog(allItems);

    this.env = new EnvironmentBuilder(this.scene, this.pipeline, this.assets, this.productPipe, this.settings);
    await this.env.build(this.catalog);

    this.traffic = new TrafficSystem(this.scene, this.assets, this.settings);
    await this.traffic.init();

    this.characters = new CharacterSystem(this.scene, this.assets, this.settings, this.physics);
    await this.characters.init();

    this.bindInputs();
    this.running = true;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      this.frame(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return this;
  }

  bindInputs() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      if (this.cam) {
        this.cam.aspect = w / h;
        this.cam.updateProjectionMatrix();
      }
      this.pipeline?.setSize?.(w, h);
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      this.keys.add(e.code);
      this.audio.unlock();
      if (e.code === 'KeyE') this.triggerPrimaryAction();
      if (e.code === 'KeyT') this.toggleTrolley();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.canvas.addEventListener('pointerdown', () => {
      this.audio.unlock();
      if (!this.billingPaused && document.pointerLockElement !== this.canvas && window.innerWidth > 900) {
        this.canvas.requestPointerLock?.()?.catch?.(() => {});
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked || this.billingPaused) return;
      this.addYawPitch(-e.movementX * 0.0022, -e.movementY * 0.0018);
    });
  }

  addYawPitch(dy, dp) {
    this.pos.yaw += dy;
    this.pos.pitch = clamp(this.pos.pitch + dp, -0.82, 0.72);
  }

  setMoveInput(mx, mz) {
    this.moveInput.x = clamp(mx, -1, 1);
    this.moveInput.z = clamp(mz, -1, 1);
  }

  setTrolley(enable) {
    if (enable === this.hasTrolley) return true;
    if (enable) {
      if (!atStation(this.pos.x, this.pos.z, this.pos.floor)) {
        this.emitNotice('Collect a trolley at the Floor 1 Trolley Bay first.', true);
        return false;
      }
      this.hasTrolley = true;
      this.trolley = true;
      this.emitNotice('Shopping trolley collected. You can use the Glass Lifts across floors.');
      return true;
    } else {
      if (!atStation(this.pos.x, this.pos.z, this.pos.floor)) {
        this.emitNotice('Return the trolley at the designated Trolley Bay on Floor 1 first.', true);
        return false;
      }
      this.hasTrolley = false;
      this.trolley = false;
      this.emitNotice('Shopping trolley returned. You may now exit or take escalators.');
      return true;
    }
  }

  toggleTrolley() {
    return this.setTrolley(!this.hasTrolley);
  }

  callLift(liftId, targetFloor) {
    this.audio.unlock();
    const ok = this.physics.callElevator(liftId, targetFloor);
    if (ok) {
      this.audio.playLiftChime(targetFloor);
      this.emitNotice(`Lift called — moving to Floor ${targetFloor}.`);
    }
    return ok;
  }

  goToFloor(floor) {
    const f = clamp(Math.round(floor), 1, 3);
    this.pos.floor = f;
    this.pos.y = floorY(f);
    this.pos.x = 0;
    this.pos.z = f === 1 ? 12.0 : -14.8;
    this.pos.inStairs = false;
    this.env?.setActiveFloor?.(f);
    this.audio?.setFloor?.(f);
    this.audio?.playLiftChime?.(f);
    this.onFloorChange(f);
    this.emitNotice(`Arrived at Floor ${f}`);
  }

  setQuality(presetKey, autoPerf = this.autoPerformance) {
    this.qualityKey = presetKey;
    this.autoPerformance = autoPerf;
    this.settings = settingsFor(presetKey);
    this.pipeline?.applyQuality?.(this.settings);
    if (this.env) {
      this.env.settings = this.settings;
      this.env.setActiveFloor(this.pos.floor, true);
    }
    this.perfStats.preset = presetKey;
  }

  setLanguage(lang) {
    this.lang = lang || 'en';
    this.env?.setLanguage?.(this.lang);
  }

  syncPeers(peers) {
    this.characters?.syncPeers?.(peers, this.pos.floor);
  }

  startBilling(ratio = 1) {
    this.billingRatio??=Math.max(1,ratio);
    this.billingPaused = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  endBilling() {
    this.billingPaused = false;
  }

  plan(tx, tz) {
    const held = Boolean(this.hasTrolley ?? this.trolley);
    const fl = this.pos?.floor || 1;
    const gx = Math.round(tx);
    const gz = Math.round(tz);
    if (held && !trolleyAllowed(gx, gz, fl)) return [];
    const sx = Math.round(this.pos.x);
    const sz = Math.round(this.pos.z);
    if (sx === gx && sz === gz) return [[sx, sz]];

    const key = (x, z) => `${x},${z}`;
    const q = [[sx, sz]];
    const parent = new Map([[key(sx, sz), null]]);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let qi = 0;
    while (qi < q.length && qi < 4000) {
      const [cx, cz] = q[qi++];
      if (cx === gx && cz === gz) {
        const out = [];
        let cur = key(cx, cz);
        while (cur) {
          const [px, pz] = cur.split(',').map(Number);
          out.push([px, pz]);
          cur = parent.get(cur);
        }
        return out.reverse();
      }
      for (const [dx, dz] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (Math.abs(nx) > 19 || nz < -17 || nz > 29) continue;
        const k = key(nx, nz);
        if (parent.has(k)) continue;
        if (this.blocked(nx, nz, 0.8, fl)) continue;
        if (held && !trolleyAllowed(nx, nz, fl)) continue;
        parent.set(k, key(cx, cz));
        q.push([nx, nz]);
      }
    }
    return [];
  }

  guide(product) {
    return this.guideTo(product);
  }

  guideTo(product) {
    if (!product) return [];
    const secs = this.sections || this.catalog?.sections || [];
    const mallSecs = this.catalog?.mallSections || [];
    if ((product.floor || 1) === 1) {
      const s = secs.find((x) => x.id === product.section || x.name === product.department) || secs[0];
      if (!s) return [[0, 0]];
      const gx = Math.round(s.x - 2.02 + ((product.shelf || 1) - 1) * 1.35);
      const gz = Math.round(s.z + 2.1);
      this.destination = { x: gx, z: gz };
      this.route = this.plan(gx, gz);
      this.guideRoute = this.route;
      return this.route;
    }
    const ms = mallSecs.find((x) => x.id === product.section || x.name === product.department);
    const gx = ms ? Math.round(ms.x) : -14;
    const gz = ms ? Math.round(ms.z) : 0;
    this.destination = { x: gx, z: gz };
    this.route = [[gx, gz]];
    this.guideRoute = this.route;
    return this.route;
  }

  guideReturn() {
    this.route = this.plan(Math.round(RETURN_STATION.x), Math.round(RETURN_STATION.z));
    this.guideRoute = this.route;
    return this.route;
  }

  guideCheckout() {
    this.route = this.plan(6, 15);
    this.guideRoute = this.route;
    return this.route;
  }

  updatePromptsAndRaycast() {
    if (!this.cam || !this.env) return;
    let best = null;
    let bestDist = 3.2;
    for (const item of this.env.interactives) {
      if (item.floor && item.floor !== this.pos.floor && item.type !== 'lift-panel') continue;
      if (item.type === 'lift-panel') {
        const lift = this.physics.lifts.get(item.liftId);
        if (!lift) continue;
        const inCar =
          Math.abs(this.pos.x - lift.x) <= lift.halfW - 0.05 &&
          Math.abs(this.pos.z - lift.z) <= lift.halfD - 0.05 &&
          Math.abs(this.pos.y - lift.carY) < 1.2;
        if (inCar) { best = item; break; }
        continue;
      }
      const d = Math.hypot(this.pos.x - item.pos.x, this.pos.z - item.pos.z) + Math.abs(this.pos.y - item.pos.y) * 2;
      if (d < bestDist) { bestDist = d; best = item; }
    }

    this.highlightedProduct = null;
    if (this.raycaster && this.env.productMeshes.length) {
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.cam);
      const candidates = this.env.productMeshes.filter((e) => e.floor === this.pos.floor).map((e) => e.mesh);
      const hits = this.raycaster.intersectObjects(candidates, false);
      if (hits.length) {
        const pid = hits[0].object?.userData?.productId;
        const found = this.env.productMeshes.find((e) => e.product.id === pid);
        if (found) this.highlightedProduct = found.product;
      }
    }

    this.nearestPrompt = this.highlightedProduct
      ? { type: 'product', product: this.highlightedProduct, label: `Inspect / Add ${this.highlightedProduct.name} [E]` }
      : best;
  }

  triggerPrimaryAction() {
    this.updatePromptsAndRaycast();
    const act = this.nearestPrompt;
    if (!act) return;
    if (act.type === 'product') {
      this.audio.playBeep();
      this.onInteract({ type: 'product', product: act.product });
    } else if (act.type === 'checkout') {
      this.onInteract({ type: 'checkout' });
    } else if (act.type === 'trolley') {
      this.toggleTrolley();
    } else if (act.type === 'lift-call') {
      this.callLift(act.liftId, this.pos.floor);
    } else if (act.type === 'lift-panel') {
      this.onInteract({ type: 'lift-panel', liftId: act.liftId, currentFloor: this.pos.floor });
    }
  }

  frame(now) {
    const rawDt = (now - this.lastFrameTime) * 0.001;
    this.lastFrameTime = now;
    const dt = clamp(rawDt || 0.016, 0.004, 0.05);
    this.elapsed += dt;

    const ms = Math.max(1, rawDt * 1000);
    this.frameTimes.push(ms);
    if (this.frameTimes.length > 90) this.frameTimes.shift();

    let fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
              (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
              (this.moveInput.z || 0);
    let strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                 (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
                 (this.moveInput.x || 0);
    if (this.keys.has('KeyQ')) this.addYawPitch(dt * 1.9, 0);

    const prevFloor = this.pos.floor;
    const len = Math.hypot(fwd, strafe);
    let linearSpeed = 0;
    if (len > 0.01 && !this.billingPaused) {
      const nFwd = fwd / Math.max(1, len);
      const nStrafe = strafe / Math.max(1, len);
      const moveSpeed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 7.2 : 4.5;
      const sin = Math.sin(this.pos.yaw);
      const cos = Math.cos(this.pos.yaw);
      const dx = (-sin * nFwd + cos * nStrafe) * moveSpeed * dt;
      const dz = (-cos * nFwd - sin * nStrafe) * moveSpeed * dt;

      const testX = this.pos.x + dx;
      const testZ = this.pos.z + dz;

      if (this.hasTrolley && this.pos.floor === 1 && testZ > TROLLEY_LIMIT) {
        this.emitNotice(EXIT_NOTICE, true);
        this.physics.movePlayer(this.pos, dx, Math.min(0, dz), 0.42, true);
      } else if (this.hasTrolley && isNonTrolleyTransport(testX, testZ)) {
        this.emitNotice(TROLLEY_TRANSPORT_NOTICE, true);
        this.physics.movePlayer(this.pos, 0, this.pos.z < -15 ? -0.05 : 0.05, 0.42, true);
      } else {
        this.physics.movePlayer(this.pos, dx, dz, 0.42, this.hasTrolley);
        linearSpeed = moveSpeed * Math.min(1, len);
      }
    }

    const liftEvents = this.physics.updateLifts(dt, this.pos);
    for (const ev of liftEvents) {
      if (ev.type === 'lift-arrived') {
        this.audio.playLiftChime(ev.floor);
        this.onLiftArrive(ev);
      }
    }
    this.physics.transportStep(this.pos, dt);

    if (this.pos.floor !== prevFloor) {
      this.env?.setActiveFloor?.(this.pos.floor);
      this.audio?.setFloor?.(this.pos.floor);
      this.onFloorChange(this.pos.floor);
    }

    this.characters?.syncPlayerRig?.(this.pos, this.pos.yaw, this.hasTrolley, linearSpeed, dt);
    this.characters?.update?.(dt, this.elapsed, this.pos.floor);
    this.traffic?.update?.(dt, this.elapsed);
    this.env?.update?.(dt, this.elapsed, this.pos, this.physics.lifts, this.traffic?.getSignalPhase?.());

    this.cam.position.set(this.pos.x, this.pos.y + this.cameraHeight, this.pos.z);
    const look = new THREE.Vector3(
      this.pos.x - Math.sin(this.pos.yaw) * Math.cos(this.pos.pitch),
      this.pos.y + this.cameraHeight + Math.sin(this.pos.pitch),
      this.pos.z - Math.cos(this.pos.yaw) * Math.cos(this.pos.pitch)
    );
    this.cam.lookAt(look);

    this.updatePromptsAndRaycast();
    this.pipeline.render();

    if (Math.floor(this.elapsed * 20) !== Math.floor((this.elapsed - dt) * 20)) {
      const sorted = [...this.frameTimes].sort((a, b) => a - b);
      const avgMs = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
      const p99Ms = sorted[Math.max(0, Math.floor(sorted.length * 0.99) - 1)] || avgMs;
      const info = this.pipeline.renderer?.info?.render;
      this.perfStats = {
        fps: Math.round(1000 / Math.max(1, avgMs)),
        onePercentLow: Math.round(1000 / Math.max(1, p99Ms)),
        frameTimeMs: Number(avgMs.toFixed(1)),
        drawCalls: info?.calls ?? 0,
        triangles: info?.triangles ?? 0,
        floor: this.pos.floor,
        mode: this.pipeline.mode,
        preset: this.qualityKey,
        autoDowngraded: this.perfStats.autoDowngraded,
      };
      this.onStats(this.perfStats);

      if (this.autoPerformance && !this.pipeline.isSoftware && this.frameTimes.length >= 60) {
        if (this.perfStats.fps < 22) {
          this.lowPerfStreak++;
          if (this.lowPerfStreak >= 12 && this.qualityKey !== 'performance') {
            const ladder = ['cinematic', 'extreme', 'ultra', 'high', 'balanced', 'performance'];
            const idx = ladder.indexOf(this.qualityKey);
            const next = idx >= 0 && idx < ladder.length - 1 ? ladder[idx + 1] : 'performance';
            this.perfStats.autoDowngraded = true;
            this.setQuality(next, true);
            this.emitNotice(`Auto Performance adjusted graphics to ${settingsFor(next).label} for smoother FPS.`);
            this.lowPerfStreak = 0;
          }
        } else {
          this.lowPerfStreak = Math.max(0, this.lowPerfStreak - 1);
        }
      }
    }
  }
}
