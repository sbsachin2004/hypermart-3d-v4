import * as THREE from 'three';
import { trolleyAllowed, RETURN_STATION, EXIT_NOTICE } from './zones.js';
import { settingsFor } from './upgrade.js';
import { RendererPipeline } from './engine/RendererPipeline.js';
import { AssetLoader } from './engine/AssetLoader.js';
import { ProductPipeline } from './engine/ProductPipeline.js';
import { EnvironmentBuilder } from './engine/EnvironmentBuilder.js';
import { TrafficSystem } from './engine/TrafficSystem.js';
import { CharacterSystem } from './engine/CharacterSystem.js';

const PI = Math.PI;
const rad = PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const faces = [
  [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
  [[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
  [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
  [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
];

/**
 * Legacy compatibility Mesh helper preserved for automated geometry regression tests.
 * Primary runtime rendering uses Three.js PBR GLB assets via RendererPipeline.
 */
export class Mesh {
  constructor() { this.a = []; }
  box(x, y, z, w, h, d, color, tex = 0, yaw = 0, all = false) {
    const rgb = typeof color === 'string' ? hex(color) : color;
    const co = Math.cos(yaw), si = Math.sin(yaw);
    faces.forEach((f, fi) => {
      const n = f[0], nn = [n[0] * co + n[2] * si, n[1], -n[0] * si + n[2] * co];
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const t = Array.isArray(tex) ? (tex[fi] || 0) : tex && (fi < 2 || all) ? tex : 0;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const v = f[i + 1], lx = (v[0] * w) / 2, lz = (v[2] * d) / 2;
        this.a.push(x + lx * co + lz * si, y + (v[1] * h) / 2, z - lx * si + lz * co, ...nn, ...(t ? [1, 1, 1] : rgb), ...uvs[i]);
      }
    });
  }
  sphere(x, y, z, rx, ry, rz, color, steps = 8) {
    const rgb = typeof color === 'string' ? hex(color) : color;
    for (let j = 0; j < steps / 2; j++) {
      const a = -PI / 2 + (PI * j) / (steps / 2), b = -PI / 2 + (PI * (j + 1)) / (steps / 2);
      for (let i = 0; i < steps; i++) {
        const c = (i * 2 * PI) / steps, d = ((i + 1) * 2 * PI) / steps;
        for (const [v, u] of [[a, c], [a, d], [b, d], [a, c], [b, d], [b, c]]) {
          const n = [Math.cos(v) * Math.sin(u), Math.sin(v), Math.cos(v) * Math.cos(u)];
          this.a.push(x + n[0] * rx, y + n[1] * ry, z + n[2] * rz, ...norm([n[0] / rx, n[1] / ry, n[2] / rz]), ...rgb, 0.5, 0.5);
        }
      }
    }
  }
  tri(a, b, c, col, tex = 0, st = [[0, 0], [1, 0], [1, 1]], normals = null) {
    const rgb = typeof col === 'string' ? hex(col) : col;
    const n = norm(cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])));
    for (const [i, p] of [a, b, c].entries()) this.a.push(...p, ...(normals?.[i] || n), ...(tex ? [1, 1, 1] : rgb), ...st[i]);
  }
  panel(x, y, z, w, h, color, tex, span = 1) {
    const a = [x - w / 2, y - h / 2, z], b = [x + w / 2, y - h / 2, z], c = [x + w / 2, y + h / 2, z], d = [x - w / 2, y + h / 2, z];
    this.tri(a, b, c, color, tex, [[0, 0], [span, 0], [span, 1]]);
    this.tri(a, c, d, color, tex, [[0, 0], [span, 1], [0, 1]]);
  }
  loft(rings, color, tex = 0, closed = true) {
    const N = rings[0].length;
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < (closed ? N : N - 1); i++) {
        const k = (i + 1) % N, a = rings[j][i], b = rings[j][k], c = rings[j + 1][k], d = rings[j + 1][i];
        const u = i / N, v = j / (rings.length - 1), u2 = (i + 1) / N, v2 = (j + 1) / (rings.length - 1);
        this.tri(a, c, b, color, tex, [[u, v], [u2, v2], [u2, v]]);
        this.tri(a, d, c, color, tex, [[u, v], [u, v2], [u2, v2]]);
      }
    }
    if (closed) {
      for (const ring of [rings[0], rings.at(-1)]) {
        const a = ring.reduce((sum, p) => sum.map((v, i) => v + p[i] / N), [0, 0, 0]);
        for (let i = 0; i < N; i++) this.tri(a, ring[i], ring[(i + 1) % N], color);
      }
    }
  }
  rod(a, b, r, col, steps = 10) {
    const v = norm(b.map((n, i) => n - a[i])), q = norm(cross(v, Math.abs(v[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(v, q);
    const rings = [a, b].map((p) => Array.from({ length: steps }, (_, i) => p.map((n, j) => n + r * (q[j] * Math.cos((i * PI * 2) / steps) + u[j] * Math.sin((i * PI * 2) / steps)))));
    for (let i = 0; i < steps; i++) {
      const k = (i + 1) % steps, na = norm(rings[0][i].map((w, j) => w - a[j])), nb = norm(rings[0][k].map((w, j) => w - a[j]));
      this.tri(rings[0][i], rings[0][k], rings[1][k], col, 0, undefined, [na, nb, nb]);
      this.tri(rings[0][i], rings[1][k], rings[1][i], col, 0, undefined, [na, nb, na]);
    }
  }
  profile(x, y, z, profile, color, tex = 0, yaw = 0, steps = 16) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    for (let j = 0; j < profile.length - 1; j++) {
      const [a, ra, ta] = profile[j], [b, rb] = profile[j + 1], slope = (ra - rb) / (b - a || 0.001);
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const point = (v, r, t) => { const u = t * PI * 2, xx = Math.cos(u) * r, zz = Math.sin(u) * r; return [x + xx * co + zz * si, y + v, z - xx * si + zz * co]; };
        const normal = (t) => { const u = t * PI * 2; return norm([Math.cos(u) * co + Math.sin(u) * si, slope, -Math.cos(u) * si + Math.sin(u) * co]); };
        const p0 = point(a, ra, t0), p1 = point(a, ra, t1), p2 = point(b, rb, t1), p3 = point(b, rb, t0), n0 = normal(t0), n1 = normal(t1), tx = ta || 0;
        this.tri(p0, p1, p2, color, tx, [[t0, 0], [t1, 0], [t1, 1]], [n0, n1, n1]);
        this.tri(p0, p2, p3, color, tx, [[t0, 0], [t1, 1], [t0, 1]], [n0, n1, n0]);
      }
    }
  }
}

const sharedProductPipeline = new ProductPipeline(null);

export function makeArt(products, sections) {
  const art = sharedProductPipeline.buildArtCatalog(products);
  products.forEach((p, i) => {
    p.tex = i + 1;
    p.backTex = 100 + i;
    p.sideTex = 164 + i;
  });
  sections.forEach((s, i) => { s.tex = 65 + i; });
  return { atlas: null, art, pipeline: sharedProductPipeline };
}

export class World {
  constructor(canvas, products, sections, artRef) {
    this.canvas = canvas;
    this.products = products;
    this.sections = sections;
    this.pos = { x: 0, z: 26.0, yaw: 0, pitch: 0.02 };
    this.mode = 'first';
    this.quality = 'high';
    this.fov = 76;
    this.cameraDistance = 4.2;
    this.cameraHeight = 1.76;
    this.exposure = 1.05;
    this.peers = [];
    this.scan = null;
    this.fps = 60;
    this.trolley = false;
    this.keys = {};
    this.joy = [0, 0];
    this.cart = {};
    this.targets = [];
    this.trolleyTargets = [];
    this.obstacles = [];
    this.active = false;
    this.last = 0;
    this.route = [];
    this.anim = null;
    this.speed = 3.7;
    this.billing = null;
    this.billingActive = false;
    this.billingRatio = null;
    this.assetsReady = false;
    this.backend = 'webgl2';

    // 1. Initialize Three.js Scene, Camera & WebGPU/WebGL2 PBR Pipeline
    this.scene = new THREE.Scene();
    this.threeCam = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.12, 160);
    this.pipeline = new RendererPipeline(canvas).init(this.scene, this.threeCam);
    this.backend = this.pipeline.backend;

    this.loader = new AssetLoader(this.pipeline.renderer, this.pipeline.maxAnisotropy);
    this.productPipeline = artRef?.pipeline || sharedProductPipeline;
    this.productPipeline.loader = this.loader;

    this.envBuilder = new EnvironmentBuilder(this.scene, this.loader, this.productPipeline);
    this.traffic = new TrafficSystem(this.scene, this.loader);
    this.characters = new CharacterSystem(this.scene, this.loader);

    // Dynamic groups for trolley items, route beacons, pick animation, and checkout scan item
    this.trolleyItemsGrp = new THREE.Group();
    this.scene.add(this.trolleyItemsGrp);
    this.routeGrp = new THREE.Group();
    this.scene.add(this.routeGrp);
    this.scanMesh = null;
    this.scanId = null;
    this.pickMesh = null;
    this.pickId = null;
    this._lastCartSig = '';
    this._lastRouteSig = '';
    this._lastPeerSig = '';

    this.rebuild();
    this.controls();
    requestAnimationFrame((t) => this.frame(t));
  }

  async rebuild() {
    this.obstacles = [];
    this.targets = [];
    await this.envBuilder.build(this.products, this.sections, this.obstacles);
    this.targets = this.envBuilder.targets;
    await Promise.all([
      this.envBuilder.streamProps(this.obstacles),
      this.traffic.init(this.obstacles),
      this.characters.init(),
    ]);
    this.assetsReady = true;
    if (this.pipeline?.renderer) this.pipeline.renderer.shadowMap.needsUpdate = true;
  }

  drawProduct(m, p, x, y, z, yaw = 0, scale = 1) {
    const [w, h, d] = this.dim(p).map((v) => v * scale);
    m.box(x, y, z, w, h, d, p.color, p.tex || 1, yaw, true);
  }

  dim(p) {
    return p.kind === 'bag' ? [0.30, 0.43, 0.16]
      : p.kind === 'pack' ? [0.30, 0.23, 0.15]
      : p.kind === 'cup' ? [0.27, 0.24, 0.25]
      : p.kind === 'carton' ? [0.27, 0.41, 0.26]
      : [0.28, 0.37, 0.21];
  }

  controls() {
    const c = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      this.keys[e.key.toLowerCase()] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase()) && this.active) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (drag && this.active) {
        this.pos.yaw -= (e.clientX - drag.x) * 0.004;
        this.pos.pitch = clamp(this.pos.pitch - (e.clientY - drag.y) * 0.003, -0.72, 0.58);
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
    });
    c.addEventListener('pointerup', (e) => {
      if (drag && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7) {
        const rect = c.getBoundingClientRect();
        const p = this.pick(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
        if (p) this.onPick?.(p.id);
      }
      drag = null;
    });
    c.addEventListener('pointercancel', () => { drag = null; });
  }

  forward() {
    const { yaw, pitch } = this.pos;
    return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  }

  camera() {
    const { x, z, yaw, pitch } = this.pos;
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw), h = this.cameraHeight || 1.83;
    if (this.mode === 'third') {
      let d = this.cameraDistance || 4.2;
      while (d > 0.8 && this.blocked(x - dx * d, z - dz * d, 0.16)) d -= 0.25;
      return { eye: [x - dx * d, Math.max(2.9, h + 1.25), z - dz * d], dir: norm([dx, -0.36 + pitch * 0.35, dz]) };
    }
    const aspect = (this.canvas?.clientWidth || 1280) / (this.canvas?.clientHeight || 720);
    const back = this.trolley ? Math.max(0.30, 0.9 / aspect - 0.60) : 0;
    const p = this.trolley ? clamp(pitch - 0.30, -1.0, 0.35) : pitch;
    return { eye: [x - dx * back, h, z - dz * back], dir: [dx * Math.cos(p), Math.sin(p), dz * Math.cos(p)] };
  }

  blocked(x, z, r = 0.34) {
    if (z < -17 + r || z > 49 - r || Math.abs(x) > (z > 21 ? 23 : 17) - r) return true;
    if (Math.abs(z - 21) < 0.4 + r && Math.abs(x) > 2.75 - r) return true;
    return this.obstacles.some((o) => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r);
  }

  canMove(x, z) {
    if (this.trolley && !trolleyAllowed(x, z)) {
      this.onBoundary?.(EXIT_NOTICE);
      return false;
    }
    if (this.blocked(x, z, 0.35)) return false;
    if (this.trolley) {
      const f = [-Math.sin(this.pos.yaw), 0, -Math.cos(this.pos.yaw)];
      if (this.blocked(x + f[0] * 1.12, z + f[2] * 1.12, 0.68)) return false;
    }
    return true;
  }

  moveToward(x, z, yaw) {
    const old = this.pos.yaw;
    for (const a of [yaw, old, yaw + PI / 2, yaw - PI / 2, yaw + PI]) {
      this.pos.yaw = a;
      if (this.canMove(x, z)) {
        this.pos.x = x;
        this.pos.z = z;
        return true;
      }
    }
    this.pos.yaw = old;
    return false;
  }

  pick(nx = 0, ny = 0) {
    const { eye, dir } = this.camera();
    const right = norm(cross(dir, [0, 1, 0])), up = cross(right, dir);
    const t = Math.tan(((this.fov || 76) * rad) / 2);
    const aspect = (this.canvas.width || 1280) / (this.canvas.height || 720);
    const ray = norm(dir.map((v, i) => v + right[i] * nx * t * aspect + up[i] * ny * t));
    let best = null, min = 6;
    for (const p of (this.billingActive ? this.trolleyTargets || [] : this.targets)) {
      let lo = 0, hi = min;
      for (let i = 0; i < 3; i++) {
        const center = [p.x, p.y, p.z][i], size = [p.w, p.h, p.d][i] / 2;
        const a = (center - size - eye[i]) / (ray[i] || 1e-7), b = (center + size - eye[i]) / (ray[i] || 1e-7);
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
      }
      if (hi >= lo && lo < min) {
        const bx = eye[0] + ray[0] * lo, bz = eye[2] + ray[2] * lo;
        if (this.obstacles.some((o) => Math.abs(bx - o.x) < o.w / 2 && Math.abs(bz - o.z) < o.d / 2 - 0.55)) continue;
        min = lo;
        best = p;
      }
    }
    return best;
  }

  plan(x, z) {
    const start = [Math.round(this.pos.x), Math.round(this.pos.z)], goal = [Math.round(x), Math.round(z)];
    const key = (a, b) => `${a},${b}`, queue = [start], prev = new Map([[key(...start), null]]);
    for (let i = 0; i < queue.length; i++) {
      const [a, b] = queue[i];
      if (a === goal[0] && b === goal[1]) {
        const path = [];
        let k = key(a, b);
        while (k) { path.push(k.split(',').map(Number)); k = prev.get(k); }
        return path.reverse().slice(1);
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = a + dx, zz = b + dz, k = key(xx, zz);
        if (!prev.has(k) && !this.blocked(xx, zz, 0.8) && (!this.trolley || trolleyAllowed(xx, zz))) {
          queue.push([xx, zz]);
          prev.set(k, key(a, b));
        }
      }
    }
    return [];
  }

  guide(p, auto = false) {
    const s = this.sections.find((s) => s.id === p.section);
    const x = s.x - 2.02 + (p.shelf - 1) * 1.35, z = s.z + 2.1;
    this.route = this.plan(x, z);
    this.destination = { x, z, product: p };
    this.auto = auto && (this.route.length > 0 || Math.hypot(this.pos.x - x, this.pos.z - z) < 0.8);
    return this.route;
  }

  guideReturn(auto = true) {
    const { x, z } = RETURN_STATION;
    this.route = this.plan(x, z);
    this.destination = { x, z, returnTrolley: true };
    this.auto = auto && (this.route.length > 0 || Math.hypot(this.pos.x - x, this.pos.z - z) < 0.8);
    return this.route;
  }

  guideCheckout(auto = true) {
    const x = 6, z = 15;
    this.route = this.plan(x, z);
    this.destination = { x, z, checkout: true };
    this.auto = auto && (this.route.length > 0 || Math.hypot(this.pos.x - x, this.pos.z - z) < 0.8);
    return this.route;
  }

  animateProduct(p) {
    this.anim = { p, t: performance.now() };
  }

  syncTrolleyBasketContents() {
    const fx = -Math.sin(this.pos.yaw), fz = -Math.cos(this.pos.yaw);
    const tx = this.pos.x + fx * 1.12, tz = this.pos.z + fz * 1.12;
    this.trolleyItemsGrp.visible = this.trolley;
    this.trolleyItemsGrp.position.set(tx, 0, tz);
    this.trolleyItemsGrp.rotation.y = this.pos.yaw;

    const sig = JSON.stringify(this.cart);
    if (sig !== this._lastCartSig) {
      this._lastCartSig = sig;
      while (this.trolleyItemsGrp.children.length) this.trolleyItemsGrp.remove(this.trolleyItemsGrp.children[0]);
      this.trolleyTargets = [];
      let j = 0;
      for (const [id, q] of Object.entries(this.cart)) {
        const p = this.products.find((pr) => pr.id === id);
        if (!p) continue;
        for (let k = 0; k < q && j < 18; k++, j++) {
          const lx = ((j % 3) - 1) * 0.16;
          const lz = (Math.floor(j / 3) % 3 - 1) * 0.22;
          const layer = Math.floor(j / 9);
          const ly = 0.62 + layer * 0.18;
          this.trolleyTargets.push({ id: p.id, x: tx + lx, y: ly, z: tz + lz, w: 0.22, h: 0.26, d: 0.22 });
          this.productPipeline.createProductMesh(p, 0.72).then((m) => {
            if (this._lastCartSig !== sig) return;
            m.position.set(lx, ly, lz);
            this.trolleyItemsGrp.add(m);
          });
        }
      }
    } else if (this.trolley) {
      // Update world-space pick targets for current trolley position
      const co = Math.cos(this.pos.yaw), si = Math.sin(this.pos.yaw);
      let j = 0;
      for (const [id, q] of Object.entries(this.cart)) {
        for (let k = 0; k < q && j < 18 && j < this.trolleyTargets.length; k++, j++) {
          const lx = ((j % 3) - 1) * 0.16, lz = (Math.floor(j / 3) % 3 - 1) * 0.22, layer = Math.floor(j / 9);
          this.trolleyTargets[j].x = tx + lx * co + lz * si;
          this.trolleyTargets[j].y = 0.62 + layer * 0.18;
          this.trolleyTargets[j].z = tz - lx * si + lz * co;
        }
      }
    }
  }

  syncRouteMarkers() {
    const sig = this.route.map((r) => r.join(',')).join('|');
    if (sig === this._lastRouteSig) return;
    this._lastRouteSig = sig;
    while (this.routeGrp.children.length) this.routeGrp.remove(this.routeGrp.children[0]);
    if (!this.route.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: '#c4ef65', emissive: '#a4e334', emissiveIntensity: 1.5 });
    const geo = new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12);
    for (const [rx, rz] of this.route.slice(0, 65)) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(rx, 0.025, rz);
      this.routeGrp.add(m);
    }
  }

  frame(now) {
    const raw = (now - (this.last || now)) / 1000;
    const dt = Math.min(0.05, raw || 0.016);
    this.last = now;
    if (!this.assetsReady && !this.active) {
      requestAnimationFrame((t) => this.frame(t));
      return;
    }
    let { x, z, yaw } = this.pos;

    if (this.active && !this.paused) {
      const k = this.keys;
      const forward = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - this.joy[1];
      const side = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + this.joy[0];
      if (forward || side) {
        this.auto = false;
        const l = Math.max(1, Math.hypot(forward, side));
        const dx = ((-Math.sin(yaw) * forward + Math.cos(yaw) * side) * dt * this.speed) / l;
        const dz = ((-Math.cos(yaw) * forward - Math.sin(yaw) * side) * dt * this.speed) / l;
        if (this.canMove(x + dx, z)) x += dx;
        if (this.canMove(x, z + dz)) z += dz;
        this.pos.x = x;
        this.pos.z = z;
      }
      if (this.route.length && Math.hypot(this.route[0][0] - x, this.route[0][1] - z) < 0.26) this.route.shift();
      if (this.auto && this.route.length) {
        const [gx, gz] = this.route[0], dx = gx - x, dz = gz - z, len = Math.hypot(dx, dz);
        const targetYaw = Math.atan2(-dx, -dz), step = Math.min(len, dt * 5);
        if (len && !this.moveToward(x + (dx / len) * step, z + (dz / len) * step, targetYaw)) {
          this.auto = false;
          this.route = [];
          this.onRouteBlocked?.();
        }
      }
      if (this.auto && !this.route.length) {
        this.auto = false;
        if (this.destination?.product) {
          this.pos.yaw = 0;
          this.pos.pitch = -0.07;
          this.onArrive?.(this.destination.product.id);
        } else if (this.destination?.checkout) this.onCheckout?.();
        else if (this.destination?.returnTrolley) this.onReturn?.();
      }
    }

    const c = this.canvas;
    const preset = settingsFor(this.quality);
    this.fps = this.fps * 0.94 + (raw > 0 ? 1 / raw : 60) * 0.06;
    const maxBuf = this.pipeline.maxRenderBuffer || 4096;
    let ratio = Math.min(
      preset.scale,
      Math.max(1.0, (window.devicePixelRatio || 1) * 1.15),
      this.pipeline.isSoftwareRenderer ? 1.0 : this.fps < 20 ? 0.85 : 2,
      maxBuf / Math.max(1, c.clientWidth || 1280, c.clientHeight || 720)
    );
    if (this.billingActive) {
      ratio = this.billingRatio??=Math.max(1,ratio);
      ratio = Math.min(ratio, maxBuf / Math.max(1, c.clientWidth || 1280, c.clientHeight || 720));
    } else {
      this.billingRatio = null;
    }

    let cw = c.clientWidth || 1280, ch = c.clientHeight || 720;
    if (this.captureRequest) { cw = 7680; ch = 4320; ratio = 1; }
    const { w, h } = this.pipeline.resize(cw, ch, ratio, this.billingActive);
    this.pipeline.applyQuality(this.quality, this.pos.z > 21 ? 0.86 : 0.98);

    this.threeCam.fov = this.fov || 76;
    this.threeCam.aspect = w / h;
    this.threeCam.far = preset.far;
    this.threeCam.updateProjectionMatrix();
    const { eye, dir } = this.camera();
    this.threeCam.position.set(eye[0], eye[1], eye[2]);
    this.threeCam.lookAt(eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]);

    // Update dynamic systems
    const timeSec = now / 1000;
    this.envBuilder.update(dt, this.pos, this.billing);
    this.traffic.update(dt, timeSec, preset.detail);
    this.characters.update(dt, timeSec, this, preset.detail);
    this.syncTrolleyBasketContents();
    this.syncRouteMarkers();

    // Sync connected multiplayer peer avatars
    const peerSig = (this.peers || []).map((p) => p.id).join(',');
    if (peerSig !== this._lastPeerSig) {
      this._lastPeerSig = peerSig;
      this.characters.syncPeers(this.peers || []);
    } else {
      this.characters.syncPeers(this.peers || []);
    }

    // Checkout animated product travel + cashier hand attachment + laser scan + bag packing
    if (this.scan) {
      const t = (now - this.scan.start) / this.scan.duration;
      if (t >= 1) {
        this.scan = null;
        if (this.scanMesh) this.scanMesh.visible = false;
        if (this.envBuilder.scanLaser) this.envBuilder.scanLaser.visible = false;
      } else {
        const p = this.scan.p;
        if (this.scanId !== p.id) {
          this.scanId = p.id;
          if (this.scanMesh) this.scene.remove(this.scanMesh);
          this.scanMesh = null;
          this.productPipeline.createProductMesh(p, 1.05).then((m) => {
            if (this.scanId === p.id) {
              this.scanMesh = m;
              this.scene.add(m);
            }
          });
        }
        if (this.scanMesh) {
          this.scanMesh.visible = true;
          const o = this.scan.origin || this.pos;
          const tx = o.x - Math.sin(o.yaw) * 1.12, tz = o.z - Math.cos(o.yaw) * 1.12;
          const cashier = this.characters.cashiers[0];
          const handPt = cashier ? cashier.getRightHandWorldPos(new THREE.Vector3()) : new THREE.Vector3(6.25, 1.35, 17.75);

          if (t < 0.35) {
            // Unload from customer trolley onto moving conveyor belt
            const u = t / 0.35, s = u * u * (3 - 2 * u);
            this.scanMesh.position.set(
              tx + (5.25 - tx) * s,
              0.78 + (1.22 - 0.78) * s + Math.sin(u * PI) * 0.25,
              tz + (17.25 - tz) * s
            );
            this.scanMesh.rotation.y = u * 0.6;
          } else if (t < 0.72) {
            // Attach to cashier right hand and position over barcode scanner
            const u = (t - 0.35) / 0.37;
            this.scanMesh.position.lerpVectors(new THREE.Vector3(5.25, 1.22, 17.25), handPt, Math.min(1, u * 1.4));
            this.scanMesh.position.lerp(new THREE.Vector3(6.55, 1.32, 17.45), Math.sin(u * PI) * 0.7);
            this.scanMesh.rotation.y = t * PI;
          } else {
            // Move into HyperMart kraft paper shopping bag
            const u = (t - 0.72) / 0.28, s = u * u * (3 - 2 * u);
            this.scanMesh.position.lerpVectors(handPt, new THREE.Vector3(7.12, 1.35, 17.85), s);
          }
        }
        if (this.envBuilder.scanLaser) {
          this.envBuilder.scanLaser.visible = t > 0.44 && t < 0.74;
        }
      }
    } else {
      if (this.scanMesh) this.scanMesh.visible = false;
      if (this.envBuilder.scanLaser) this.envBuilder.scanLaser.visible = false;
    }

    // Pick-to-trolley arc animation
    if (this.anim) {
      const t = (now - this.anim.t) / 550;
      if (t >= 1) {
        this.anim = null;
        if (this.pickMesh) this.pickMesh.visible = false;
      } else {
        const p = this.anim.p;
        if (this.pickId !== p.id) {
          this.pickId = p.id;
          if (this.pickMesh) this.scene.remove(this.pickMesh);
          this.pickMesh = null;
          this.productPipeline.createProductMesh(p, 0.9).then((m) => {
            if (this.pickId === p.id) {
              this.pickMesh = m;
              this.scene.add(m);
            }
          });
        }
        if (this.pickMesh) {
          this.pickMesh.visible = true;
          const fx = -Math.sin(this.pos.yaw), fz = -Math.cos(this.pos.yaw);
          this.pickMesh.position.set(
            this.pos.x + fx * (1.8 - t * 0.7),
            1.45 - 0.75 * t + Math.sin(t * PI) * 0.42,
            this.pos.z + fz * (1.8 - t * 0.7)
          );
          this.pickMesh.rotation.y = this.pos.yaw + t * PI;
        }
      }
    }

    this.pipeline.render();
    if (!this._lastShadow || now - this._lastShadow > 350) {
      this._lastShadow = now;
      if (this.pipeline.renderer?.shadowMap) this.pipeline.renderer.shadowMap.needsUpdate = true;
    }

    if (this.captureRequest) {
      const cb = this.captureRequest;
      this.captureRequest = null;
      try {
        c.toBlob((blob) => (blob ? cb.resolve(blob) : cb.reject(Error('Screenshot encoding failed'))), 'image/png');
      } catch (e) {
        cb.reject(e);
      }
    }
    if (now - (this.lastHud || 0) > 120) {
      this.lastHud = now;
      this.onFrame?.(this.pick(), this.pos);
    }
    if (this.pipeline.isSoftwareRenderer) {
      setTimeout(() => requestAnimationFrame((t) => this.frame(t)), 45);
    } else {
      requestAnimationFrame((t) => this.frame(t));
    }
  }

  capture8K() {
    const max = this.pipeline.maxRenderBuffer || 4096;
    if (max < 7680) return Promise.reject(Error('GPU does not support a 7680 × 4320 render target'));
    if (this.captureRequest) return Promise.reject(Error('Capture already running'));
    return new Promise((resolve, reject) => { this.captureRequest = { resolve, reject }; });
  }
}
