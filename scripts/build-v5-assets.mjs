#!/usr/bin/env node
/**
 * HyperMart 3D v5.0 Asset Authoring Pipeline
 * Builds solid, watertight Indian vehicles (with seated drivers/riders,
 * steerable front wheels, spinning wheels, indicators, and brake lights)
 * plus Indian shopping mall fixtures (pots, palms, racks, mannequins, benches, arcade).
 * Unified coordinate convention: -Z is forward, +Y is up, Y=0 is exact ground contact.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets');

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

class Geo {
  constructor() { this.pos = []; this.norm = []; this.uv = []; this.idx = []; }
  v(px, py, pz, nx, ny, nz, u = 0.5, w = 0.5) {
    const i = this.pos.length / 3;
    this.pos.push(px, py, pz); this.norm.push(nx, ny, nz); this.uv.push(u, w);
    return i;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }

  box(cx, cy, cz, w, h, d) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const faces = [
      [[0, 0, 1], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]],
      [[0, 0, -1], [hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]],
      [[1, 0, 0], [hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]],
      [[-1, 0, 0], [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]],
      [[0, 1, 0], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]],
      [[0, -1, 0], [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]],
    ];
    for (const [n, p0, p1, p2, p3] of faces) {
      const i0 = this.v(cx + p0[0], cy + p0[1], cz + p0[2], n[0], n[1], n[2], 0, 1);
      const i1 = this.v(cx + p1[0], cy + p1[1], cz + p1[2], n[0], n[1], n[2], 1, 1);
      const i2 = this.v(cx + p2[0], cy + p2[1], cz + p2[2], n[0], n[1], n[2], 1, 0);
      const i3 = this.v(cx + p3[0], cy + p3[1], cz + p3[2], n[0], n[1], n[2], 0, 0);
      this.quad(i0, i1, i2, i3);
    }
    return this;
  }

  // Lofted cross-sections along Z (sorted front-to-back or back-to-front; outward normals guaranteed)
  loft(sections, capEnds = true) {
    const n = sections[0].profile.length;
    const rings = sections.map((s, j) =>
      s.profile.map(([x, y], i) => this.v(x, y, s.z, 0, 1, 0, i / n, j / Math.max(1, sections.length - 1)))
    );
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < n; i++) {
        const ni = (i + 1) % n;
        this.quad(rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]);
      }
    }
    if (capEnds) {
      for (const [sec, ring, nz] of [[sections[0], rings[0], -1], [sections[sections.length - 1], rings[rings.length - 1], 1]]) {
        const cx = sec.profile.reduce((s, p) => s + p[0], 0) / n;
        const cy = sec.profile.reduce((s, p) => s + p[1], 0) / n;
        const ci = this.v(cx, cy, sec.z, 0, 0, nz, 0.5, 0.5);
        for (let i = 0; i < n; i++) {
          const ni = (i + 1) % n;
          if (nz > 0) this.tri(ci, ring[i], ring[ni]);
          else this.tri(ci, ring[ni], ring[i]);
        }
      }
    }
    this.recomputeNormals();
    return this;
  }

  lathe(profile, steps = 22, axis = 'y', off = [0, 0, 0], scaleXZ = [1, 1]) {
    const rings = profile.map(([h, r], j) => {
      const row = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, ang = u * Math.PI * 2;
        const c = Math.cos(ang) * r * scaleXZ[0], s = Math.sin(ang) * r * scaleXZ[1];
        if (axis === 'y') row.push(this.v(off[0] + c, off[1] + h, off[2] + s, Math.cos(ang), 0, Math.sin(ang), u, j / Math.max(1, profile.length - 1)));
        else if (axis === 'x') row.push(this.v(off[0] + h, off[1] + c, off[2] + s, 0, Math.cos(ang), Math.sin(ang), u, j / Math.max(1, profile.length - 1)));
        else row.push(this.v(off[0] + c, off[1] + s, off[2] + h, Math.cos(ang), Math.sin(ang), 0, u, j / Math.max(1, profile.length - 1)));
      }
      return row;
    });
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < steps; i++) this.quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]);
    }
    this.recomputeNormals();
    return this;
  }

  tube(a, b, r, steps = 10) {
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const len = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / len, dy = vy / len, dz = vz / len;
    const up = Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let qx = dy * up[2] - dz * up[1], qy = dz * up[0] - dx * up[2], qz = dx * up[1] - dy * up[0];
    const ql = Math.hypot(qx, qy, qz) || 1; qx /= ql; qy /= ql; qz /= ql;
    const ux = dy * qz - dz * qy, uy = dz * qx - dx * qz, uz = dx * qy - dy * qx;
    const r0 = [], r1 = [];
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = qx * ca + ux * sa, ny = qy * ca + uy * sa, nz = qz * ca + uz * sa;
      r0.push(this.v(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, i / steps, 0));
      r1.push(this.v(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, i / steps, 1));
    }
    for (let i = 0; i < steps; i++) this.quad(r0[i], r0[i + 1], r1[i + 1], r1[i]);
    return this;
  }

  sphere(cx, cy, cz, rx, ry, rz, steps = 12) {
    const rings = [];
    for (let j = 0; j <= steps; j++) {
      const phi = -Math.PI / 2 + (Math.PI * j) / steps;
      const row = [];
      for (let i = 0; i <= steps; i++) {
        const theta = (2 * Math.PI * i) / steps;
        const nx = Math.cos(phi) * Math.sin(theta), ny = Math.sin(phi), nz = Math.cos(phi) * Math.cos(theta);
        row.push(this.v(cx + nx * rx, cy + ny * ry, cz + nz * rz, nx, ny, nz, i / steps, j / steps));
      }
      rings.push(row);
    }
    for (let j = 0; j < steps; j++) {
      for (let i = 0; i < steps; i++) this.quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]);
    }
    return this;
  }

  recomputeNormals() {
    const n = new Float32Array(this.pos.length);
    for (let i = 0; i < this.idx.length; i += 3) {
      const ia = this.idx[i] * 3, ib = this.idx[i + 1] * 3, ic = this.idx[i + 2] * 3;
      const ax = this.pos[ia], ay = this.pos[ia + 1], az = this.pos[ia + 2];
      const bx = this.pos[ib] - ax, by = this.pos[ib + 1] - ay, bz = this.pos[ib + 2] - az;
      const cx = this.pos[ic] - ax, cy = this.pos[ic + 1] - ay, cz = this.pos[ic + 2] - az;
      const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      n[ia] += nx; n[ia + 1] += ny; n[ia + 2] += nz;
      n[ib] += nx; n[ib + 1] += ny; n[ib + 2] += nz;
      n[ic] += nx; n[ic + 1] += ny; n[ic + 2] += nz;
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      this.norm[i] = n[i] / l; this.norm[i + 1] = n[i + 1] / l; this.norm[i + 2] = n[i + 2] / l;
    }
  }

  toMesh(doc, name, mat) {
    const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.pos)).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.norm)).setBuffer(buf))
      .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(this.uv)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(this.idx)).setBuffer(buf))
      .setMaterial(mat);
    return doc.createMesh(name).addPrimitive(prim);
  }
}

function mat(doc, name, { color = [1, 1, 1, 1], metallic = 0, roughness = 0.5, emissive = [0, 0, 0], alpha = false, doubleSided = true }) {
  const m = doc.createMaterial(name)
    .setBaseColorFactor(color)
    .setMetallicFactor(metallic)
    .setRoughnessFactor(roughness)
    .setEmissiveFactor(emissive)
    .setDoubleSided(doubleSided);
  if (alpha) m.setAlphaMode('BLEND');
  return m;
}

async function save(doc, relPath) {
  const outPath = path.join(OUT, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await doc.transform(dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(outPath, doc);
  console.log(`Built ${relPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

function addWheel(doc, parent, name, r, w, mats) {
  const node = doc.createNode(name);
  parent.addChild(node);
  const tyre = new Geo().lathe([
    [-w * 0.45, r * 0.62], [-w * 0.5, r * 0.68], [-w * 0.47, r], [0, r * 1.01], [w * 0.47, r], [w * 0.5, r * 0.68], [w * 0.45, r * 0.62], [-w * 0.45, r * 0.62]
  ], 24, 'x');
  node.addChild(doc.createNode(`${name}_Tyre`).setMesh(tyre.toMesh(doc, `${name}_Tyre`, mats.tyre)));

  const rim = new Geo().lathe([
    [-w * 0.35, r * 0.62], [w * 0.35, r * 0.62], [w * 0.35, 0], [-w * 0.35, 0]
  ], 20, 'x');
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    rim.tube([w * 0.36, 0, 0], [w * 0.40, Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56], 0.02, 8);
  }
  node.addChild(doc.createNode(`${name}_Rim`).setMesh(rim.toMesh(doc, `${name}_Rim`, mats.alloy)));
}

// Seated human driver/rider builder (right-hand drive for Indian cars: x = +0.36; center x=0 for 2-wheelers/auto)
function addSeatedPerson(doc, parent, name, { x = 0, y = 0.45, z = 0, helmet = false, shirtColor = [0.16, 0.34, 0.56, 1], reachZ = -0.35 }) {
  const grp = doc.createNode(name).setTranslation([x, y, z]);
  parent.addChild(grp);
  const skinMat = mat(doc, `${name}_Skin`, { color: [0.68, 0.48, 0.35, 1], roughness: 0.6 });
  const shirtMat = mat(doc, `${name}_Shirt`, { color: shirtColor, roughness: 0.75 });
  const pantsMat = mat(doc, `${name}_Pants`, { color: [0.14, 0.17, 0.22, 1], roughness: 0.8 });
  const helmetMat = mat(doc, `${name}_Helmet`, { color: [0.14, 0.16, 0.20, 1], metallic: 0.3, roughness: 0.28 });
  const visorMat = mat(doc, `${name}_Visor`, { color: [0.06, 0.08, 0.12, 0.85], metallic: 0.5, roughness: 0.1 });

  const torso = new Geo().box(0, 0.26, 0.03, 0.32, 0.44, 0.20);
  for (const sx of [-1, 1]) {
    torso.tube([sx * 0.18, 0.40, 0], [sx * 0.18, 0.24, reachZ * 0.55], 0.042, 8);
  }
  grp.addChild(doc.createNode(`${name}_Torso`).setMesh(torso.toMesh(doc, `${name}_Torso`, shirtMat)));

  const legs = new Geo();
  for (const sx of [-1, 1]) {
    legs.tube([sx * 0.09, 0.04, 0.02], [sx * 0.10, 0.02, reachZ * 0.65], 0.055, 8); // thigh
    legs.tube([sx * 0.10, 0.02, reachZ * 0.65], [sx * 0.10, -0.30, reachZ * 0.55], 0.046, 8); // shin
  }
  grp.addChild(doc.createNode(`${name}_Legs`).setMesh(legs.toMesh(doc, `${name}_Legs`, pantsMat)));

  const head = new Geo().sphere(0, 0.59, 0.01, 0.10, 0.12, 0.105, 10);
  for (const sx of [-1, 1]) {
    head.tube([sx * 0.18, 0.24, reachZ * 0.55], [sx * 0.17, 0.28, reachZ], 0.034, 8);
    head.sphere(sx * 0.17, 0.28, reachZ, 0.035, 0.03, 0.04, 8);
  }
  grp.addChild(doc.createNode(`${name}_HeadHands`).setMesh(head.toMesh(doc, `${name}_HeadHands`, skinMat)));

  if (helmet) {
    const hGeo = new Geo().sphere(0, 0.61, 0.01, 0.135, 0.14, 0.145, 12);
    grp.addChild(doc.createNode(`${name}_Helmet`).setMesh(hGeo.toMesh(doc, `${name}_Helmet`, helmetMat)));
    const vGeo = new Geo().box(0, 0.60, -0.115, 0.19, 0.09, 0.06);
    grp.addChild(doc.createNode(`${name}_Visor`).setMesh(vGeo.toMesh(doc, `${name}_Visor`, visorMat)));
  } else {
    const hair = new Geo().sphere(0, 0.64, 0.02, 0.106, 0.08, 0.11, 10);
    grp.addChild(doc.createNode(`${name}_Hair`).setMesh(hair.toMesh(doc, `${name}_Hair`, helmetMat)));
  }
}

function carMats(doc, rgb) {
  return {
    paint: mat(doc, 'CarPaint', { color: [...rgb, 1], metallic: 0.65, roughness: 0.24 }),
    trim: mat(doc, 'CarTrim', { color: [0.09, 0.10, 0.12, 1], metallic: 0.25, roughness: 0.55 }),
    glass: mat(doc, 'CarGlass', { color: [0.14, 0.22, 0.29, 0.58], metallic: 0.1, roughness: 0.08, alpha: true }),
    tyre: mat(doc, 'TyreRubber', { color: [0.06, 0.06, 0.07, 1], roughness: 0.85 }),
    alloy: mat(doc, 'AlloyRim', { color: [0.80, 0.83, 0.87, 1], metallic: 0.88, roughness: 0.22 }),
    headlight: mat(doc, 'Headlight', { color: [1, 0.98, 0.9, 1], emissive: [1.6, 1.5, 1.2], roughness: 0.1 }),
    taillight: mat(doc, 'Taillight', { color: [0.95, 0.10, 0.10, 1], emissive: [1.4, 0.12, 0.10], roughness: 0.15 }),
    indicator: mat(doc, 'Indicator', { color: [1.0, 0.68, 0.08, 1], emissive: [0.0, 0.0, 0.0], roughness: 0.2 }),
  };
}

function buildFourWheeler(doc, spec, rgb) {
  const scene = doc.createScene(spec.name);
  const root = doc.createNode(`${spec.name}Root`);
  scene.addChild(root);
  const mats = carMats(doc, rgb);

  // Lower solid opaque chassis + fenders + hood + roof pillars
  const body = new Geo().loft(spec.sections.map((s) => {
    const hw = s.w / 2, ch = hw * (s.cab ?? 0.80);
    return {
      z: s.z,
      profile: [
        [-hw * 0.92, s.yb], [-hw, s.yb + 0.14], [-hw * 0.98, s.yw],
        [-ch, s.yr - 0.04], [-ch * 0.82, s.yr], [ch * 0.82, s.yr], [ch, s.yr - 0.04],
        [hw * 0.98, s.yw], [hw, s.yb + 0.14], [hw * 0.92, s.yb],
      ],
    };
  }), true);
  root.addChild(doc.createNode('BodyPaint').setMesh(body.toMesh(doc, 'BodyPaint', mats.paint)));

  // Semi-transparent cabin glass band (windshield, side windows, rear glass)
  const glass = new Geo().loft(spec.glass.map((s) => {
    const hw = s.w / 2, ch = hw * 0.82;
    return { z: s.z, profile: [[-hw, s.yw], [-ch, s.yr], [ch, s.yr], [hw, s.yw]] };
  }), true);
  root.addChild(doc.createNode('Glass').setMesh(glass.toMesh(doc, 'Glass', mats.glass)));

  // Dark cabin interior floor/seats & seated Indian right-hand driver
  const fz = spec.sections[0].z, bz = spec.sections[spec.sections.length - 1].z;
  const wMax = Math.max(...spec.sections.map((s) => s.w));
  const trim = new Geo();
  trim.box(0, spec.sections[0].yb + 0.09, fz + 0.03, wMax * 0.86, 0.18, 0.12);
  trim.box(0, spec.sections[0].yb + 0.09, bz - 0.03, wMax * 0.86, 0.18, 0.12);
  trim.box(0, spec.sections[0].yb + 0.24, fz - 0.01, wMax * 0.44, 0.16, 0.05); // grille
  for (const sx of [-1, 1]) trim.box(sx * (wMax * 0.53), spec.mirrorY, spec.mirrorZ, 0.15, 0.09, 0.10);
  root.addChild(doc.createNode('TrimAndMirrors').setMesh(trim.toMesh(doc, 'TrimAndMirrors', mats.trim)));

  // Headlights, Taillights, Left & Right Turn Indicators
  const hl = new Geo(), tl = new Geo(), indL = new Geo(), indR = new Geo();
  for (const sx of [-1, 1]) {
    hl.box(sx * wMax * 0.34, spec.lightY, fz + 0.01, 0.26, 0.10, 0.06);
    tl.box(sx * wMax * 0.34, spec.lightY + 0.05, bz - 0.01, 0.28, 0.09, 0.06);
  }
  indL.box(-wMax * 0.43, spec.lightY, fz + 0.02, 0.09, 0.08, 0.06).box(-wMax * 0.43, spec.lightY + 0.05, bz - 0.02, 0.09, 0.08, 0.06);
  indR.box(wMax * 0.43, spec.lightY, fz + 0.02, 0.09, 0.08, 0.06).box(wMax * 0.43, spec.lightY + 0.05, bz - 0.02, 0.09, 0.08, 0.06);
  root.addChild(doc.createNode('Headlights').setMesh(hl.toMesh(doc, 'Headlights', mats.headlight)));
  root.addChild(doc.createNode('Taillights').setMesh(tl.toMesh(doc, 'Taillights', mats.taillight)));
  root.addChild(doc.createNode('Indicator_L').setMesh(indL.toMesh(doc, 'Indicator_L', mats.indicator)));
  root.addChild(doc.createNode('Indicator_R').setMesh(indR.toMesh(doc, 'Indicator_R', mats.indicator)));

  // Visible Seated Driver (RHD: right seat x = +0.34)
  addSeatedPerson(doc, root, 'Driver', { x: 0.34, y: spec.driverY ?? 0.56, z: spec.driverZ ?? 0.05, helmet: false, reachZ: -0.34 });

  // Wheels (Front steerable + Rear fixed)
  for (const [wn, wx, wz] of [
    ['Wheel_FL', -spec.track / 2, spec.fAxle], ['Wheel_FR', spec.track / 2, spec.fAxle],
    ['Wheel_RL', -spec.track / 2, spec.rAxle], ['Wheel_RR', spec.track / 2, spec.rAxle],
  ]) {
    const piv = doc.createNode(wn.replace('Wheel_', 'Steer_')).setTranslation([wx, spec.wr, wz]);
    root.addChild(piv);
    addWheel(doc, piv, wn, spec.wr, spec.ww, mats);
    if (wx < 0) piv.setRotation([0, 1, 0, 0]);
  }
}

async function buildVehicles() {
  // 1. Indian Hatchback (Swift / Baleno / i20 inspired)
  {
    const doc = new Document();
    buildFourWheeler(doc, {
      name: 'IndianHatchback', track: 1.58, wr: 0.31, ww: 0.21, fAxle: -1.18, rAxle: 1.15,
      mirrorY: 0.94, mirrorZ: -0.52, lightY: 0.62, driverY: 0.56, driverZ: 0.05,
      sections: [
        { z: -1.92, w: 1.52, yb: 0.22, yw: 0.66, yr: 0.70, cab: 0.85 },
        { z: -1.40, w: 1.72, yb: 0.20, yw: 0.82, yr: 0.86, cab: 0.88 },
        { z: -0.82, w: 1.76, yb: 0.19, yw: 0.90, yr: 0.95, cab: 0.88 },
        { z: -0.28, w: 1.76, yb: 0.19, yw: 0.92, yr: 1.48, cab: 0.78 },
        { z: 0.95,  w: 1.74, yb: 0.19, yw: 0.95, yr: 1.46, cab: 0.78 },
        { z: 1.64,  w: 1.68, yb: 0.22, yw: 0.94, yr: 1.22, cab: 0.78 },
        { z: 1.88,  w: 1.54, yb: 0.24, yw: 0.88, yr: 0.96, cab: 0.84 },
      ],
      glass: [
        { z: -0.80, w: 1.78, yw: 0.92, yr: 0.96 },
        { z: -0.28, w: 1.78, yw: 0.94, yr: 1.44 },
        { z: 0.95,  w: 1.76, yw: 0.96, yr: 1.42 },
        { z: 1.58,  w: 1.64, yw: 0.95, yr: 1.20 },
      ],
    }, [0.80, 0.18, 0.20]);
    await save(doc, 'vehicles/indian_hatchback.glb');
  }

  // 2. Indian SUV / Compact SUV (Creta / Nexon / Scorpio / XUV700 inspired)
  {
    const doc = new Document();
    buildFourWheeler(doc, {
      name: 'IndianSUV', track: 1.70, wr: 0.37, ww: 0.25, fAxle: -1.38, rAxle: 1.36,
      mirrorY: 1.08, mirrorZ: -0.62, lightY: 0.76, driverY: 0.68, driverZ: 0.05,
      sections: [
        { z: -2.24, w: 1.68, yb: 0.28, yw: 0.82, yr: 0.86, cab: 0.86 },
        { z: -1.62, w: 1.88, yb: 0.26, yw: 0.98, yr: 1.02, cab: 0.89 },
        { z: -0.95, w: 1.92, yb: 0.25, yw: 1.06, yr: 1.12, cab: 0.89 },
        { z: -0.32, w: 1.92, yb: 0.25, yw: 1.08, yr: 1.70, cab: 0.80 },
        { z: 1.32,  w: 1.92, yb: 0.25, yw: 1.10, yr: 1.68, cab: 0.80 },
        { z: 1.98,  w: 1.86, yb: 0.28, yw: 1.10, yr: 1.56, cab: 0.78 },
        { z: 2.24,  w: 1.72, yb: 0.30, yw: 1.04, yr: 1.10, cab: 0.84 },
      ],
      glass: [
        { z: -0.92, w: 1.93, yw: 1.08, yr: 1.14 },
        { z: -0.32, w: 1.93, yw: 1.10, yr: 1.66 },
        { z: 1.32,  w: 1.93, yw: 1.12, yr: 1.64 },
        { z: 1.94,  w: 1.82, yw: 1.12, yr: 1.50 },
      ],
    }, [0.92, 0.93, 0.95]);
    await save(doc, 'vehicles/indian_suv.glb');
  }

  // 3. Indian Sedan
  {
    const doc = new Document();
    buildFourWheeler(doc, {
      name: 'IndianSedan', track: 1.62, wr: 0.33, ww: 0.22, fAxle: -1.34, rAxle: 1.30,
      mirrorY: 0.94, mirrorZ: -0.60, lightY: 0.62, driverY: 0.54, driverZ: 0.06,
      sections: [
        { z: -2.20, w: 1.56, yb: 0.24, yw: 0.68, yr: 0.72, cab: 0.85 },
        { z: -1.62, w: 1.78, yb: 0.21, yw: 0.84, yr: 0.88, cab: 0.88 },
        { z: -0.92, w: 1.82, yb: 0.20, yw: 0.92, yr: 0.97, cab: 0.88 },
        { z: -0.32, w: 1.82, yb: 0.20, yw: 0.94, yr: 1.44, cab: 0.76 },
        { z: 0.68,  w: 1.82, yb: 0.20, yw: 0.96, yr: 1.44, cab: 0.76 },
        { z: 1.45,  w: 1.78, yb: 0.21, yw: 1.00, yr: 1.04, cab: 0.86 },
        { z: 2.18,  w: 1.62, yb: 0.25, yw: 0.95, yr: 0.98, cab: 0.84 },
      ],
      glass: [
        { z: -0.88, w: 1.83, yw: 0.94, yr: 0.98 },
        { z: -0.32, w: 1.83, yw: 0.96, yr: 1.41 },
        { z: 0.68,  w: 1.83, yw: 0.98, yr: 1.41 },
        { z: 1.35,  w: 1.72, yw: 1.00, yr: 1.04 },
      ],
    }, [0.36, 0.44, 0.54]);
    await save(doc, 'vehicles/indian_sedan.glb');
  }

  // 4. Indian Auto-Rickshaw (3-wheeler with yellow canopy, green/black body, single front wheel, driver!)
  {
    const doc = new Document();
    const scene = doc.createScene('AutoRickshaw');
    const root = doc.createNode('AutoRoot');
    scene.addChild(root);
    const mats = carMats(doc, [0.95, 0.76, 0.10]);
    const greenBody = mat(doc, 'AutoGreen', { color: [0.10, 0.36, 0.20, 1], metallic: 0.2, roughness: 0.4 });
    const canopyMat = mat(doc, 'AutoCanopy', { color: [0.95, 0.78, 0.12, 1], roughness: 0.65 });

    const body = new Geo();
    body.box(0, 0.55, 0.05, 1.26, 0.48, 2.25); // lower chassis tub
    body.box(0, 1.08, -0.95, 0.62, 0.64, 0.42); // front cowl shield
    body.box(0, 1.05, 0.92, 1.24, 0.58, 0.45); // rear engine hood
    root.addChild(doc.createNode('AutoBody').setMesh(body.toMesh(doc, 'AutoBody', greenBody)));

    const canopy = new Geo();
    canopy.box(0, 1.66, 0.08, 1.28, 0.12, 2.05); // yellow roof
    for (const sx of [-0.58, 0.58]) {
      canopy.tube([sx, 0.78, -0.82], [sx, 1.64, -0.68], 0.025, 8);
      canopy.tube([sx, 0.78, 0.15], [sx, 1.64, 0.15], 0.025, 8);
      canopy.tube([sx, 0.78, 1.02], [sx, 1.64, 1.02], 0.025, 8);
    }
    root.addChild(doc.createNode('AutoCanopy').setMesh(canopy.toMesh(doc, 'AutoCanopy', canopyMat)));

    const glass = new Geo().box(0, 1.38, -0.82, 0.98, 0.38, 0.04);
    root.addChild(doc.createNode('Glass').setMesh(glass.toMesh(doc, 'Glass', mats.glass)));

    const hl = new Geo().lathe([[-0.04, 0], [0.05, 0.09], [0.07, 0]], 16, 'z', [0, 0.92, -1.16]);
    const tl = new Geo().box(-0.48, 0.72, 1.17, 0.14, 0.08, 0.04).box(0.48, 0.72, 1.17, 0.14, 0.08, 0.04);
    root.addChild(doc.createNode('Headlights').setMesh(hl.toMesh(doc, 'Headlights', mats.headlight)));
    root.addChild(doc.createNode('Taillights').setMesh(tl.toMesh(doc, 'Taillights', mats.taillight)));

    addSeatedPerson(doc, root, 'Driver', { x: 0, y: 0.72, z: -0.25, helmet: false, shirtColor: [0.76, 0.68, 0.50, 1], reachZ: -0.45 });

    const steer = doc.createNode('Steer_F').setTranslation([0, 0.24, -0.92]);
    root.addChild(steer);
    addWheel(doc, steer, 'Wheel_F', 0.24, 0.11, mats);
    for (const [wn, wx] of [['Wheel_RL', -0.56], ['Wheel_RR', 0.56]]) {
      const p = doc.createNode(wn.replace('Wheel_', 'Piv_')).setTranslation([wx, 0.24, 0.78]);
      root.addChild(p);
      addWheel(doc, p, wn, 0.24, 0.11, mats);
      if (wx < 0) p.setRotation([0, 1, 0, 0]);
    }
    await save(doc, 'vehicles/indian_autorickshaw.glb');
  }

  // 5. Indian Scooter with Rider + Helmet
  {
    const doc = new Document();
    const scene = doc.createScene('IndianScooter');
    const root = doc.createNode('ScooterRoot');
    scene.addChild(root);
    const mats = carMats(doc, [0.85, 0.87, 0.90]);
    const chrome = mat(doc, 'Chrome', { color: [0.85, 0.88, 0.90, 1], metallic: 0.9, roughness: 0.18 });

    const steer = doc.createNode('Steer_Fork').setTranslation([0, 0.24, -0.62]);
    root.addChild(steer);
    addWheel(doc, steer, 'Wheel_F', 0.24, 0.10, mats);
    const fork = new Geo();
    fork.tube([0, 0, 0], [0, 0.74, 0.16], 0.032, 10);
    fork.tube([-0.30, 0.74, 0.16], [0.30, 0.74, 0.16], 0.018, 8);
    steer.addChild(doc.createNode('ScooterStem').setMesh(fork.toMesh(doc, 'ScooterStem', chrome)));
    const hl = new Geo().box(0, 0.70, 0.06, 0.16, 0.10, 0.08);
    steer.addChild(doc.createNode('Headlights').setMesh(hl.toMesh(doc, 'Headlights', mats.headlight)));

    const rearP = doc.createNode('RearPiv').setTranslation([0, 0.24, 0.62]);
    root.addChild(rearP);
    addWheel(doc, rearP, 'Wheel_R', 0.24, 0.10, mats);

    const body = new Geo().loft([
      { z: -0.62, profile: [[-0.14, 0.36], [-0.16, 0.78], [0, 0.82], [0.16, 0.78], [0.14, 0.36]] },
      { z: -0.22, profile: [[-0.16, 0.24], [-0.16, 0.34], [0.16, 0.34], [0.16, 0.24]] }, // step-through floorboard
      { z: 0.12,  profile: [[-0.17, 0.32], [-0.16, 0.76], [0, 0.78], [0.16, 0.76], [0.17, 0.32]] },
      { z: 0.72,  profile: [[-0.14, 0.44], [-0.13, 0.78], [0, 0.80], [0.13, 0.78], [0.14, 0.44]] },
    ], true);
    root.addChild(doc.createNode('BodyPaint').setMesh(body.toMesh(doc, 'BodyPaint', mats.paint)));
    const tl = new Geo().box(0, 0.74, 0.74, 0.18, 0.08, 0.04);
    root.addChild(doc.createNode('Taillights').setMesh(tl.toMesh(doc, 'Taillights', mats.taillight)));

    addSeatedPerson(doc, root, 'Rider', { x: 0, y: 0.74, z: 0.14, helmet: true, shirtColor: [0.20, 0.42, 0.34, 1], reachZ: -0.58 });
    await save(doc, 'vehicles/indian_scooter.glb');
  }

  // 6. Indian Motorcycle with Rider + Helmet (Rider node toggleable)
  {
    const doc = new Document();
    const scene = doc.createScene('IndianMotorcycle');
    const root = doc.createNode('MotoRoot');
    scene.addChild(root);
    const mats = carMats(doc, [0.14, 0.16, 0.20]);
    const chrome = mat(doc, 'Chrome', { color: [0.86, 0.88, 0.91, 1], metallic: 0.92, roughness: 0.18 });

    const steer = doc.createNode('Steer_Fork').setTranslation([0, 0.31, -0.68]);
    root.addChild(steer);
    addWheel(doc, steer, 'Wheel_F', 0.31, 0.11, mats);
    const fork = new Geo();
    for (const sx of [-0.09, 0.09]) fork.tube([sx, 0, 0], [sx, 0.68, 0.22], 0.022, 8);
    fork.tube([-0.34, 0.68, 0.22], [0.34, 0.68, 0.22], 0.018, 8);
    steer.addChild(doc.createNode('FrontFork').setMesh(fork.toMesh(doc, 'FrontFork', chrome)));
    const hl = new Geo().lathe([[-0.06, 0], [0.06, 0.09], [0.08, 0]], 16, 'z', [0, 0.56, -0.02]);
    steer.addChild(doc.createNode('Headlights').setMesh(hl.toMesh(doc, 'Headlights', mats.headlight)));

    const rearP = doc.createNode('RearPiv').setTranslation([0, 0.31, 0.68]);
    root.addChild(rearP);
    addWheel(doc, rearP, 'Wheel_R', 0.31, 0.12, mats);

    const body = new Geo().loft([
      { z: -0.60, profile: [[-0.14, 0.58], [-0.18, 0.80], [0, 0.92], [0.18, 0.80], [0.14, 0.58]] },
      { z: -0.22, profile: [[-0.16, 0.42], [-0.18, 0.84], [0, 0.94], [0.18, 0.84], [0.16, 0.42]] },
      { z: 0.10,  profile: [[-0.14, 0.40], [-0.14, 0.78], [0, 0.82], [0.14, 0.78], [0.14, 0.40]] },
      { z: 0.52,  profile: [[-0.12, 0.62], [-0.13, 0.80], [0, 0.83], [0.13, 0.80], [0.12, 0.62]] },
      { z: 0.82,  profile: [[-0.10, 0.72], [-0.11, 0.85], [0, 0.87], [0.11, 0.85], [0.10, 0.72]] },
    ], true);
    root.addChild(doc.createNode('BodyPaint').setMesh(body.toMesh(doc, 'BodyPaint', mats.paint)));
    const exh = new Geo().tube([0.16, 0.36, -0.10], [0.19, 0.34, 0.76], 0.036, 10);
    root.addChild(doc.createNode('Exhaust').setMesh(exh.toMesh(doc, 'Exhaust', chrome)));
    const tl = new Geo().box(0, 0.80, 0.86, 0.16, 0.07, 0.04);
    root.addChild(doc.createNode('Taillights').setMesh(tl.toMesh(doc, 'Taillights', mats.taillight)));

    addSeatedPerson(doc, root, 'Rider', { x: 0, y: 0.78, z: 0.12, helmet: true, shirtColor: [0.58, 0.22, 0.18, 1], reachZ: -0.58 });
    await save(doc, 'vehicles/indian_motorcycle.glb');
  }

  // 7. Indian City Bus (MTC / BMTC style) + Delivery Van
  {
    const doc = new Document();
    buildFourWheeler(doc, {
      name: 'IndianCityBus', track: 2.15, wr: 0.48, ww: 0.28, fAxle: -2.4, rAxle: 2.2,
      mirrorY: 2.05, mirrorZ: -3.55, lightY: 0.82, driverY: 1.48, driverZ: -2.9,
      sections: [
        { z: -3.7, w: 2.42, yb: 0.38, yw: 1.35, yr: 2.95, cab: 0.96 },
        { z: 0.0,  w: 2.46, yb: 0.38, yw: 1.35, yr: 3.05, cab: 0.96 },
        { z: 3.7,  w: 2.42, yb: 0.38, yw: 1.35, yr: 2.95, cab: 0.96 },
      ],
      glass: [
        { z: -3.65, w: 2.43, yw: 1.42, yr: 2.55 },
        { z: 3.60,  w: 2.43, yw: 1.42, yr: 2.55 },
      ],
    }, [0.12, 0.44, 0.72]);
    await save(doc, 'vehicles/indian_city_bus.glb');
  }
}

async function buildMallProps() {
  // 1. Ceramic Planter Pot (base y=0, outer height=0.48m, soil top y=0.42m)
  {
    const doc = new Document();
    const scene = doc.createScene('PlanterPot');
    const root = doc.createNode('PotRoot');
    scene.addChild(root);
    const potMat = mat(doc, 'CeramicPot', { color: [0.84, 0.82, 0.78, 1], roughness: 0.35, metallic: 0.05 });
    const soilMat = mat(doc, 'Soil', { color: [0.18, 0.13, 0.09, 1], roughness: 0.95 });
    const pot = new Geo().lathe([[0, 0], [0, 0.26], [0.46, 0.34], [0.48, 0.35], [0.48, 0.29], [0.40, 0.29]], 24, 'y');
    const soil = new Geo().lathe([[0.40, 0], [0.40, 0.295], [0.42, 0.28], [0.42, 0]], 20, 'y');
    root.addChild(doc.createNode('PotBody').setMesh(pot.toMesh(doc, 'PotBody', potMat)));
    root.addChild(doc.createNode('SoilBed').setMesh(soil.toMesh(doc, 'SoilBed', soilMat)));
    await save(doc, 'models/pot_ceramic.glb');
  }

  // 2. Sculpted Royal Palm Tree (y=0 base)
  {
    const doc = new Document();
    const scene = doc.createScene('PalmTree');
    const root = doc.createNode('PalmRoot');
    scene.addChild(root);
    const trunkMat = mat(doc, 'PalmTrunk', { color: [0.42, 0.34, 0.26, 1], roughness: 0.88 });
    const leafMat = mat(doc, 'PalmLeaf', { color: [0.20, 0.48, 0.22, 1], roughness: 0.55 });
    const trunk = new Geo().lathe([[0, 0.26], [1.2, 0.20], [3.0, 0.16], [4.4, 0.13], [4.6, 0.08]], 16, 'y');
    root.addChild(doc.createNode('PalmTrunk').setMesh(trunk.toMesh(doc, 'PalmTrunk', trunkMat)));
    const crown = new Geo();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a);
      crown.tube([0, 4.5, 0], [dx * 1.4, 5.1, dz * 1.4], 0.08, 6);
      crown.tube([dx * 1.4, 5.1, dz * 1.4], [dx * 2.5, 4.3, dz * 2.5], 0.16, 6);
    }
    root.addChild(doc.createNode('PalmCrown').setMesh(crown.toMesh(doc, 'PalmCrown', leafMat)));
    await save(doc, 'models/palm_tree.glb');
  }

  // 3. Fashion Showroom Clothing Rack + Hanging Garments
  {
    const doc = new Document();
    const scene = doc.createScene('ClothingRack');
    const root = doc.createNode('RackRoot');
    scene.addChild(root);
    const brass = mat(doc, 'BrassMetal', { color: [0.78, 0.65, 0.36, 1], metallic: 0.88, roughness: 0.24 });
    const frame = new Geo();
    frame.box(0, 0.03, 0, 1.85, 0.06, 0.58);
    frame.tube([-0.86, 0.05, 0], [-0.86, 1.48, 0], 0.025, 10);
    frame.tube([0.86, 0.05, 0], [0.86, 1.48, 0], 0.025, 10);
    frame.tube([-0.88, 1.48, 0], [0.88, 1.48, 0], 0.022, 10);
    root.addChild(doc.createNode('RackFrame').setMesh(frame.toMesh(doc, 'RackFrame', brass)));
    const colors = [[0.78, 0.22, 0.26, 1], [0.18, 0.38, 0.64, 1], [0.90, 0.72, 0.26, 1], [0.18, 0.52, 0.38, 1], [0.56, 0.24, 0.48, 1]];
    for (let i = 0; i < 7; i++) {
      const cm = mat(doc, `Garment_${i}`, { color: colors[i % colors.length], roughness: 0.72 });
      const g = new Geo().box(-0.66 + i * 0.22, 1.06, 0, 0.10, 0.74, 0.42);
      root.addChild(doc.createNode(`Garment_${i}`).setMesh(g.toMesh(doc, `Garment_${i}`, cm)));
    }
    await save(doc, 'models/clothing_rack.glb');
  }

  // 4. Fashion Mannequin on Pedestal
  {
    const doc = new Document();
    const scene = doc.createScene('Mannequin');
    const root = doc.createNode('MannequinRoot');
    scene.addChild(root);
    const baseMat = mat(doc, 'Pedestal', { color: [0.92, 0.90, 0.87, 1], roughness: 0.32 });
    const bodyMat = mat(doc, 'MannequinBody', { color: [0.88, 0.84, 0.78, 1], roughness: 0.42 });
    const dressMat = mat(doc, 'MannequinDress', { color: [0.68, 0.16, 0.24, 1], roughness: 0.68 });
    const base = new Geo().lathe([[0, 0], [0, 0.32], [0.22, 0.32], [0.22, 0]], 20, 'y');
    root.addChild(doc.createNode('Pedestal').setMesh(base.toMesh(doc, 'Pedestal', baseMat)));
    const b = new Geo();
    b.sphere(0, 1.72, 0, 0.095, 0.115, 0.10, 10);
    for (const sx of [-1, 1]) {
      b.tube([sx * 0.09, 0.22, 0], [sx * 0.09, 0.96, 0], 0.048, 8);
      b.tube([sx * 0.20, 1.48, 0], [sx * 0.24, 1.02, -0.05], 0.036, 8);
    }
    root.addChild(doc.createNode('Body').setMesh(b.toMesh(doc, 'Body', bodyMat)));
    const dress = new Geo().lathe([[0.64, 0.28], [0.96, 0.15], [1.22, 0.12], [1.50, 0.19], [1.56, 0.08]], 18, 'y');
    root.addChild(doc.createNode('Outfit').setMesh(dress.toMesh(doc, 'Outfit', dressMat)));
    await save(doc, 'models/mannequin.glb');
  }

  // 5. Mall Atrium Seating Bench + Electronics Table + Arcade Cabinet
  {
    const doc = new Document();
    const scene = doc.createScene('MallBench');
    const root = doc.createNode('BenchRoot');
    scene.addChild(root);
    const oak = mat(doc, 'OakWood', { color: [0.58, 0.40, 0.25, 1], roughness: 0.55 });
    const steel = mat(doc, 'Steel', { color: [0.24, 0.27, 0.31, 1], metallic: 0.78, roughness: 0.32 });
    const seat = new Geo().box(0, 0.46, 0, 2.2, 0.08, 0.62);
    const legs = new Geo().box(-0.88, 0.22, 0, 0.10, 0.44, 0.54).box(0.88, 0.22, 0, 0.10, 0.44, 0.54);
    root.addChild(doc.createNode('Seat').setMesh(seat.toMesh(doc, 'Seat', oak)));
    root.addChild(doc.createNode('Legs').setMesh(legs.toMesh(doc, 'Legs', steel)));
    await save(doc, 'models/mall_bench.glb');
  }

  // 6. HyperMart Delivery Van (-Z forward, watertight cab + cargo + driver)
  {
    const doc = new Document();
    buildFourWheeler(doc, {
      name: 'HyperMartDeliveryVan', track: 1.76, wr: 0.36, ww: 0.24, fAxle: -1.62, rAxle: 1.48,
      mirrorY: 1.38, mirrorZ: -1.48, lightY: 0.72, driverY: 0.92, driverZ: -1.18,
      sections: [
        { z: -2.42, w: 1.88, yb: 0.28, yw: 1.04, yr: 1.08, cab: 0.92 },
        { z: -1.85, w: 1.98, yb: 0.26, yw: 1.24, yr: 1.88, cab: 0.90 },
        { z: -0.78, w: 2.02, yb: 0.26, yw: 1.24, yr: 2.28, cab: 0.96 },
        { z: 2.32,  w: 2.02, yb: 0.26, yw: 1.24, yr: 2.28, cab: 0.96 },
        { z: 2.48,  w: 1.96, yb: 0.28, yw: 1.18, yr: 2.20, cab: 0.95 },
      ],
      glass: [
        { z: -1.92, w: 1.96, yw: 1.24, yr: 1.32 },
        { z: -1.52, w: 1.98, yw: 1.24, yr: 1.82 },
        { z: -0.96, w: 1.98, yw: 1.24, yr: 1.82 },
      ],
    }, [0.95, 0.96, 0.98]);
    await save(doc, 'vehicles/hypermart_delivery_van.glb');
  }

  // 7. Floor-3 TechZone Electronics Display Table (Phones & Laptops)
  {
    const doc = new Document();
    const scene = doc.createScene('ElectronicsTable');
    const root = doc.createNode('ElectronicsTableRoot');
    scene.addChild(root);
    const oak = mat(doc, 'TableTop', { color: [0.85, 0.78, 0.68, 1], roughness: 0.42 });
    const slate = mat(doc, 'SlateBase', { color: [0.14, 0.16, 0.19, 1], metallic: 0.45, roughness: 0.45 });
    const screen = mat(doc, 'DemoScreen', { color: [0.16, 0.48, 0.85, 1], emissive: [0.22, 0.55, 0.95], roughness: 0.15 });
    const t = new Geo().box(0, 0.86, 0, 2.8, 0.08, 1.05);
    const b = new Geo().box(-1.05, 0.42, 0, 0.16, 0.84, 0.84).box(1.05, 0.42, 0, 0.16, 0.84, 0.84);
    const d = new Geo();
    for (let i = -2; i <= 2; i++) {
      d.box(i * 0.50, 0.92, 0.14, 0.18, 0.03, 0.30);
      d.box(i * 0.50, 1.06, -0.22, 0.32, 0.22, 0.03);
    }
    root.addChild(doc.createNode('Top').setMesh(t.toMesh(doc, 'Top', oak)));
    root.addChild(doc.createNode('Base').setMesh(b.toMesh(doc, 'Base', slate)));
    root.addChild(doc.createNode('Devices').setMesh(d.toMesh(doc, 'Devices', screen)));
    await save(doc, 'models/electronics_table.glb');
  }

  // 8. Floor-3 HomePlus 4K OLED TV Wall Display
  {
    const doc = new Document();
    const scene = doc.createScene('TVDisplay');
    const root = doc.createNode('TVDisplayRoot');
    scene.addChild(root);
    const frame = mat(doc, 'TVFrame', { color: [0.08, 0.09, 0.11, 1], metallic: 0.55, roughness: 0.32 });
    const panel = mat(doc, 'TVPanel', { color: [0.12, 0.42, 0.78, 1], emissive: [0.24, 0.56, 0.88], roughness: 0.12 });
    const stand = new Geo().box(0, 0.44, 0, 2.2, 0.88, 0.54).box(0, 1.56, -0.05, 2.1, 1.18, 0.06);
    const scr = new Geo().box(0, 1.56, -0.01, 1.98, 1.08, 0.03);
    root.addChild(doc.createNode('Cabinet').setMesh(stand.toMesh(doc, 'Cabinet', frame)));
    root.addChild(doc.createNode('Screen').setMesh(scr.toMesh(doc, 'Screen', panel)));
    await save(doc, 'models/tv_display.glb');
  }

  // 9. Floor-3 Home Appliance Washer/Refrigerator Unit
  {
    const doc = new Document();
    const scene = doc.createScene('ApplianceWasher');
    const root = doc.createNode('WasherRoot');
    scene.addChild(root);
    const steel = mat(doc, 'BrushSteel', { color: [0.80, 0.82, 0.85, 1], metallic: 0.72, roughness: 0.28 });
    const door = mat(doc, 'DrumDoor', { color: [0.10, 0.14, 0.20, 0.9], metallic: 0.4, roughness: 0.14 });
    const b = new Geo().box(0, 0.54, 0, 0.74, 1.08, 0.68);
    const d = new Geo().lathe([[-0.35, 0.24], [-0.36, 0.24], [-0.36, 0.04], [-0.35, 0.04]], 20, 'y');
    d.box(0, 0.96, 0.35, 0.68, 0.14, 0.03);
    root.addChild(doc.createNode('Body').setMesh(b.toMesh(doc, 'Body', steel)));
    root.addChild(doc.createNode('Door').setMesh(d.toMesh(doc, 'Door', door)));
    await save(doc, 'models/appliance_washer.glb');
  }

  // 10. Floor-3 CinePlex Arcade Cabinet
  {
    const doc = new Document();
    const scene = doc.createScene('ArcadeCabinet');
    const root = doc.createNode('ArcadeRoot');
    scene.addChild(root);
    const cab = mat(doc, 'ArcadeCab', { color: [0.12, 0.14, 0.26, 1], roughness: 0.46 });
    const neon = mat(doc, 'ArcadeScreen', { color: [0.95, 0.32, 0.65, 1], emissive: [0.92, 0.28, 0.62], roughness: 0.16 });
    const c = new Geo().box(0, 0.95, 0, 0.76, 1.90, 0.78);
    const s = new Geo().box(0, 1.28, 0.40, 0.60, 0.48, 0.04).box(0, 1.78, 0.40, 0.66, 0.16, 0.04);
    root.addChild(doc.createNode('Cabinet').setMesh(c.toMesh(doc, 'Cabinet', cab)));
    root.addChild(doc.createNode('Neon').setMesh(s.toMesh(doc, 'Neon', neon)));
    await save(doc, 'models/arcade_cabinet.glb');
  }
}

await buildVehicles();
await buildMallProps();
console.log('V5 Indian vehicle and mall prop GLBs built.');
