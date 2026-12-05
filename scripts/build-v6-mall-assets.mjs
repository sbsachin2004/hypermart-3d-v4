import { Document, NodeIO } from '@gltf-transform/core';
import { dedup, quantize } from '@gltf-transform/functions';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public/assets/models');
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO();

class Geo {
  constructor() { this.pos = []; this.norm = []; this.uv = []; this.idx = []; }
  pushTri(a, b, c, uva = [0, 0], uvb = [1, 0], uvc = [0.5, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const base = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c);
    this.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.uv.push(...uva, ...uvb, ...uvc);
    this.idx.push(base, base + 1, base + 2);
  }
  quad(a, b, c, d) { this.pushTri(a, b, c, [0, 0], [1, 0], [1, 1]); this.pushTri(a, c, d, [0, 0], [1, 1], [0, 1]); return this; }
  box(cx, cy, cz, w, h, d, ry = 0) {
    const hw = w / 2, hh = h / 2, hd = d / 2, cs = Math.cos(ry), sn = Math.sin(ry);
    const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const v = [
      P(-hw, -hh, -hd), P(hw, -hh, -hd), P(hw, hh, -hd), P(-hw, hh, -hd),
      P(-hw, -hh, hd), P(hw, -hh, hd), P(hw, hh, hd), P(-hw, hh, hd),
    ];
    this.quad(v[4], v[5], v[6], v[7]).quad(v[1], v[0], v[3], v[2]);
    this.quad(v[5], v[1], v[2], v[6]).quad(v[0], v[4], v[7], v[3]);
    this.quad(v[7], v[6], v[2], v[3]).quad(v[0], v[1], v[5], v[4]);
    return this;
  }
  cyl(cx, cy, cz, rt, rb, h, seg = 14) {
    const half = h / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rb, cy - half, cz + Math.sin(a0) * rb];
      const p1 = [cx + Math.cos(a1) * rb, cy - half, cz + Math.sin(a1) * rb];
      const p2 = [cx + Math.cos(a1) * rt, cy + half, cz + Math.sin(a1) * rt];
      const p3 = [cx + Math.cos(a0) * rt, cy + half, cz + Math.sin(a0) * rt];
      this.quad(p0, p1, p2, p3);
      this.pushTri([cx, cy + half, cz], p3, p2);
      this.pushTri([cx, cy - half, cz], p1, p0);
    }
    return this;
  }
  toPrim(doc, mat) {
    const p = doc.createPrimitive();
    p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.pos)));
    p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(this.norm)));
    p.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(this.uv)));
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(this.idx)));
    p.setMaterial(mat);
    return p;
  }
}

const m = (doc, name, c, r = 0.5, met = 0.05, em = [0, 0, 0]) =>
  doc.createMaterial(name).setBaseColorFactor([...c, 1]).setRoughnessFactor(r).setMetallicFactor(met).setEmissiveFactor(em);

async function writeGLB(doc, file) {
  const buf = doc.createBuffer();
  for (const a of doc.getRoot().listAccessors()) a.setBuffer(buf);
  await doc.transform(dedup(), quantize());
  await io.write(path.join(OUT, file), doc);
  const kb = (fs.statSync(path.join(OUT, file)).size / 1024).toFixed(1);
  console.log(`Built ${file} (${kb} KB)`);
}

// 1. Detailed Fashion Clothing Rack (Brass frame, coat hangers, shoulder-tapered shirts/kurtas with collars & sleeves)
{
  const doc = new Document();
  const root = doc.createNode('FashionRackRoot');
  doc.createScene('FashionRack').addChild(root);
  const brass = m(doc, 'Brass', [0.82, 0.68, 0.36], 0.22, 0.88);
  const oak = m(doc, 'OakBase', [0.58, 0.40, 0.24], 0.52, 0.04);
  const mesh = doc.createMesh('Rack');
  mesh.addPrimitive(new Geo().box(0, 0.04, 0, 2.0, 0.08, 0.64).toPrim(doc, oak));
  mesh.addPrimitive(
    new Geo()
      .cyl(-0.92, 0.82, 0, 0.024, 0.024, 1.56, 10)
      .cyl(0.92, 0.82, 0, 0.024, 0.024, 1.56, 10)
      .box(0, 1.58, 0, 1.94, 0.04, 0.04)
      .box(0, 1.24, 0, 0.04, 0.02, 0.02)
      .toPrim(doc, brass)
  );
  const palette = [[0.76, 0.16, 0.22], [0.14, 0.36, 0.62], [0.90, 0.72, 0.24], [0.16, 0.50, 0.38], [0.46, 0.22, 0.54], [0.85, 0.85, 0.88], [0.22, 0.25, 0.30]];
  const fabG = palette.map((c, i) => m(doc, `Shirt_${i}`, c, 0.82, 0.02));
  const hangers = new Geo();
  for (let i = 0; i < 7; i++) {
    const x = -0.69 + i * 0.23;
    hangers.box(x, 1.50, 0, 0.015, 0.14, 0.02).box(x, 1.43, 0, 0.02, 0.03, 0.36);
    const shirt = new Geo()
      .box(x, 1.06, 0, 0.075, 0.70, 0.38)       // torso
      .box(x, 1.38, -0.19, 0.06, 0.18, 0.12, 0) // left sleeve drape
      .box(x, 1.38, 0.19, 0.06, 0.18, 0.12, 0); // right sleeve drape
    mesh.addPrimitive(shirt.toPrim(doc, fabG[i]));
  }
  mesh.addPrimitive(hangers.toPrim(doc, brass));
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'clothing_rack_detailed.glb');
}

// 2. Folded Garments & Ethnic Saree Heritage Table
{
  const doc = new Document();
  const root = doc.createNode('FoldedTableRoot');
  doc.createScene('FoldedTable').addChild(root);
  const walnut = m(doc, 'Walnut', [0.42, 0.26, 0.15], 0.44, 0.05);
  const gold = m(doc, 'GoldTrim', [0.85, 0.70, 0.34], 0.2, 0.88);
  const mesh = doc.createMesh('Table');
  mesh.addPrimitive(new Geo().box(0, 0.42, 0, 2.2, 0.84, 1.05).toPrim(doc, walnut));
  mesh.addPrimitive(new Geo().box(0, 0.86, 0, 2.24, 0.04, 1.09).toPrim(doc, gold));
  const stacks = [[0.68, 0.14, 0.22], [0.88, 0.72, 0.20], [0.16, 0.42, 0.48], [0.14, 0.48, 0.36], [0.54, 0.18, 0.42]];
  for (let c = 0; c < 4; c++) {
    const sx = -0.72 + c * 0.48;
    for (let s = 0; s < 3; s++) {
      const mat = m(doc, `Fold_${c}_${s}`, stacks[(c + s) % stacks.length], 0.78, 0.02);
      mesh.addPrimitive(new Geo().box(sx, 0.92 + s * 0.075, -0.14, 0.34, 0.068, 0.40, (s - 1) * 0.04).toPrim(doc, mat));
      mesh.addPrimitive(new Geo().box(sx, 0.92 + s * 0.075, 0.28, 0.32, 0.068, 0.28, -0.03 * s).toPrim(doc, mat));
    }
  }
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'saree_folded_table.glb');
}

// 3. Footwear & Luxury Handbag Display Rack
{
  const doc = new Document();
  const root = doc.createNode('FootwearRoot');
  doc.createScene('Footwear').addChild(root);
  const slate = m(doc, 'Slate', [0.18, 0.21, 0.25], 0.42, 0.4);
  const chrome = m(doc, 'Chrome', [0.86, 0.88, 0.92], 0.18, 0.9);
  const mesh = doc.createMesh('Rack');
  const shelfG = new Geo().box(0, 0.05, 0, 2.2, 0.10, 0.65);
  for (const sy of [0.52, 0.98, 1.44]) shelfG.box(0, sy, 0, 2.1, 0.04, 0.52);
  mesh.addPrimitive(shelfG.toPrim(doc, slate));
  mesh.addPrimitive(new Geo().cyl(-1.02, 0.78, 0, 0.025, 0.025, 1.5, 10).cyl(1.02, 0.78, 0, 0.025, 0.025, 1.5, 10).toPrim(doc, chrome));
  const shoeCols = [[0.92, 0.92, 0.94], [0.14, 0.16, 0.20], [0.76, 0.22, 0.20], [0.22, 0.42, 0.72]];
  for (let row = 0; row < 3; row++) {
    const ry = 0.56 + row * 0.46;
    for (let col = 0; col < 5; col++) {
      const px = -0.82 + col * 0.41;
      const sm = m(doc, `Shoe_${row}_${col}`, shoeCols[(row + col) % shoeCols.length], 0.38, 0.1);
      // Pair of sculpted sneaker / handbag silhouettes
      mesh.addPrimitive(new Geo().box(px - 0.06, ry + 0.05, 0.06, 0.09, 0.09, 0.26).box(px + 0.06, ry + 0.05, 0.04, 0.09, 0.09, 0.26).toPrim(doc, sm));
    }
  }
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'footwear_rack.glb');
}

// 4. TechZone Realistic Electronics Showcase Table (Laptops w/ angled screen & keyboards + Smartphones w/ cameras)
{
  const doc = new Document();
  const root = doc.createNode('TechTableRoot');
  doc.createScene('TechTable').addChild(root);
  const maple = m(doc, 'Maple', [0.84, 0.74, 0.60], 0.40, 0.05);
  const alu = m(doc, 'Aluminum', [0.76, 0.79, 0.83], 0.24, 0.85);
  const keys = m(doc, 'DarkKeys', [0.09, 0.10, 0.12], 0.5, 0.2);
  const scr1 = m(doc, 'LaptopScr', [0.14, 0.48, 0.90], 0.12, 0.1, [0.26, 0.58, 1.0]);
  const scr2 = m(doc, 'PhoneScr', [0.85, 0.28, 0.56], 0.12, 0.1, [0.78, 0.24, 0.52]);

  const mesh = doc.createMesh('Tech');
  mesh.addPrimitive(new Geo().box(0, 0.84, 0, 3.0, 0.08, 1.15).toPrim(doc, maple));
  mesh.addPrimitive(new Geo().box(-1.15, 0.42, 0, 0.16, 0.84, 0.90).box(1.15, 0.42, 0, 0.16, 0.84, 0.90).toPrim(doc, alu));

  const chassis = new Geo(), kb = new Geo(), sL = new Geo(), sP = new Geo();
  // 3 Open Aluminum Laptops along -Z side + 4 Smartphone Display Pedestals along +Z side
  for (let i = -1; i <= 1; i++) {
    const lx = i * 0.90;
    chassis.box(lx, 0.895, -0.18, 0.36, 0.02, 0.24);
    chassis.box(lx, 1.02, -0.32, 0.36, 0.23, 0.015, 0);
    kb.box(lx, 0.907, -0.19, 0.31, 0.005, 0.12).box(lx, 0.907, -0.09, 0.11, 0.004, 0.06);
    sL.box(lx, 1.02, -0.31, 0.33, 0.20, 0.006);
  }
  for (let i = 0; i < 4; i++) {
    const px = -1.05 + i * 0.70;
    chassis.box(px, 0.91, 0.30, 0.10, 0.06, 0.10); // phone stand
    chassis.box(px, 0.98, 0.28, 0.09, 0.16, 0.014);
    kb.box(px + 0.02, 1.03, 0.268, 0.03, 0.035, 0.008); // camera module on back
    sP.box(px, 0.98, 0.289, 0.082, 0.148, 0.006);
  }
  mesh.addPrimitive(chassis.toPrim(doc, alu));
  mesh.addPrimitive(kb.toPrim(doc, keys));
  mesh.addPrimitive(sL.toPrim(doc, scr1));
  mesh.addPrimitive(sP.toPrim(doc, scr2));
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'electronics_table.glb');
}

// 5. Dakshin Food Court Dining Set (Table + 4 Chairs + Food Trays with Plates, Bowls & Filter Coffee Cups)
{
  const doc = new Document();
  const root = doc.createNode('DiningRoot');
  doc.createScene('Dining').addChild(root);
  const wood = m(doc, 'TeakTable', [0.64, 0.44, 0.26], 0.46, 0.05);
  const steel = m(doc, 'Steel', [0.22, 0.25, 0.29], 0.35, 0.75);
  const seat = m(doc, 'Seat', [0.85, 0.36, 0.18], 0.65, 0.04);
  const trayM = m(doc, 'Tray', [0.16, 0.36, 0.24], 0.38, 0.05);
  const plateM = m(doc, 'Plate', [0.94, 0.94, 0.92], 0.25, 0.1);
  const foodM = m(doc, 'Food', [0.88, 0.56, 0.18], 0.65, 0.02);

  const mesh = doc.createMesh('Dining');
  mesh.addPrimitive(new Geo().box(0, 0.76, 0, 1.75, 0.06, 1.10).toPrim(doc, wood));
  const legs = new Geo().cyl(0, 0.38, 0, 0.06, 0.10, 0.74, 12).box(0, 0.02, 0, 0.78, 0.04, 0.55);
  const seats = new Geo(), trays = new Geo(), plates = new Geo(), foods = new Geo();
  for (const [cx, cz, ry] of [[-0.55, -0.78, 0], [0.55, -0.78, 0], [-0.55, 0.78, Math.PI], [0.55, 0.78, Math.PI]]) {
    legs.box(cx, 0.23, cz, 0.40, 0.44, 0.38);
    seats.box(cx, 0.46, cz, 0.44, 0.06, 0.42).box(cx, 0.72, cz + (cz < 0 ? -0.18 : 0.18), 0.42, 0.46, 0.05);
  }
  for (const [tx, tz] of [[-0.45, -0.22], [0.45, 0.22]]) {
    trays.box(tx, 0.80, tz, 0.44, 0.025, 0.32);
    plates.cyl(tx - 0.07, 0.825, tz, 0.10, 0.08, 0.02, 16);
    plates.cyl(tx + 0.12, 0.845, tz - 0.06, 0.04, 0.032, 0.07, 12); // coffee brass cup
    foods.cyl(tx - 0.07, 0.84, tz, 0.08, 0.07, 0.018, 12);
  }
  mesh.addPrimitive(legs.toPrim(doc, steel));
  mesh.addPrimitive(seats.toPrim(doc, seat));
  mesh.addPrimitive(trays.toPrim(doc, trayM));
  mesh.addPrimitive(plates.toPrim(doc, plateM));
  mesh.addPrimitive(foods.toPrim(doc, foodM));
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'foodcourt_dining.glb');
}

// 6. CinePlex Multiplex Lounge Sofa & Gold Stanchion Posts
{
  const doc = new Document();
  const root = doc.createNode('CinemaLoungeRoot');
  doc.createScene('CinemaLounge').addChild(root);
  const velvet = m(doc, 'VelvetRed', [0.54, 0.10, 0.16], 0.74, 0.04);
  const gold = m(doc, 'Gold', [0.85, 0.70, 0.34], 0.20, 0.90);
  const mesh = doc.createMesh('Lounge');
  mesh.addPrimitive(
    new Geo()
      .box(0, 0.25, 0, 2.4, 0.42, 0.85)
      .box(0, 0.62, -0.34, 2.4, 0.56, 0.18)
      .box(-1.12, 0.48, 0, 0.16, 0.42, 0.84)
      .box(1.12, 0.48, 0, 0.16, 0.42, 0.84)
      .toPrim(doc, velvet)
  );
  mesh.addPrimitive(new Geo().cyl(-1.05, 0.46, 1.1, 0.03, 0.04, 0.92, 12).cyl(1.05, 0.46, 1.1, 0.03, 0.04, 0.92, 12).box(0, 0.84, 1.1, 2.1, 0.03, 0.03).toPrim(doc, gold));
  root.addChild(doc.createNode('Mesh').setMesh(mesh));
  await writeGLB(doc, 'cinema_lounge.glb');
}

console.log('V6 detailed showroom & foodcourt/cinema GLBs built.');
