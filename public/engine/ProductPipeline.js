import * as THREE from 'three';

const KIND_TO_TEMPLATE = {
  biscuit: '/assets/products/tpl_biscuit.glb',
  chips: '/assets/products/tpl_chips.glb',
  chocolate: '/assets/products/tpl_chocolate.glb',
  plastic_bottle: '/assets/products/tpl_plastic_bottle.glb',
  glass_bottle: '/assets/products/tpl_glass_bottle.glb',
  carton: '/assets/products/tpl_milk_carton.glb',
  box: '/assets/products/tpl_cardboard_box.glb',
  rice_bag: '/assets/products/tpl_rice_bag.glb',
  detergent: '/assets/products/tpl_detergent.glb',
  shampoo: '/assets/products/tpl_shampoo.glb',
  cup: '/assets/products/tpl_cup.glb',
};

export function templateKeyForProduct(p) {
  const n = String(p?.name || '').toLowerCase();
  const k = String(p?.kind || p?.category || '').toLowerCase();
  if (k === 'produce') return 'produce';
  if (/biscuit|bikis|parle|good day|fantasy|bread|cake|bun/.test(n)) return 'biscuit';
  if (/kurkure|lays|bingo|wafer|chips|bhujia|namkeen|peas|fries/.test(n)) return 'chips';
  if (/dairy milk|chocolate/.test(n)) return 'chocolate';
  if (/gingelly|sesame oil/.test(n)) return 'glass_bottle';
  if (/shampoo|lotion|soap|toothpaste/.test(n)) return 'shampoo';
  if (/surf|vim|lizol|harpic|scrub|towel/.test(n)) return 'detergent';
  if (k === 'bottle') return 'plastic_bottle';
  if (k === 'carton') return 'carton';
  if (k === 'cup') return 'cup';
  if (/rice|atta|millet|dal|chana|salt|masala|powder|coffee|tea|noodle|mix/.test(n) || k === 'bag') {
    return k === 'bag' ? 'rice_bag' : 'box';
  }
  if (k === 'ethnic' || k === 'menswear' || k === 'womenswear' || k === 'fashion') return 'apparel';
  if (k === 'lifestyle' || k === 'footwear' || k === 'watch') return 'giftbox';
  if (k === 'electronics' || k === 'laptop' || k === 'phone') return 'device';
  if (k === 'appliance') return 'appliance';
  if (k === 'cinema') return 'ticketbox';
  return 'box';
}

function drawPackagingCanvas(p, size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 256;
  ctx.scale(s, s);

  const n = String(p?.name || '').toLowerCase();
  const hash = Array.from(n).reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 0);
  const palettes = [
    ['#c9222b', '#871117'],
    ['#e59c1d', '#b86c08'],
    ['#1956a8', '#0d3269'],
    ['#2c7e44', '#164c26'],
    ['#613484', '#391954'],
    ['#8d4623', '#52220d'],
    ['#187a8c', '#0d4a57'],
    ['#dd5526', '#9b2e0c'],
  ];
  const [c1, c2] = palettes[(hash >>> 0) % palettes.length];
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  bg.addColorStop(0, c1);
  bg.addColorStop(0.55, p.color || c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle foil/paper diagonal sheen bands
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(256, 0);
  ctx.lineTo(256, 36);
  ctx.lineTo(0, 96);
  ctx.fill();

  // Brand ribbon at top
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(14, 14, 228, 36);
  ctx.strokeStyle = c2;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 36);
  ctx.fillStyle = '#1b2b24';
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(String(p.brand || 'HYPERMART').toUpperCase(), 128, 38, 210);

  // Central cream medallion
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.ellipse(128, 126, 86, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  let seed = hash || 1;
  const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const food = (cx, cy, rx, ry, col, shade) => {
    const g = ctx.createRadialGradient(cx - rx * 0.28, cy - ry * 0.32, 2, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, col);
    g.addColorStop(1, shade);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, r() * 0.55, 0, Math.PI * 2);
    ctx.fill();
  };

  if (/bikis|parle|good day|biscuit|bread|cake|chocolate|chips|bhujia|lays|kurkure|bingo|wafer|pak|fries/.test(n)) {
    for (let i = 0; i < 5; i++) {
      const xx = 74 + i * 26;
      const yy = 120 + (i % 2) * 14;
      food(xx, yy, 24, 16, /chocolate|fantasy/.test(n) ? '#8f5232' : '#f4c678', /chocolate|fantasy/.test(n) ? '#3d1e10' : '#a86424');
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = /chocolate|fantasy/.test(n) ? '#e6a874' : '#7b4920';
        ctx.beginPath();
        ctx.arc(xx + (r() - 0.5) * 28, yy + (r() - 0.5) * 18, 1.4 + r() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (/rice|atta|flour|dal|chana|salt|masala|powder|turmeric|chilli|noodle|maggi|yippee|idli|coffee|tea/.test(n)) {
    ctx.fillStyle = '#805c38';
    ctx.beginPath();
    ctx.ellipse(128, 134, 70, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 110; i++) {
      const t = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const xx = 128 + Math.cos(t) * 60 * d;
      const yy = 124 + Math.sin(t) * 24 * d;
      food(xx, yy, 3 + r() * 3, 2 + r() * 2, /chilli|masala/.test(n) ? '#d64c24' : /turmeric/.test(n) ? '#e6a817' : '#edd596', '#9e7744');
    }
  } else if (/apple|banana|tomato|carrot|juice|mango|pea/.test(n)) {
    for (let i = 0; i < 5; i++) {
      const xx = 72 + i * 27;
      const yy = 130 + (i % 2) * 16;
      food(xx, yy, 23, 23, /mango|carrot|banana/.test(n) ? '#ffc83d' : /pea/.test(n) ? '#78b552' : '#e04f47', '#9e4422');
    }
  } else if (/milk|curd|cheese|butter|paneer|ghee|oil|ice cream|kulfi/.test(n)) {
    ctx.fillStyle = /ghee|oil/.test(n) ? '#eab238' : '#fcfcf2';
    ctx.beginPath();
    ctx.ellipse(128, 130, 64, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c1a98b';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    const g = ctx.createLinearGradient(76, 84, 172, 168);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, p.color || c1);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(92, 88, 72, 72);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(102, 100, 52, 32);
  }

  // FSSAI Veg symbol for consumables
  if ((p.floor || 1) === 1 || p.category === 'food') {
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 200, 18, 18);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(27, 209, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const words = String(p.name || 'Item').toUpperCase().split(' ');
  const lines = [''];
  for (const w of words) {
    const idx = lines.length - 1;
    if ((lines[idx] + ' ' + w).trim().length > 14 && lines[idx]) lines.push(w);
    else lines[idx] = (lines[idx] + ' ' + w).trim();
  }
  lines.slice(0, 2).forEach((line, idx) => ctx.fillText(line, 128, 198 + idx * 23, 210));

  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(0, 232, 256, 24);
  ctx.fillStyle = '#fef6dc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${String(p.unit || '1 pc').toUpperCase()}  •  ₹${p.price}  •  ${p.sku || ''}`, 128, 248, 240);

  return c;
}

function makeFoldNormalMap(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    const g = Math.floor(128 + Math.sin(y * 0.25) * 14);
    ctx.fillStyle = `rgb(128,${g},252)`;
    ctx.fillRect(0, y, size, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * V6 ProductPipeline:
 * - Restores V4's 11 sculpted GLB packaging templates + real 3D produce GLBs + fold normals
 * - Supports GPU-instanced shelf batches (1,152+ shelf items in minimal draw calls)
 * - Supports Floor 2 Fashion & Floor 3 Electronics / Delivery Parcel basket models
 */
export class ProductPipeline {
  constructor(assetLoader) {
    this.loader = assetLoader;
    this.textures = new Map();
    this.protoCache = new Map();
    this.art = {};
    this.foldNormal = null;
  }

  buildArtCatalog(products = []) {
    if (!this.foldNormal && typeof document !== 'undefined') {
      this.foldNormal = makeFoldNormalMap(256);
    }
    for (const p of products) {
      if (!p?.id) continue;
      const canvas = drawPackagingCanvas(p, 512);
      const thumb = document.createElement('canvas');
      thumb.width = thumb.height = 256;
      thumb.getContext('2d').drawImage(canvas, 0, 0, 256, 256);
      this.art[p.id] = thumb.toDataURL('image/png');

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.anisotropy = this.loader?.maxAnisotropy || 8;
      this.textures.set(p.id, tex);
    }
    return this.art;
  }

  async createProductMesh(p, scale = 1.0) {
    if (!this.textures.has(p.id)) this.buildArtCatalog([p]);
    const labelTex = this.textures.get(p.id);

    // Oversized Floor 2 / 3 showpiece items placed inside a trolley render as a branded HyperMart VIP Box
    if ((p.floor || 1) >= 2 && !this.loader) {
      return new THREE.Mesh(
        new THREE.BoxGeometry(0.24 * scale, 0.24 * scale, 0.16 * scale),
        new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45 })
      );
    }

    const tplKey = templateKeyForProduct(p);
    const n = String(p.name || '').toLowerCase();

    if (tplKey === 'produce' && this.loader) {
      const modelMap = {
        apple: ['/assets/models/food_apple_01.glb', 2.4],
        banana: ['/assets/models/bananas.glb', 1.2],
        tomato: ['/assets/models/food_apple_01.glb', 2.0],
        carrot: ['/assets/models/avocado.glb', 2.2],
      };
      const hit = Object.entries(modelMap).find(([kw]) => n.includes(kw));
      if (hit) {
        const [url, s] = hit[1];
        try {
          const { scene } = await this.loader.instantiateGLB(url);
          scene.scale.setScalar(s * scale);
          return scene;
        } catch {}
      }
    }
    if (/cake/.test(n) && this.loader) {
      try {
        const { scene } = await this.loader.instantiateGLB('/assets/models/strawberry_chocolate_cake.glb');
        scene.scale.setScalar(0.95 * scale);
        return scene;
      } catch {}
    }

    // Map Floor 2/3 items cleanly to sleek sculpted carton/box/bag when carried in basket or placed on tables
    const tplMapKey = KIND_TO_TEMPLATE[tplKey] ? tplKey : (tplKey === 'apparel' ? 'rice_bag' : 'box');
    const url = KIND_TO_TEMPLATE[tplMapKey];
    if (this.loader && url) {
      try {
        const { scene } = await this.loader.instantiateGLB(url);
        scene.traverse((obj) => {
          if (!obj.isMesh) return;
          const matName = (obj.material?.name || '').toLowerCase();
          if (obj.name.includes('LabelBody') || matName.includes('packlabel')) {
            const mat = obj.material.clone();
            if (labelTex) mat.map = labelTex;
            mat.color.set('#ffffff');
            if (this.foldNormal && (tplMapKey === 'chips' || tplMapKey === 'biscuit' || tplMapKey === 'rice_bag' || tplMapKey === 'detergent')) {
              mat.normalMap = this.foldNormal;
              mat.normalScale = new THREE.Vector2(0.35, 0.35);
            }
            mat.needsUpdate = true;
            obj.material = mat;
          } else if (obj.name.includes('BottleCap') || obj.name.includes('FlipCap')) {
            const mat = obj.material.clone();
            mat.color.set(p.color || '#d9483b');
            obj.material = mat;
          }
        });
        scene.scale.setScalar(scale);
        return scene;
      } catch {}
    }

    const fallback = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.30 * scale, 0.14 * scale),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45 })
    );
    return fallback;
  }

  async createInstancedShelfGroup(p, placements, detailLevel = 2) {
    if (!placements.length) return new THREE.Group();
    const isEco = detailLevel === 0;
    const stride = isEco ? 3 : detailLevel === 1 ? 2 : 1;
    const activePlacements = stride === 1 ? placements : placements.filter((_, i) => i % stride === 0);

    // On Eco preset for high-poly photogrammetry fruits (apples/bananas/avocado), use sleek lightweight low-poly fruit geometry
    let proto;
    if (isEco && templateKeyForProduct(p) === 'produce') {
      const n = String(p.name || '').toLowerCase();
      const col = /banana/.test(n) ? '#e8c438' : /carrot|avocado/.test(n) ? '#4e8a36' : '#d63a2f';
      const geo = /banana/.test(n) ? new THREE.CapsuleGeometry(0.035, 0.14, 4, 8) : new THREE.SphereGeometry(0.075, 10, 8);
      proto = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.42 }));
    } else {
      const cacheKey = `${p.id}`;
      if (!this.protoCache.has(cacheKey)) {
        this.protoCache.set(cacheKey, this.createProductMesh(p, 0.95));
      }
      proto = await this.protoCache.get(cacheKey);
    }
    proto.updateMatrixWorld(true);

    const grp = new THREE.Group();
    const dummy = new THREE.Object3D();
    const meshMatrix = new THREE.Matrix4();

    proto.traverse((child) => {
      if (!child.isMesh) return;
      const inst = new THREE.InstancedMesh(child.geometry, child.material, activePlacements.length);
      inst.castShadow = false;
      inst.receiveShadow = !isEco;
      for (let i = 0; i < activePlacements.length; i++) {
        const pl = activePlacements[i];
        dummy.position.set(pl.x, pl.y, pl.z);
        dummy.rotation.set(0, pl.yaw || 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        meshMatrix.multiplyMatrices(dummy.matrix, child.matrixWorld);
        inst.setMatrixAt(i, meshMatrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      grp.add(inst);
    });
    return grp;
  }
}
