#!/usr/bin/env node
/**
 * HyperMart 3D v4.0 Custom PBR GLB Asset Authoring Pipeline
 * Generates multi-part, UV-mapped, smooth-shaded, Meshopt-compressed GLB models
 * for vehicles (with steerable/spinning wheel nodes), retail fixtures, and
 * 11 grocery packaging templates using @gltf-transform/core.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsClearcoat, KHRMaterialsTransmission, KHRMaterialsIOR } from '@gltf-transform/extensions';
import { dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets');

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// ---------- Geometry Helpers ----------
class GeoBuilder {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.uv = [];
    this.idx = [];
  }

  addVertex(px, py, pz, nx, ny, nz, u, v) {
    const i = this.pos.length / 3;
    this.pos.push(px, py, pz);
    this.norm.push(nx, ny, nz);
    this.uv.push(u, v);
    return i;
  }

  addTri(a, b, c) {
    this.idx.push(a, b, c);
  }

  addQuad(a, b, c, d) {
    this.idx.push(a, b, c, a, c, d);
  }

  // Smooth box with beveled edges or clean flat normals
  addBox(cx, cy, cz, w, h, d, bevel = 0) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    if (bevel <= 0) {
      const faces = [
        [[0, 0, 1], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]],
        [[0, 0, -1], [hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]],
        [[1, 0, 0], [hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]],
        [[-1, 0, 0], [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]],
        [[0, 1, 0], [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]],
        [[0, -1, 0], [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]],
      ];
      for (const [n, p0, p1, p2, p3] of faces) {
        const i0 = this.addVertex(cx + p0[0], cy + p0[1], cz + p0[2], n[0], n[1], n[2], 0, 0);
        const i1 = this.addVertex(cx + p1[0], cy + p1[1], cz + p1[2], n[0], n[1], n[2], 1, 0);
        const i2 = this.addVertex(cx + p2[0], cy + p2[1], cz + p2[2], n[0], n[1], n[2], 1, 1);
        const i3 = this.addVertex(cx + p3[0], cy + p3[1], cz + p3[2], n[0], n[1], n[2], 0, 1);
        this.addQuad(i0, i1, i2, i3);
      }
      return this;
    }
    // Beveled superellipsoid-like smooth box via 3D grid subdivision
    const seg = 4;
    const pts = [];
    for (let iz = 0; iz <= seg; iz++) {
      for (let iy = 0; iy <= seg; iy++) {
        for (let ix = 0; ix <= seg; ix++) {
          pts.push([ix, iy, iz]);
        }
      }
    }
    // Build lofted rounded prism along Z
    const b = Math.min(bevel, hw * 0.4, hh * 0.4, hd * 0.4);
    const ringPts = [];
    const corners = [
      [hw - b, hh - b, 0, Math.PI / 2],
      [-(hw - b), hh - b, Math.PI / 2, Math.PI],
      [-(hw - b), -(hh - b), Math.PI, Math.PI * 1.5],
      [hw - b, -(hh - b), Math.PI * 1.5, Math.PI * 2],
    ];
    for (const [ox, oy, a0, a1] of corners) {
      for (let k = 0; k <= 3; k++) {
        const a = a0 + ((a1 - a0) * k) / 3;
        ringPts.push([ox + Math.cos(a) * b, oy + Math.sin(a) * b, Math.cos(a), Math.sin(a)]);
      }
    }
    const zSlices = [
      [-hd, 0.72],
      [-hd + b * 0.7, 0.94],
      [-hd + b * 1.6, 1.0],
      [hd - b * 1.6, 1.0],
      [hd - b * 0.7, 0.94],
      [hd, 0.72],
    ];
    const grid = [];
    for (let j = 0; j < zSlices.length; j++) {
      const [zz, sc] = zSlices[j];
      const row = [];
      for (let i = 0; i < ringPts.length; i++) {
        const [rx, ry, nx, ny] = ringPts[i];
        const nz = j === 0 ? -0.6 : j === zSlices.length - 1 ? 0.6 : 0;
        const len = Math.hypot(nx, ny, nz) || 1;
        // Map UVs cleanly along X and Y on front/back faces; edge-clamp on sides
        const u = Math.max(0.02, Math.min(0.98, rx / w + 0.5));
        const v = Math.max(0.02, Math.min(0.98, 0.5 - ry / h));
        row.push(this.addVertex(cx + rx * sc, cy + ry * sc, cz + zz, nx / len, ny / len, nz / len, u, v));
      }
      grid.push(row);
    }
    for (let j = 0; j < grid.length - 1; j++) {
      for (let i = 0; i < ringPts.length; i++) {
        const ni = (i + 1) % ringPts.length;
        this.addQuad(grid[j][i], grid[j][ni], grid[j + 1][ni], grid[j + 1][i]);
      }
    }
    // End caps with upright planar UVs (front +Z and back -Z)
    for (const [row, zz, nz] of [[grid[0], -hd, -1], [grid[grid.length - 1], hd, 1]]) {
      const cIdx = this.addVertex(cx, cy, cz + zz, 0, 0, nz, 0.5, 0.5);
      for (let i = 0; i < ringPts.length; i++) {
        const ni = (i + 1) % ringPts.length;
        if (nz > 0) this.addTri(cIdx, row[i], row[ni]);
        else this.addTri(cIdx, row[ni], row[i]);
      }
    }
    return this;
  }

  // Lofted cross-sections along Z: sections = [{ z, profile: [[x,y], ...] }]
  addLoft(sections, closedLoop = true, capEnds = true) {
    const nRing = sections[0].profile.length;
    const rings = [];
    for (let j = 0; j < sections.length; j++) {
      const { z, profile } = sections[j];
      const vCoord = j / Math.max(1, sections.length - 1);
      const row = [];
      for (let i = 0; i < nRing; i++) {
        const prev = profile[(i - 1 + nRing) % nRing];
        const next = profile[(i + 1) % nRing];
        const tx = next[0] - prev[0];
        const ty = next[1] - prev[1];
        const len = Math.hypot(tx, ty) || 1;
        const nx = ty / len;
        const ny = -tx / len;
        row.push(this.addVertex(profile[i][0], profile[i][1], z, nx, ny, 0, i / nRing, vCoord));
      }
      rings.push(row);
    }
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < (closedLoop ? nRing : nRing - 1); i++) {
        const ni = (i + 1) % nRing;
        this.addQuad(rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]);
      }
    }
    if (capEnds && closedLoop) {
      for (const [sec, ring, nz] of [[sections[0], rings[0], -1], [sections[sections.length - 1], rings[rings.length - 1], 1]]) {
        const cx = sec.profile.reduce((s, p) => s + p[0], 0) / nRing;
        const cy = sec.profile.reduce((s, p) => s + p[1], 0) / nRing;
        const ci = this.addVertex(cx, cy, sec.z, 0, 0, nz, 0.5, 0.5);
        for (let i = 0; i < nRing; i++) {
          const ni = (i + 1) % nRing;
          if (nz > 0) this.addTri(ci, ring[i], ring[ni]);
          else this.addTri(ci, ring[ni], ring[i]);
        }
      }
    }
    this.recomputeNormals();
    return this;
  }

  // Lathe along Y axis: profile = [[y, r], ...]
  addLathe(profile, steps = 28, axis = 'y', offset = [0, 0, 0], scaleXZ = [1, 1]) {
    const rings = [];
    for (let j = 0; j < profile.length; j++) {
      const [h, r] = profile[j];
      const v = j / Math.max(1, profile.length - 1);
      const row = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = u * Math.PI * 2;
        const c = Math.cos(ang) * r * scaleXZ[0];
        const s = Math.sin(ang) * r * scaleXZ[1];
        let px, py, pz, nx, ny, nz;
        if (axis === 'y') {
          px = offset[0] + c; py = offset[1] + h; pz = offset[2] + s;
          nx = Math.cos(ang); ny = 0; nz = Math.sin(ang);
        } else if (axis === 'x') {
          px = offset[0] + h; py = offset[1] + c; pz = offset[2] + s;
          nx = 0; ny = Math.cos(ang); nz = Math.sin(ang);
        } else {
          px = offset[0] + c; py = offset[1] + s; pz = offset[2] + h;
          nx = Math.cos(ang); ny = Math.sin(ang); nz = 0;
        }
        row.push(this.addVertex(px, py, pz, nx, ny, nz, u, v));
      }
      rings.push(row);
    }
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < steps; i++) {
        this.addQuad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]);
      }
    }
    this.recomputeNormals();
    return this;
  }

  // Tube / Rod between two 3D points
  addTube(a, b, r, steps = 12) {
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const len = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / len, dy = vy / len, dz = vz / len;
    const up = Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    // q = normalize(cross(d, up))
    let qx = dy * up[2] - dz * up[1], qy = dz * up[0] - dx * up[2], qz = dx * up[1] - dy * up[0];
    const ql = Math.hypot(qx, qy, qz) || 1;
    qx /= ql; qy /= ql; qz /= ql;
    // u = cross(d, q)
    const ux = dy * qz - dz * qy, uy = dz * qx - dx * qz, uz = dx * qy - dy * qx;
    const r0 = [], r1 = [];
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = qx * ca + ux * sa, ny = qy * ca + uy * sa, nz = qz * ca + uz * sa;
      r0.push(this.addVertex(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, i / steps, 0));
      r1.push(this.addVertex(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, i / steps, 1));
    }
    for (let i = 0; i < steps; i++) {
      this.addQuad(r0[i], r0[i + 1], r1[i + 1], r1[i]);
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
      this.norm[i] = n[i] / l;
      this.norm[i + 1] = n[i + 1] / l;
      this.norm[i + 2] = n[i + 2] / l;
    }
  }

  toMesh(doc, name, material) {
    const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
    const posAcc = doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.pos)).setBuffer(buf);
    const normAcc = doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.norm)).setBuffer(buf);
    const uvAcc = doc.createAccessor().setType('VEC2').setArray(new Float32Array(this.uv)).setBuffer(buf);
    const idxAcc = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(this.idx)).setBuffer(buf);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', posAcc)
      .setAttribute('NORMAL', normAcc)
      .setAttribute('TEXCOORD_0', uvAcc)
      .setIndices(idxAcc)
      .setMaterial(material);
    return doc.createMesh(name).addPrimitive(prim);
  }
}

function makeMat(doc, name, { color = [1, 1, 1, 1], metallic = 0.0, roughness = 0.5, emissive = [0, 0, 0], clearcoat = 0, transmission = 0, ior = 1.5, doubleSided = false }) {
  const mat = doc.createMaterial(name)
    .setBaseColorFactor(color)
    .setMetallicFactor(metallic)
    .setRoughnessFactor(roughness)
    .setEmissiveFactor(emissive)
    .setDoubleSided(doubleSided);
  if (transmission > 0) {
    mat.setAlphaMode('BLEND');
    const tr = doc.createExtension(KHRMaterialsTransmission).createTransmission().setTransmissionFactor(transmission);
    mat.setExtension('KHR_materials_transmission', tr);
    const iorExt = doc.createExtension(KHRMaterialsIOR).createIOR().setIOR(ior);
    mat.setExtension('KHR_materials_ior', iorExt);
  }
  if (clearcoat > 0) {
    const cc = doc.createExtension(KHRMaterialsClearcoat).createClearcoat().setClearcoatFactor(clearcoat).setClearcoatRoughnessFactor(0.08);
    mat.setExtension('KHR_materials_clearcoat', cc);
  }
  return mat;
}

async function saveDoc(doc, relPath) {
  const outPath = path.join(OUT, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await doc.transform(dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(outPath, doc);
  const bytes = fs.statSync(outPath).size;
  console.log(`Built ${relPath} (${(bytes / 1024).toFixed(1)} KB)`);
}

// =========================================================================
// 1. REALISTIC MULTI-PART VEHICLES (Sedan, SUV, Hatchback, Motorcycle, Van)
// =========================================================================
function buildWheelAssembly(doc, parentNode, name, radius, width, mats) {
  const wheelNode = doc.createNode(name);
  parentNode.addChild(wheelNode);

  // Treaded rubber tyre (torus-like profile along X)
  const tyre = new GeoBuilder();
  const rIn = radius * 0.64;
  const hw = width * 0.5;
  tyre.addLathe([
    [-hw * 0.85, rIn], [-hw, rIn + 0.03], [-hw * 0.92, radius],
    [0, radius * 1.015],
    [hw * 0.92, radius], [hw, rIn + 0.03], [hw * 0.85, rIn], [-hw * 0.85, rIn]
  ], 28, 'x');
  wheelNode.addChild(doc.createNode(`${name}_Tyre`).setMesh(tyre.toMesh(doc, `${name}_Tyre`, mats.tyre)));

  // Alloy rim & multi-spoke star + brake disc
  const rim = new GeoBuilder();
  rim.addLathe([
    [-hw * 0.65, rIn * 0.95], [-hw * 0.45, rIn], [hw * 0.55, rIn], [hw * 0.72, rIn * 0.92],
    [hw * 0.68, rIn * 0.35], [hw * 0.75, rIn * 0.28], [hw * 0.75, 0], [-hw * 0.65, 0]
  ], 24, 'x');
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const sy = Math.cos(a) * rIn * 0.86, sz = Math.sin(a) * rIn * 0.86;
    rim.addTube([hw * 0.56, 0, 0], [hw * 0.66, sy, sz], 0.022, 8);
  }
  wheelNode.addChild(doc.createNode(`${name}_Rim`).setMesh(rim.toMesh(doc, `${name}_Rim`, mats.alloy)));

  const disc = new GeoBuilder();
  disc.addLathe([[-0.015, rIn * 0.72], [0.015, rIn * 0.72], [0.015, 0], [-0.015, 0]], 20, 'x');
  wheelNode.addChild(doc.createNode(`${name}_Disc`).setMesh(disc.toMesh(doc, `${name}_Disc`, mats.brake)));
}

function addVehicleProfileBody(doc, root, spec, mats) {
  // spec.sections: [{ z, w, yBot, yWaist, yRoof, cabinRatio }]
  const body = new GeoBuilder();
  const bodySecs = spec.sections.map((s) => {
    const hw = s.w / 2;
    const ch = hw * (s.cabinRatio ?? 0.82);
    return {
      z: s.z,
      profile: [
        [-hw * 0.92, s.yBot],
        [-hw, s.yBot + 0.14],
        [-hw * 0.98, s.yWaist],
        [-ch, s.yRoof - 0.05],
        [-ch * 0.78, s.yRoof],
        [ch * 0.78, s.yRoof],
        [ch, s.yRoof - 0.05],
        [hw * 0.98, s.yWaist],
        [hw, s.yBot + 0.14],
        [hw * 0.92, s.yBot],
      ],
    };
  });
  body.addLoft(bodySecs, true, true);
  root.addChild(doc.createNode('BodyPaint').setMesh(body.toMesh(doc, 'BodyPaint', mats.paint)));

  // Lower rocker trim & bumpers + grille
  const trim = new GeoBuilder();
  const fz = spec.sections[0].z;
  const bz = spec.sections[spec.sections.length - 1].z;
  const wMax = Math.max(...spec.sections.map((s) => s.w));
  trim.addBox(0, spec.sections[0].yBot + 0.08, fz + 0.02, wMax * 0.84, 0.16, 0.12, 0.03);
  trim.addBox(0, spec.sections[0].yBot + 0.08, bz - 0.02, wMax * 0.84, 0.16, 0.12, 0.03);
  // Front radiator grille
  trim.addBox(0, spec.sections[0].yBot + 0.25, fz - 0.02, wMax * 0.46, 0.20, 0.06, 0.02);
  // Side mirrors
  for (const side of [-1, 1]) {
    trim.addBox(side * (wMax * 0.53), spec.mirrorY, spec.mirrorZ, 0.17, 0.10, 0.12, 0.03);
    trim.addTube([side * (wMax * 0.45), spec.mirrorY - 0.02, spec.mirrorZ], [side * (wMax * 0.51), spec.mirrorY, spec.mirrorZ], 0.018, 6);
  }
  root.addChild(doc.createNode('TrimAndMirrors').setMesh(trim.toMesh(doc, 'TrimAndMirrors', mats.trim)));

  // Tinted Glass Cabin (windshield, side glass, rear glass)
  const glass = new GeoBuilder();
  const glassSecs = spec.glassSections.map((s) => {
    const hw = s.w / 2;
    const ch = hw * (s.cabinRatio ?? 0.80);
    return {
      z: s.z,
      profile: [
        [-hw, s.yWaist],
        [-ch, s.yRoof - 0.04],
        [ch, s.yRoof - 0.04],
        [hw, s.yWaist],
      ],
    };
  });
  glass.addLoft(glassSecs, true, true);
  root.addChild(doc.createNode('Glass').setMesh(glass.toMesh(doc, 'Glass', mats.glass)));

  // LED Headlights & Taillights
  const hl = new GeoBuilder();
  const tl = new GeoBuilder();
  for (const side of [-1, 1]) {
    hl.addBox(side * (wMax * 0.34), spec.lightY, fz + 0.02, 0.26, 0.10, 0.08, 0.02);
    tl.addBox(side * (wMax * 0.34), spec.lightY + 0.06, bz - 0.02, 0.30, 0.09, 0.07, 0.02);
  }
  tl.addBox(0, spec.lightY + 0.06, bz - 0.02, wMax * 0.55, 0.04, 0.05, 0.01);
  root.addChild(doc.createNode('Headlights').setMesh(hl.toMesh(doc, 'Headlights', mats.headlight)));
  root.addChild(doc.createNode('Taillights').setMesh(tl.toMesh(doc, 'Taillights', mats.taillight)));

  // Wheels (Front steerable + Rear fixed)
  const wheelCoords = [
    ['Wheel_FL', -spec.track / 2, spec.wheelR, spec.frontAxle],
    ['Wheel_FR', spec.track / 2, spec.wheelR, spec.frontAxle],
    ['Wheel_RL', -spec.track / 2, spec.wheelR, spec.rearAxle],
    ['Wheel_RR', spec.track / 2, spec.wheelR, spec.rearAxle],
  ];
  for (const [wName, wx, wy, wz] of wheelCoords) {
    const pivot = doc.createNode(wName.replace('Wheel_', 'Steer_')).setTranslation([wx, wy, wz]);
    root.addChild(pivot);
    buildWheelAssembly(doc, pivot, wName, spec.wheelR, spec.wheelW, mats);
    if (wx < 0) pivot.setRotation([0, 1, 0, 0]); // flip left wheel rim outward
  }
}

async function buildVehicles() {
  const createVehicleMats = (doc, paintRGB) => ({
    paint: makeMat(doc, 'CarPaint', { color: [...paintRGB, 1], metallic: 0.78, roughness: 0.20, clearcoat: 1.0 }),
    trim: makeMat(doc, 'CarTrim', { color: [0.09, 0.10, 0.12, 1], metallic: 0.35, roughness: 0.48 }),
    glass: makeMat(doc, 'CarGlass', { color: [0.10, 0.16, 0.22, 0.55], metallic: 0.1, roughness: 0.05, transmission: 0.65, ior: 1.52 }),
    tyre: makeMat(doc, 'TyreRubber', { color: [0.06, 0.06, 0.07, 1], metallic: 0.02, roughness: 0.85 }),
    alloy: makeMat(doc, 'AlloyRim', { color: [0.80, 0.83, 0.87, 1], metallic: 0.92, roughness: 0.22 }),
    brake: makeMat(doc, 'BrakeDisc', { color: [0.45, 0.47, 0.50, 1], metallic: 0.85, roughness: 0.38 }),
    headlight: makeMat(doc, 'HeadlightEmissive', { color: [1, 0.98, 0.92, 1], emissive: [3.2, 3.0, 2.5], roughness: 0.1 }),
    taillight: makeMat(doc, 'TaillightEmissive', { color: [0.95, 0.08, 0.08, 1], emissive: [2.6, 0.15, 0.12], roughness: 0.15 }),
  });

  // 1. Modern Sedan (Ref 3 silver/champagne sedan)
  {
    const doc = new Document();
    const scene = doc.createScene('Sedan');
    const root = doc.createNode('SedanRoot');
    scene.addChild(root);
    addVehicleProfileBody(doc, root, {
      track: 1.62, wheelR: 0.33, wheelW: 0.23, frontAxle: -1.36, rearAxle: 1.32,
      mirrorY: 0.94, mirrorZ: -0.62, lightY: 0.62,
      sections: [
        { z: -2.22, w: 1.56, yBot: 0.24, yWaist: 0.68, yRoof: 0.72, cabinRatio: 0.85 },
        { z: -1.65, w: 1.78, yBot: 0.21, yWaist: 0.84, yRoof: 0.88, cabinRatio: 0.88 },
        { z: -0.95, w: 1.82, yBot: 0.20, yWaist: 0.92, yRoof: 0.97, cabinRatio: 0.88 },
        { z: -0.35, w: 1.82, yBot: 0.20, yWaist: 0.94, yRoof: 1.44, cabinRatio: 0.76 },
        { z: 0.65,  w: 1.82, yBot: 0.20, yWaist: 0.96, yRoof: 1.44, cabinRatio: 0.76 },
        { z: 1.45,  w: 1.78, yBot: 0.21, yWaist: 1.00, yRoof: 1.04, cabinRatio: 0.86 },
        { z: 2.18,  w: 1.62, yBot: 0.25, yWaist: 0.95, yRoof: 0.98, cabinRatio: 0.84 },
      ],
      glassSections: [
        { z: -0.90, w: 1.46, yWaist: 0.96, yRoof: 1.00, cabinRatio: 0.88 },
        { z: -0.35, w: 1.54, yWaist: 0.96, yRoof: 1.41, cabinRatio: 0.78 },
        { z: 0.62,  w: 1.54, yWaist: 0.98, yRoof: 1.41, cabinRatio: 0.78 },
        { z: 1.32,  w: 1.44, yWaist: 1.02, yRoof: 1.06, cabinRatio: 0.85 },
      ],
    }, createVehicleMats(doc, [0.74, 0.76, 0.79]));
    await saveDoc(doc, 'vehicles/sedan_modern.glb');
  }

  // 2. Modern Crossover SUV (Ref 1 silver SUV)
  {
    const doc = new Document();
    const scene = doc.createScene('SUV');
    const root = doc.createNode('SUVRoot');
    scene.addChild(root);
    addVehicleProfileBody(doc, root, {
      track: 1.70, wheelR: 0.37, wheelW: 0.26, frontAxle: -1.40, rearAxle: 1.38,
      mirrorY: 1.08, mirrorZ: -0.65, lightY: 0.76,
      sections: [
        { z: -2.26, w: 1.68, yBot: 0.28, yWaist: 0.82, yRoof: 0.86, cabinRatio: 0.86 },
        { z: -1.65, w: 1.88, yBot: 0.26, yWaist: 0.98, yRoof: 1.02, cabinRatio: 0.89 },
        { z: -0.98, w: 1.92, yBot: 0.25, yWaist: 1.06, yRoof: 1.12, cabinRatio: 0.89 },
        { z: -0.35, w: 1.92, yBot: 0.25, yWaist: 1.08, yRoof: 1.68, cabinRatio: 0.80 },
        { z: 1.25,  w: 1.92, yBot: 0.25, yWaist: 1.10, yRoof: 1.66, cabinRatio: 0.80 },
        { z: 1.95,  w: 1.86, yBot: 0.28, yWaist: 1.10, yRoof: 1.56, cabinRatio: 0.78 },
        { z: 2.25,  w: 1.72, yBot: 0.30, yWaist: 1.04, yRoof: 1.10, cabinRatio: 0.84 },
      ],
      glassSections: [
        { z: -0.94, w: 1.56, yWaist: 1.10, yRoof: 1.14, cabinRatio: 0.88 },
        { z: -0.35, w: 1.64, yWaist: 1.10, yRoof: 1.64, cabinRatio: 0.81 },
        { z: 1.25,  w: 1.64, yWaist: 1.12, yRoof: 1.62, cabinRatio: 0.81 },
        { z: 1.92,  w: 1.50, yWaist: 1.12, yRoof: 1.48, cabinRatio: 0.79 },
      ],
    }, createVehicleMats(doc, [0.35, 0.44, 0.56]));
    await saveDoc(doc, 'vehicles/suv_modern.glb');
  }

  // 3. Modern 5-Door Hatchback
  {
    const doc = new Document();
    const scene = doc.createScene('Hatchback');
    const root = doc.createNode('HatchbackRoot');
    scene.addChild(root);
    addVehicleProfileBody(doc, root, {
      track: 1.56, wheelR: 0.31, wheelW: 0.21, frontAxle: -1.20, rearAxle: 1.16,
      mirrorY: 0.94, mirrorZ: -0.52, lightY: 0.62,
      sections: [
        { z: -1.90, w: 1.50, yBot: 0.22, yWaist: 0.66, yRoof: 0.70, cabinRatio: 0.85 },
        { z: -1.40, w: 1.72, yBot: 0.20, yWaist: 0.82, yRoof: 0.86, cabinRatio: 0.88 },
        { z: -0.85, w: 1.76, yBot: 0.19, yWaist: 0.90, yRoof: 0.95, cabinRatio: 0.88 },
        { z: -0.30, w: 1.76, yBot: 0.19, yWaist: 0.92, yRoof: 1.46, cabinRatio: 0.78 },
        { z: 0.95,  w: 1.74, yBot: 0.19, yWaist: 0.95, yRoof: 1.44, cabinRatio: 0.78 },
        { z: 1.62,  w: 1.68, yBot: 0.22, yWaist: 0.94, yRoof: 1.24, cabinRatio: 0.78 },
        { z: 1.85,  w: 1.54, yBot: 0.24, yWaist: 0.88, yRoof: 0.96, cabinRatio: 0.84 },
      ],
      glassSections: [
        { z: -0.82, w: 1.42, yWaist: 0.94, yRoof: 0.98, cabinRatio: 0.88 },
        { z: -0.30, w: 1.50, yWaist: 0.94, yRoof: 1.43, cabinRatio: 0.79 },
        { z: 0.95,  w: 1.48, yWaist: 0.96, yRoof: 1.41, cabinRatio: 0.79 },
        { z: 1.58,  w: 1.38, yWaist: 0.96, yRoof: 1.20, cabinRatio: 0.80 },
      ],
    }, createVehicleMats(doc, [0.72, 0.18, 0.22]));
    await saveDoc(doc, 'vehicles/hatchback_modern.glb');
  }

  // 4. HyperMart Express Delivery Van
  {
    const doc = new Document();
    const scene = doc.createScene('DeliveryVan');
    const root = doc.createNode('VanRoot');
    scene.addChild(root);
    addVehicleProfileBody(doc, root, {
      track: 1.74, wheelR: 0.36, wheelW: 0.24, frontAxle: -1.55, rearAxle: 1.48,
      mirrorY: 1.26, mirrorZ: -1.25, lightY: 0.72,
      sections: [
        { z: -2.45, w: 1.80, yBot: 0.26, yWaist: 0.92, yRoof: 0.96, cabinRatio: 0.92 },
        { z: -1.85, w: 1.96, yBot: 0.25, yWaist: 1.12, yRoof: 1.20, cabinRatio: 0.94 },
        { z: -1.25, w: 2.00, yBot: 0.24, yWaist: 1.16, yRoof: 2.18, cabinRatio: 0.90 },
        { z: 0.40,  w: 2.02, yBot: 0.24, yWaist: 1.16, yRoof: 2.22, cabinRatio: 0.93 },
        { z: 2.35,  w: 2.00, yBot: 0.26, yWaist: 1.16, yRoof: 2.20, cabinRatio: 0.93 },
        { z: 2.48,  w: 1.88, yBot: 0.28, yWaist: 1.12, yRoof: 2.12, cabinRatio: 0.91 },
      ],
      glassSections: [
        { z: -1.82, w: 1.68, yWaist: 1.20, yRoof: 1.26, cabinRatio: 0.93 },
        { z: -1.24, w: 1.76, yWaist: 1.20, yRoof: 2.04, cabinRatio: 0.90 },
        { z: -0.60, w: 1.76, yWaist: 1.20, yRoof: 2.04, cabinRatio: 0.90 },
      ],
    }, createVehicleMats(doc, [0.92, 0.94, 0.96]));
    await saveDoc(doc, 'vehicles/hypermart_van.glb');
  }

  // 5. Modern Commuter / Delivery Motorcycle (Ref 1 parked black bike with top box)
  {
    const doc = new Document();
    const scene = doc.createScene('Motorcycle');
    const root = doc.createNode('MotoRoot');
    scene.addChild(root);
    const mats = createVehicleMats(doc, [0.12, 0.13, 0.16]);
    const chrome = makeMat(doc, 'Chrome', { color: [0.88, 0.90, 0.92, 1], metallic: 0.96, roughness: 0.15 });

    // Front wheel + fork steerable assembly
    const steer = doc.createNode('Steer_Fork');
    steer.setTranslation([0, 0.31, -0.68]);
    root.addChild(steer);
    buildWheelAssembly(doc, steer, 'Wheel_F', 0.31, 0.11, mats);
    const fork = new GeoBuilder();
    for (const sx of [-0.09, 0.09]) fork.addTube([sx, 0, 0], [sx, 0.68, 0.22], 0.022, 10);
    fork.addTube([-0.34, 0.68, 0.22], [0.34, 0.68, 0.22], 0.018, 10); // handlebars
    steer.addChild(doc.createNode('FrontFork').setMesh(fork.toMesh(doc, 'FrontFork', chrome)));
    const hl = new GeoBuilder().addLathe([[-0.08, 0], [-0.05, 0.09], [0.06, 0.09], [0.08, 0]], 18, 'z', [0, 0.56, -0.02]);
    steer.addChild(doc.createNode('Headlight_F').setMesh(hl.toMesh(doc, 'Headlight_F', mats.headlight)));

    // Rear wheel
    const rear = doc.createNode('RearWheelPivot').setTranslation([0, 0.31, 0.68]);
    root.addChild(rear);
    buildWheelAssembly(doc, rear, 'Wheel_R', 0.31, 0.13, mats);

    // Sculpted lofted motorcycle body, fairing, fuel tank, seat & rear delivery top-box
    const body = new GeoBuilder();
    body.addLoft([
      { z: -0.62, profile: [[-0.14, 0.58], [-0.18, 0.78], [0.0, 0.92], [0.18, 0.78], [0.14, 0.58]] },
      { z: -0.24, profile: [[-0.16, 0.42], [-0.19, 0.84], [0.0, 0.94], [0.19, 0.84], [0.16, 0.42]] },
      { z: 0.08,  profile: [[-0.14, 0.40], [-0.14, 0.78], [0.0, 0.82], [0.14, 0.78], [0.14, 0.40]] },
      { z: 0.48,  profile: [[-0.12, 0.62], [-0.13, 0.80], [0.0, 0.83], [0.13, 0.80], [0.12, 0.62]] },
      { z: 0.78,  profile: [[-0.10, 0.72], [-0.11, 0.85], [0.0, 0.87], [0.11, 0.85], [0.10, 0.72]] },
    ], true, true);
    // Rear delivery top-box
    body.addBox(0, 1.03, 0.72, 0.36, 0.26, 0.34, 0.05);
    root.addChild(doc.createNode('MotoBody').setMesh(body.toMesh(doc, 'MotoBody', mats.paint)));

    const exh = new GeoBuilder();
    exh.addTube([0.16, 0.36, -0.12], [0.20, 0.34, 0.75], 0.036, 12);
    exh.addTube([-0.16, 0.48, 0.45], [-0.18, 0.31, 0.68], 0.022, 10);
    root.addChild(doc.createNode('MotoExhaust').setMesh(exh.toMesh(doc, 'MotoExhaust', chrome)));

    const tl = new GeoBuilder().addBox(0, 0.80, 0.96, 0.16, 0.07, 0.04, 0.01);
    root.addChild(doc.createNode('Taillight_R').setMesh(tl.toMesh(doc, 'Taillight_R', mats.taillight)));

    await saveDoc(doc, 'vehicles/motorcycle_modern.glb');
  }
}

// =========================================================================
// 2. SUPERMARKET FIXTURES (Trolley, Basket, Bag, Scanner, Gondola, Produce, Checkout)
// =========================================================================
async function buildFixtures() {
  // 1. Stainless Steel Shopping Trolley (real-world ~0.58m wide, 0.95m long, 1.02m handle height)
  {
    const doc = new Document();
    const scene = doc.createScene('Trolley');
    const root = doc.createNode('TrolleyRoot');
    scene.addChild(root);
    const chrome = makeMat(doc, 'TrolleyChrome', { color: [0.85, 0.88, 0.90, 1], metallic: 0.94, roughness: 0.18 });
    const redPlastic = makeMat(doc, 'TrolleyRed', { color: [0.76, 0.11, 0.12, 1], metallic: 0.05, roughness: 0.35 });
    const rubber = makeMat(doc, 'CasterRubber', { color: [0.12, 0.12, 0.14, 1], roughness: 0.78 });

    const frame = new GeoBuilder();
    // Base U-frame & upright push posts
    frame.addTube([-0.26, 0.16, -0.46], [0.26, 0.16, -0.46], 0.014, 10);
    frame.addTube([-0.26, 0.16, -0.46], [-0.28, 0.16, 0.44], 0.014, 10);
    frame.addTube([0.26, 0.16, -0.46], [0.28, 0.16, 0.44], 0.014, 10);
    frame.addTube([-0.28, 0.16, 0.44], [0.28, 0.16, 0.44], 0.014, 10);
    // Angled rear uprights to handle
    for (const sx of [-1, 1]) {
      frame.addTube([sx * 0.28, 0.16, 0.44], [sx * 0.29, 0.50, 0.38], 0.014, 10);
      frame.addTube([sx * 0.29, 0.50, 0.38], [sx * 0.28, 1.02, 0.50], 0.014, 10);
      frame.addTube([sx * 0.26, 0.16, -0.35], [sx * 0.24, 0.48, -0.35], 0.013, 10);
    }
    // Basket rim top & bottom
    const bwF = 0.24, bwB = 0.28, yB = 0.48, yT = 0.86, zF = -0.48, zB = 0.38;
    for (const [yy, wf, wb] of [[yB, bwF * 0.9, bwB * 0.92], [yT, bwF, bwB]]) {
      frame.addTube([-wf, yy, zF], [wf, yy, zF], 0.011, 8);
      frame.addTube([-wb, yy, zB], [wb, yy, zB], 0.011, 8);
      frame.addTube([-wf, yy, zF], [-wb, yy, zB], 0.011, 8);
      frame.addTube([wf, yy, zF], [wb, yy, zB], 0.011, 8);
    }
    // Basket vertical & horizontal wire ribs
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const zz = zF + (zB - zF) * t;
      const hw = bwF + (bwB - bwF) * t;
      const hwB = hw * 0.91;
      for (const sx of [-1, 1]) {
        frame.addTube([sx * hwB, yB, zz], [sx * hw, yT, zz], 0.005, 6);
      }
      frame.addTube([-hwB, yB, zz], [hwB, yB, zz], 0.005, 6);
    }
    for (let k = 0; k <= 5; k++) {
      const t = -1 + (2 * k) / 5;
      frame.addTube([t * bwF * 0.9, yB, zF], [t * bwB * 0.92, yB, zB], 0.005, 6);
      frame.addTube([t * bwF * 0.9, yB, zF], [t * bwF, yT, zF], 0.005, 6);
      frame.addTube([t * bwB * 0.92, yB, zB], [t * bwB, yT, zB], 0.005, 6);
    }
    for (const hFrac of [0.33, 0.66]) {
      const yy = yB + (yT - yB) * hFrac;
      const wf = bwF * (0.9 + 0.1 * hFrac), wb = bwB * (0.92 + 0.08 * hFrac);
      frame.addTube([-wf, yy, zF], [wf, yy, zF], 0.005, 6);
      frame.addTube([-wb, yy, zB], [wb, yy, zB], 0.005, 6);
      frame.addTube([-wf, yy, zF], [-wb, yy, zB], 0.005, 6);
      frame.addTube([wf, yy, zF], [wb, yy, zB], 0.005, 6);
    }
    root.addChild(doc.createNode('TrolleyFrame').setMesh(frame.toMesh(doc, 'TrolleyFrame', chrome)));

    // Red ergonomic handle + front corner bumpers
    const red = new GeoBuilder();
    red.addTube([-0.29, 1.02, 0.50], [0.29, 1.02, 0.50], 0.024, 14);
    red.addBox(-bwF, yT, zF, 0.05, 0.05, 0.05, 0.015);
    red.addBox(bwF, yT, zF, 0.05, 0.05, 0.05, 0.015);
    root.addChild(doc.createNode('TrolleyHandle').setMesh(red.toMesh(doc, 'TrolleyHandle', redPlastic)));

    // 4 Swivel Caster Wheels
    for (const [wn, wx, wz] of [['Caster_FL', -0.26, -0.43], ['Caster_FR', 0.26, -0.43], ['Caster_RL', -0.28, 0.42], ['Caster_RR', 0.28, 0.42]]) {
      const wNode = doc.createNode(wn).setTranslation([wx, 0.065, wz]);
      const wb = new GeoBuilder().addLathe([[-0.018, 0], [-0.018, 0.065], [0.018, 0.065], [0.018, 0]], 16, 'x');
      wNode.addChild(doc.createNode(`${wn}_Mesh`).setMesh(wb.toMesh(doc, `${wn}_Mesh`, rubber)));
      root.addChild(wNode);
    }
    await saveDoc(doc, 'models/trolley.glb');
  }

  // 2. HyperMart Kraft Paper Shopping Bag (Ref 5 & 6)
  {
    const doc = new Document();
    const scene = doc.createScene('ShoppingBag');
    const root = doc.createNode('BagRoot');
    scene.addChild(root);
    const kraft = makeMat(doc, 'KraftPaper', { color: [0.68, 0.52, 0.34, 1], roughness: 0.86 });
    const handleMat = makeMat(doc, 'BagCord', { color: [0.18, 0.14, 0.10, 1], roughness: 0.8 });
    const body = new GeoBuilder().addBox(0, 0.20, 0, 0.34, 0.40, 0.18, 0.012);
    root.addChild(doc.createNode('BagBody').setMesh(body.toMesh(doc, 'BagBody', kraft)));
    const handles = new GeoBuilder();
    for (const sz of [-0.06, 0.06]) {
      handles.addTube([-0.08, 0.39, sz], [-0.06, 0.51, sz], 0.007, 8);
      handles.addTube([0.08, 0.39, sz], [0.06, 0.51, sz], 0.007, 8);
      handles.addTube([-0.06, 0.51, sz], [0.06, 0.51, sz], 0.007, 8);
    }
    root.addChild(doc.createNode('BagHandles').setMesh(handles.toMesh(doc, 'BagHandles', handleMat)));
    await saveDoc(doc, 'models/shopping_bag.glb');
  }

  // 3. Handheld Barcode Scanner (Ref 5)
  {
    const doc = new Document();
    const scene = doc.createScene('ScannerGun');
    const root = doc.createNode('ScannerRoot');
    scene.addChild(root);
    const bodyMat = makeMat(doc, 'ScannerBody', { color: [0.14, 0.16, 0.19, 1], roughness: 0.42, metallic: 0.2 });
    const laserMat = makeMat(doc, 'ScannerLaser', { color: [1, 0.15, 0.12, 1], emissive: [3.5, 0.3, 0.2] });
    const g = new GeoBuilder();
    g.addTube([0, 0, 0], [0, 0.13, -0.02], 0.020, 12); // grip
    g.addBox(0, 0.15, -0.05, 0.065, 0.055, 0.13, 0.012); // head
    root.addChild(doc.createNode('ScannerBody').setMesh(g.toMesh(doc, 'ScannerBody', bodyMat)));
    const l = new GeoBuilder().addBox(0, 0.145, -0.12, 0.048, 0.032, 0.01, 0.002);
    root.addChild(doc.createNode('ScannerBeam').setMesh(l.toMesh(doc, 'ScannerBeam', laserMat)));
    await saveDoc(doc, 'models/scanner_gun.glb');
  }

  // 4. Shopping Basket
  {
    const doc = new Document();
    const scene = doc.createScene('Basket');
    const root = doc.createNode('BasketRoot');
    scene.addChild(root);
    const green = makeMat(doc, 'BasketGreen', { color: [0.10, 0.34, 0.24, 1], roughness: 0.45 });
    const metal = makeMat(doc, 'BasketHandle', { color: [0.80, 0.82, 0.84, 1], metallic: 0.9, roughness: 0.2 });
    const b = new GeoBuilder().addLoft([
      { z: -0.15, profile: [[-0.20, 0], [-0.23, 0.22], [0.23, 0.22], [0.20, 0]] },
      { z: 0.15, profile: [[-0.20, 0], [-0.23, 0.22], [0.23, 0.22], [0.20, 0]] },
    ], true, true);
    root.addChild(doc.createNode('BasketBody').setMesh(b.toMesh(doc, 'BasketBody', green)));
    const h = new GeoBuilder();
    h.addTube([-0.20, 0.22, -0.12], [-0.20, 0.36, 0], 0.008, 8);
    h.addTube([0.20, 0.22, -0.12], [0.20, 0.36, 0], 0.008, 8);
    h.addTube([-0.20, 0.36, 0], [0.20, 0.36, 0], 0.011, 8);
    root.addChild(doc.createNode('BasketHandle').setMesh(h.toMesh(doc, 'BasketHandle', metal)));
    await saveDoc(doc, 'models/shopping_basket.glb');
  }
}

// =========================================================================
// 3. 11 DETAILED UV-MAPPED PRODUCT PACKAGING GLB TEMPLATES
// =========================================================================
async function buildProductTemplates() {
  const mkDoc = (name) => {
    const doc = new Document();
    const scene = doc.createScene(name);
    const root = doc.createNode(`${name}Root`);
    scene.addChild(root);
    return { doc, root };
  };

  // Helper: pillow/pouch mesh with crimped ends and belly swell (for chips, biscuits, detergent, rice, chocolate)
  const addPillowPouch = (g, w, h, d, bulge = 1.0, crimpH = 0.03) => {
    const segX = 8, segY = 10;
    for (const face of [-1, 1]) {
      const grid = [];
      for (let j = 0; j <= segY; j++) {
        const v = j / segY;
        const row = [];
        for (let i = 0; i <= segX; i++) {
          const u = i / segX;
          const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * bulge;
          const crimp = (v < 0.08 || v > 0.92) ? 0.08 : (0.22 + 0.78 * belly);
          const crease = Math.sin(u * Math.PI * 6 + v * 8) * 0.004 * belly;
          const x = (u - 0.5) * w * (0.94 + 0.06 * Math.sin(v * Math.PI));
          const y = (v - 0.5) * h;
          const z = face * (d * 0.5 * crimp + crease);
          // Map v=1 at bottom, v=0 at top (flipY=false standard GLTF)
          row.push(g.addVertex(x, y, z, 0, 0, face, face > 0 ? u : 1 - u, 1 - v));
        }
        grid.push(row);
      }
      for (let j = 0; j < segY; j++) {
        for (let i = 0; i < segX; i++) {
          if (face > 0) g.addQuad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]);
          else g.addQuad(grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]);
        }
      }
    }
    g.recomputeNormals();
  };

  // 1. Biscuit pack (horizontal flow-wrap)
  {
    const { doc, root } = mkDoc('BiscuitPack');
    const mat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.34, metallic: 0.05 });
    const g = new GeoBuilder();
    addPillowPouch(g, 0.24, 0.14, 0.09, 0.85, 0.015);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', mat)));
    await saveDoc(doc, 'products/tpl_biscuit.glb');
  }

  // 2. Chips packet (puffy foil pillow)
  {
    const { doc, root } = mkDoc('ChipsPack');
    const mat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.22, metallic: 0.35 });
    const g = new GeoBuilder();
    addPillowPouch(g, 0.24, 0.34, 0.11, 1.15, 0.022);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', mat)));
    await saveDoc(doc, 'products/tpl_chips.glb');
  }

  // 3. Chocolate wrapper (flat beveled bar)
  {
    const { doc, root } = mkDoc('ChocolateWrapper');
    const mat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.26, metallic: 0.25 });
    const g = new GeoBuilder();
    addPillowPouch(g, 0.18, 0.24, 0.04, 0.65, 0.014);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', mat)));
    await saveDoc(doc, 'products/tpl_chocolate.glb');
  }

  // 4. Plastic Bottle (PET bottle with contoured neck + cap)
  {
    const { doc, root } = mkDoc('PlasticBottle');
    const bodyMat = makeMat(doc, 'PlasticClear', { color: [0.92, 0.96, 1.0, 0.78], roughness: 0.12 });
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.32 });
    const capMat = makeMat(doc, 'BottleCap', { color: [0.16, 0.45, 0.24, 1], roughness: 0.35 });
    const b = new GeoBuilder().addLathe([[-0.16, 0], [-0.16, 0.042], [-0.14, 0.052], [0.06, 0.052], [0.11, 0.024], [0.15, 0.022], [0.15, 0]], 26, 'y');
    const lbl = new GeoBuilder().addLathe([[-0.08, 0.0535], [0.05, 0.0535]], 26, 'y');
    const cap = new GeoBuilder().addLathe([[0.145, 0.025], [0.175, 0.025], [0.175, 0]], 20, 'y');
    root.addChild(doc.createNode('BottleBody').setMesh(b.toMesh(doc, 'BottleBody', bodyMat)));
    root.addChild(doc.createNode('LabelBody').setMesh(lbl.toMesh(doc, 'LabelBody', labelMat)));
    root.addChild(doc.createNode('BottleCap').setMesh(cap.toMesh(doc, 'BottleCap', capMat)));
    await saveDoc(doc, 'products/tpl_plastic_bottle.glb');
  }

  // 5. Glass Bottle (Olive oil / premium beverage)
  {
    const { doc, root } = mkDoc('GlassBottle');
    const glassMat = makeMat(doc, 'GlassBody', { color: [0.22, 0.44, 0.26, 0.85], roughness: 0.08 });
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.45 });
    const capMat = makeMat(doc, 'MetalCap', { color: [0.78, 0.68, 0.34, 1], metallic: 0.88, roughness: 0.22 });
    const b = new GeoBuilder().addLathe([[-0.17, 0], [-0.17, 0.046], [0.03, 0.046], [0.09, 0.020], [0.16, 0.018], [0.16, 0]], 26, 'y');
    const lbl = new GeoBuilder().addLathe([[-0.11, 0.0475], [0.02, 0.0475]], 26, 'y');
    const cap = new GeoBuilder().addLathe([[0.15, 0.020], [0.185, 0.020], [0.185, 0]], 20, 'y');
    root.addChild(doc.createNode('BottleGlass').setMesh(b.toMesh(doc, 'BottleGlass', glassMat)));
    root.addChild(doc.createNode('LabelBody').setMesh(lbl.toMesh(doc, 'LabelBody', labelMat)));
    root.addChild(doc.createNode('BottleCap').setMesh(cap.toMesh(doc, 'BottleCap', capMat)));
    await saveDoc(doc, 'products/tpl_glass_bottle.glb');
  }

  // 6. Milk / Juice Gable Carton
  {
    const { doc, root } = mkDoc('MilkCarton');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.42 });
    const capMat = makeMat(doc, 'CartonCap', { color: [0.95, 0.95, 0.96, 1], roughness: 0.35 });
    const g = new GeoBuilder().addBox(0, -0.02, 0, 0.14, 0.26, 0.14, 0.008);
    // Gable top
    g.addLoft([
      { z: -0.07, profile: [[-0.07, 0.11], [0, 0.17], [0.07, 0.11]] },
      { z: 0.07, profile: [[-0.07, 0.11], [0, 0.17], [0.07, 0.11]] },
    ], true, true);
    const cap = new GeoBuilder().addLathe([[0.14, 0.022], [0.17, 0.022], [0.17, 0]], 16, 'y', [0, 0, 0.028]);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    root.addChild(doc.createNode('CartonSpout').setMesh(cap.toMesh(doc, 'CartonSpout', capMat)));
    await saveDoc(doc, 'products/tpl_milk_carton.glb');
  }

  // 7. Cardboard Box (Cereal / Tea / Pasta / Biscuits)
  {
    const { doc, root } = mkDoc('CardboardBox');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.62 });
    const g = new GeoBuilder().addBox(0, 0, 0, 0.21, 0.29, 0.10, 0.006);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    await saveDoc(doc, 'products/tpl_cardboard_box.glb');
  }

  // 8. Stand-Up Rice / Grain Bag
  {
    const { doc, root } = mkDoc('RiceBag');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.72 });
    const g = new GeoBuilder();
    addPillowPouch(g, 0.25, 0.36, 0.13, 0.95, 0.025);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    await saveDoc(doc, 'products/tpl_rice_bag.glb');
  }

  // 9. Detergent Pouch / Stand-up Pack
  {
    const { doc, root } = mkDoc('DetergentPack');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.30, metallic: 0.15 });
    const g = new GeoBuilder();
    addPillowPouch(g, 0.24, 0.33, 0.11, 0.90, 0.02);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    await saveDoc(doc, 'products/tpl_detergent.glb');
  }

  // 10. Shampoo / Personal Care Bottle
  {
    const { doc, root } = mkDoc('ShampooBottle');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.28 });
    const capMat = makeMat(doc, 'FlipCap', { color: [0.95, 0.95, 0.95, 1], roughness: 0.3 });
    const g = new GeoBuilder().addLathe([[-0.14, 0], [-0.14, 0.036], [0.09, 0.044], [0.12, 0.024], [0.12, 0]], 24, 'y', [0, 0, 0], [1.25, 0.72]);
    const cap = new GeoBuilder().addLathe([[0.12, 0.024], [0.155, 0.022], [0.155, 0]], 18, 'y', [0, 0, 0], [1.15, 0.80]);
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    root.addChild(doc.createNode('BottleCap').setMesh(cap.toMesh(doc, 'BottleCap', capMat)));
    await saveDoc(doc, 'products/tpl_shampoo.glb');
  }

  // 11. Food Container / Dairy Cup / Ice Cream Tub
  {
    const { doc, root } = mkDoc('FoodContainer');
    const labelMat = makeMat(doc, 'PackLabel', { color: [1, 1, 1, 1], roughness: 0.38 });
    const lidMat = makeMat(doc, 'CupLid', { color: [0.96, 0.96, 0.96, 1], roughness: 0.28 });
    const g = new GeoBuilder().addLathe([[-0.09, 0], [-0.09, 0.052], [0.08, 0.068], [0.08, 0]], 26, 'y');
    const lid = new GeoBuilder().addLathe([[0.075, 0.071], [0.095, 0.071], [0.098, 0]], 26, 'y');
    root.addChild(doc.createNode('LabelBody').setMesh(g.toMesh(doc, 'LabelBody', labelMat)));
    root.addChild(doc.createNode('CupLid').setMesh(lid.toMesh(doc, 'CupLid', lidMat)));
    await saveDoc(doc, 'products/tpl_cup.glb');
  }
}

await buildVehicles();
await buildFixtures();
await buildProductTemplates();
console.log('All custom PBR GLBs built successfully.');
