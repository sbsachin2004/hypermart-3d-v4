#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, simplify, weld, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3d';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'raw_assets');
const OUT = path.join(ROOT, 'public', 'assets');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const catalogReport = {};
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hm-tex-'));

function optimizeEmbeddedTextures(doc, maxDim = 1024) {
  const textures = doc.getRoot().listTextures();
  for (let i = 0; i < textures.length; i++) {
    const tex = textures[i];
    const buf = tex.getImage();
    if (!buf || buf.byteLength < 60_000) continue;
    const mime = tex.getMimeType() || 'image/png';
    const ext = mime.includes('png') ? '.png' : mime.includes('webp') ? '.webp' : '.jpg';
    const inFile = path.join(tmpDir, `in_${i}${ext}`);
    const outFile = path.join(tmpDir, `out_${i}.webp`);
    fs.writeFileSync(inFile, buf);
    try {
      execFileSync('python', [
        '-c',
        `from PIL import Image; im = Image.open(r'${inFile}'); im.thumbnail((${maxDim}, ${maxDim})); im.save(r'${outFile}', 'WEBP', quality=86, method=4)`
      ], { stdio: 'ignore' });
      const outBuf = fs.readFileSync(outFile);
      if (outBuf.byteLength < buf.byteLength) {
        tex.setImage(outBuf);
        tex.setMimeType('image/webp');
      }
    } catch {
      // Keep original image on failure
    }
  }
}

function inspectDocument(doc) {
  const root = doc.getRoot();
  const animations = root.listAnimations().map((a) => a.getName() || 'unnamed');
  const meshes = root.listMeshes().map((m) => m.getName() || 'mesh');
  const nodes = root.listNodes().map((n) => n.getName()).filter(Boolean);
  const materials = root.listMaterials().map((m) => m.getName()).filter(Boolean);
  const skins = root.listSkins().length;
  const scene = root.getDefaultScene() || root.listScenes()[0];
  const bounds = scene ? getBounds(scene) : null;
  let verts = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) verts += p.getAttribute('POSITION')?.getCount() || 0;
  return { animations, meshCount: meshes.length, verts, bounds, nodes: nodes.slice(0, 40), materials: materials.slice(0, 20), skins };
}

async function processAsset(inputPath, outputPath, opts = {}) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const doc = await io.read(inputPath);
  const hasSkins = doc.getRoot().listSkins().length > 0;
  await doc.transform(dedup(), prune());
  optimizeEmbeddedTextures(doc, opts.maxTex || 1024);
  if (opts.simplifyRatio && !hasSkins) {
    await doc.transform(weld({ tolerance: 0.0005 }), simplify({ simplifier: MeshoptSimplifier, ratio: opts.simplifyRatio, error: 0.01 }));
  }
  if (opts.meshopt !== false) {
    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  }
  await io.write(outputPath, doc);
  const info = inspectDocument(doc);
  const bytes = fs.statSync(outputPath).size;
  const rel = path.relative(OUT, outputPath).replace(/\\/g, '/');
  catalogReport[rel] = { bytes, ...info };
  console.log(`OK ${rel} (${(bytes / 1024).toFixed(1)} KB, verts=${info.verts}, anims=${JSON.stringify(info.animations)}, skins=${info.skins})`);
}

try {
  // 1. Poly Haven GLTF -> GLB
  const phDir = path.join(RAW, 'polyhaven');
  if (fs.existsSync(phDir)) {
    for (const name of fs.readdirSync(phDir)) {
      const dir = path.join(phDir, name);
      if (!fs.statSync(dir).isDirectory()) continue;
      const gltfFile = fs.readdirSync(dir).find((f) => f.endsWith('.gltf'));
      if (!gltfFile) continue;
      const isHeavyTree = name === 'island_tree_01';
      await processAsset(path.join(dir, gltfFile), path.join(OUT, 'models', `${name}.glb`), {
        maxTex: isHeavyTree ? 512 : 1024,
        simplifyRatio: isHeavyTree ? 0.01 : undefined,
      });
    }
  }

  // 2. Khronos assets
  await processAsset(path.join(RAW, 'khronos', 'CommercialRefrigerator.glb'), path.join(OUT, 'models', 'commercial_refrigerator.glb'), { maxTex: 1024, simplifyRatio: 0.16 });
  await processAsset(path.join(RAW, 'khronos', 'WaterBottle.glb'), path.join(OUT, 'models', 'water_bottle.glb'), { maxTex: 512 });
  await processAsset(path.join(RAW, 'khronos', 'Avocado.glb'), path.join(OUT, 'models', 'avocado.glb'), { maxTex: 512 });

  // 3. Vehicles
  await processAsset(path.join(RAW, 'vehicles', 'CarConcept.glb'), path.join(OUT, 'vehicles', 'car_concept.glb'), { maxTex: 1024, simplifyRatio: 0.22 });
  await processAsset(path.join(RAW, 'vehicles', 'ferrari.glb'), path.join(OUT, 'vehicles', 'ferrari.glb'), { maxTex: 1024, simplifyRatio: 0.18 });
  await processAsset(path.join(RAW, 'vehicles', 'CesiumMilkTruck.glb'), path.join(OUT, 'vehicles', 'delivery_truck.glb'), { maxTex: 1024 });
  await processAsset(path.join(RAW, 'vehicles', 'kenney-motorcycle.glb'), path.join(OUT, 'vehicles', 'kenney_motorcycle.glb'), { maxTex: 512 });

  // 4. Characters (preserve skinning & animation tracks, use meshopt level medium)
  for (const file of fs.readdirSync(path.join(RAW, 'characters'))) {
    if (!file.endsWith('.glb')) continue;
    await processAsset(path.join(RAW, 'characters', file), path.join(OUT, 'characters', file), { maxTex: 1024, meshopt: true });
  }

  fs.writeFileSync(path.join(OUT, 'glb_inspection.json'), JSON.stringify(catalogReport, null, 2));
  console.log('Saved public/assets/glb_inspection.json');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
