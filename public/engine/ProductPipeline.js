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
  const n = p.name.toLowerCase();
  if (p.kind === 'produce') return 'produce';
  if (/biscuit|cookie/.test(n)) return 'biscuit';
  if (/chips|namkeen/.test(n)) return 'chips';
  if (/chocolate/.test(n) && p.kind === 'pack') return 'chocolate';
  if (/olive oil|coconut oil/.test(n)) return 'glass_bottle';
  if (/shampoo|body wash|lotion/.test(n)) return 'shampoo';
  if (/laundry|dishwash|floor cleaner/.test(n)) return 'detergent';
  if (p.kind === 'bottle') return 'plastic_bottle';
  if (p.kind === 'carton') return 'carton';
  if (p.kind === 'cup') return 'cup';
  if (/rice|flour|dal|chickpea|kibble|cat food|treat|diaper/.test(n)) return 'rice_bag';
  if (p.kind === 'bag') return 'chips';
  if (p.kind === 'pack') return 'biscuit';
  return 'box';
}

function drawPackagingCanvas(p, size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 256;
  ctx.scale(s, s);

  const n = p.name.toLowerCase();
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
  bg.addColorStop(0.55, p.color);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle foil/paper diagonal sheen bands
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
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
  ctx.fillText(p.brand.toUpperCase(), 128, 38, 210);

  // Central cream medallion
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.ellipse(128, 126, 86, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rich shaded product illustration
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

  if (/cookie|biscuit|bread|bun|cake|chocolate|chips|namkeen|fries|nuggets/.test(n)) {
    for (let i = 0; i < 5; i++) {
      const xx = 74 + i * 26;
      const yy = 120 + (i % 2) * 14;
      food(xx, yy, 24, 16, /chocolate/.test(n) ? '#8f5232' : '#f4c678', /chocolate/.test(n) ? '#3d1e10' : '#a86424');
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = /chocolate/.test(n) ? '#e6a874' : '#7b4920';
        ctx.beginPath();
        ctx.arc(xx + (r() - 0.5) * 28, yy + (r() - 0.5) * 18, 1.4 + r() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (/rice|flour|oat|dal|chickpea|seed|powder|masala|cereal|kibble|nut|noodle/.test(n)) {
    ctx.fillStyle = '#805c38';
    ctx.beginPath();
    ctx.ellipse(128, 134, 70, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 120; i++) {
      const t = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const xx = 128 + Math.cos(t) * 60 * d;
      const yy = 124 + Math.sin(t) * 24 * d;
      food(xx, yy, 3 + r() * 3, 2 + r() * 2, /chilli|masala/.test(n) ? '#d64c24' : '#edd596', '#9e7744');
    }
  } else if (/apple|banana|tomato|carrot|juice|mango|orange|fruit|pea/.test(n)) {
    for (let i = 0; i < 5; i++) {
      const xx = 72 + i * 27;
      const yy = 130 + (i % 2) * 16;
      food(xx, yy, 23, 23, /mango|orange|carrot|banana/.test(n) ? '#ffc83d' : /pea/.test(n) ? '#78b552' : '#e04f47', '#9e4422');
      ctx.strokeStyle = '#4f7a30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xx, yy - 18);
      ctx.lineTo(xx + 6, yy - 28);
      ctx.stroke();
    }
  } else if (/milk|curd|cheese|butter|paneer|ice cream|coffee|oil|water/.test(n)) {
    ctx.fillStyle = /coffee/.test(n) ? '#5a3922' : /oil/.test(n) ? '#eab238' : '#fcfcf2';
    ctx.beginPath();
    ctx.ellipse(128, 130, 64, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c1a98b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(112, 118, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(76, 84, 172, 168);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, p.color);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(92, 88, 72, 72);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(102, 100, 52, 32);
    ctx.fillStyle = c1;
    ctx.fillRect(106, 76, 44, 13);
  }

  // Product title & unit footer
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const words = p.name.toUpperCase().split(' ');
  const lines = [''];
  for (const w of words) {
    const idx = lines.length - 1;
    if ((lines[idx] + ' ' + w).trim().length > 13 && lines[idx]) lines.push(w);
    else lines[idx] = (lines[idx] + ' ' + w).trim();
  }
  lines.slice(0, 2).forEach((line, idx) => ctx.fillText(line, 128, 198 + idx * 24, 232));

  // Net quantity & price badge
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 232, 256, 24);
  ctx.fillStyle = '#fef6dc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${p.unit.toUpperCase()}  •  ₹${p.price}  •  ${p.sku}`, 128, 248, 240);

  return c;
}

function makeFoldNormalMap(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, size, size);
  // Subtle micro paper/foil crease shading in R/G channels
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

export class ProductPipeline {
  constructor(assetLoader) {
    this.loader = assetLoader;
    this.textures = new Map();
    this.protoCache = new Map();
    this.art = {};
    this.foldNormal = null;
  }

  buildArtCatalog(products) {
    if (!this.foldNormal && typeof document !== 'undefined') {
      this.foldNormal = makeFoldNormalMap(256);
    }
    for (const p of products) {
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
    const tplKey = templateKeyForProduct(p);
    // Real Poly Haven / Khronos models for produce & bakery hero items
    const n = p.name.toLowerCase();
    if (tplKey === 'produce') {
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
    if (/cake/.test(n)) {
      try {
        const { scene } = await this.loader.instantiateGLB('/assets/models/strawberry_chocolate_cake.glb');
        scene.scale.setScalar(0.95 * scale);
        return scene;
      } catch {}
    }
    if (/bun/.test(n)) {
      try {
        const { scene } = await this.loader.instantiateGLB('/assets/models/hamburger_buns.glb');
        scene.scale.setScalar(1.3 * scale);
        return scene;
      } catch {}
    }

    const url = KIND_TO_TEMPLATE[tplKey] || KIND_TO_TEMPLATE.box;
    const { scene } = await this.loader.instantiateGLB(url);
    const labelTex = this.textures.get(p.id);
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const matName = (obj.material?.name || '').toLowerCase();
      if (obj.name.includes('LabelBody') || matName.includes('packlabel')) {
        const mat = obj.material.clone();
        if (labelTex) mat.map = labelTex;
        mat.color.set('#ffffff');
        if (this.foldNormal && (tplKey === 'chips' || tplKey === 'biscuit' || tplKey === 'rice_bag' || tplKey === 'detergent')) {
          mat.normalMap = this.foldNormal;
          mat.normalScale = new THREE.Vector2(0.35, 0.35);
        }
        mat.needsUpdate = true;
        obj.material = mat;
      } else if (obj.name.includes('BottleCap') || obj.name.includes('FlipCap')) {
        const mat = obj.material.clone();
        mat.color.set(p.color);
        obj.material = mat;
      }
    });
    scene.scale.setScalar(scale);
    return scene;
  }

  /**
   * Creates GPU-instanced meshes for all shelf placements of a single product,
   * reducing 1,080+ shelf draw calls to ~1-3 instanced draw calls per product.
   */
  async createInstancedShelfGroup(p, placements) {
    if (!placements.length) return new THREE.Group();
    if (!this.protoCache.has(p.id)) {
      this.protoCache.set(p.id, this.createProductMesh(p, 0.95));
    }
    const proto = await this.protoCache.get(p.id);
    proto.updateMatrixWorld(true);

    const grp = new THREE.Group();
    const dummy = new THREE.Object3D();
    const meshMatrix = new THREE.Matrix4();

    proto.traverse((child) => {
      if (!child.isMesh) return;
      const inst = new THREE.InstancedMesh(child.geometry, child.material, placements.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      for (let i = 0; i < placements.length; i++) {
        const pl = placements[i];
        dummy.position.set(pl.x, pl.y, pl.z);
        dummy.rotation.set(0, pl.yaw, 0);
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
