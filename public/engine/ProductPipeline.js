import * as THREE from 'three';

export function templateKeyForProduct(p) {
  const k = String(p?.kind || p?.category || '').toLowerCase();
  const txt = `${p?.department || ''} ${p?.name || ''}`.toLowerCase();
  if (k === 'produce') return /banana|carrot/.test(txt) ? 'produce_tall' : 'produce_round';
  if (k === 'bottle') {
    if (/oil|sesame/.test(txt)) return 'bottle_oil';
    if (/shampoo|lotion|vim|lizol|harpic/.test(txt)) return 'bottle_cleaner';
    return 'bottle_drink';
  }
  if (k === 'carton') return /juice/.test(txt) ? 'carton_juice' : 'carton_milk';
  if (k === 'bag') {
    if (/rice|atta|flour|dal|chana|salt|surf/.test(txt)) return 'sack_grain';
    return 'pouch_snack';
  }
  if (k === 'cup') return /ghee|gulab/.test(txt) ? 'jar_wide' : 'cup_tub';
  if (k === 'pack') return /noodle|cheese|bread|biscuit/.test(txt) ? 'pack_wrap' : 'box_cereal';
  if (k === 'ethnic' || k === 'menswear' || k === 'womenswear' || k === 'fashion') return 'apparel';
  if (k === 'lifestyle' || k === 'footwear' || k === 'watch') return 'giftbox';
  if (k === 'electronics' || k === 'laptop' || k === 'phone') return 'device';
  if (k === 'appliance') return 'appliance';
  if (k === 'cinema') return 'ticketbox';
  if (/tea|coffee|masala|powder|soap|mix/.test(txt)) return 'box_spice';
  return 'box_cereal';
}

const PALETTES = {
  red: ['#c9242b', '#fce5d8', '#ffd23f'],
  green: ['#1d7a46', '#e7f5ec', '#9ce073'],
  saffron: ['#d96518', '#fff4e0', '#ffb703'],
  blue: ['#195fa8', '#e6f1fc', '#5bc0eb'],
  purple: ['#6d3896', '#f4ebf9', '#e2b6ff'],
  gold: ['#b67d1b', '#fbf3dc', '#ffe066'],
  teal: ['#147a7e', '#e5f7f7', '#56cfe1'],
};

function pickPalette(p) {
  const txt = `${p.department || ''} ${p.brand || ''} ${p.name || ''}`.toLowerCase();
  if (/aavin|dairy|milk|amul|surf|water|tech|laptop|mobile/.test(txt)) return PALETTES.blue;
  if (/spice|masala|chilli|tomato|tea|coffee|snack|lays|kurkure|maggi/.test(txt)) return PALETTES.red;
  if (/fruit|veg|organic|medimix|herbal|himalaya|saffola|green/.test(txt)) return PALETTES.green;
  if (/ghee|oil|biscuit|britannia|parle|gold|silk|kanchipuram/.test(txt)) return PALETTES.gold;
  if (/haldiram|noodle|dal|atta|rice|ethnic/.test(txt)) return PALETTES.saffron;
  if (/care|shampoo|soap|perfume|cinema|cineplex/.test(txt)) return PALETTES.purple;
  return PALETTES.teal;
}

/**
 * Generates crisp 512x512 original Indian retail packaging & product artwork.
 */
export class ProductPipeline {
  constructor(assetLoader) {
    this.assetLoader = assetLoader;
    this.artMap = new Map();
    this.texCache = new Map();
    this.baseGeos = null;
  }

  ensureGeos() {
    if (this.baseGeos) return this.baseGeos;
    this.baseGeos = {
      box: new THREE.BoxGeometry(0.24, 0.30, 0.14),
      box_cereal: new THREE.BoxGeometry(0.24, 0.32, 0.10),
      box_spice: new THREE.BoxGeometry(0.18, 0.22, 0.08),
      pack_wrap: new THREE.BoxGeometry(0.26, 0.18, 0.14),
      carton_milk: new THREE.BoxGeometry(0.16, 0.34, 0.16),
      carton_juice: new THREE.BoxGeometry(0.15, 0.32, 0.14),
      sack_grain: new THREE.CylinderGeometry(0.13, 0.15, 0.34, 12),
      pouch_snack: new THREE.CylinderGeometry(0.10, 0.12, 0.30, 12),
      bottle_oil: new THREE.CylinderGeometry(0.08, 0.10, 0.36, 14),
      bottle_cleaner: new THREE.CylinderGeometry(0.075, 0.09, 0.32, 14),
      bottle_drink: new THREE.CylinderGeometry(0.07, 0.085, 0.30, 14),
      cup_tub: new THREE.CylinderGeometry(0.11, 0.08, 0.19, 14),
      jar_wide: new THREE.CylinderGeometry(0.10, 0.10, 0.22, 14),
      produce_round: new THREE.SphereGeometry(0.12, 14, 12),
      produce_tall: new THREE.CylinderGeometry(0.07, 0.09, 0.28, 12),
      apparel: new THREE.BoxGeometry(0.32, 0.42, 0.10),
      giftbox: new THREE.BoxGeometry(0.26, 0.18, 0.22),
      device: new THREE.BoxGeometry(0.30, 0.20, 0.04),
      appliance: new THREE.BoxGeometry(0.36, 0.46, 0.32),
      ticketbox: new THREE.BoxGeometry(0.24, 0.30, 0.08),
    };
    return this.baseGeos;
  }

  makePackCanvas(p) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const [primary, light, accent] = pickPalette(p);

    g.fillStyle = light;
    g.fillRect(0, 0, 512, 512);

    // Header brand ribbon
    g.fillStyle = primary;
    g.fillRect(0, 0, 512, 118);

    // Diagonal modern accent stripe
    g.fillStyle = accent;
    g.beginPath();
    g.moveTo(0, 118);
    g.lineTo(512, 102);
    g.lineTo(512, 134);
    g.lineTo(0, 150);
    g.closePath();
    g.fill();

    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = '800 36px "Inter", "Segoe UI", sans-serif';
    g.fillText(String(p.brand || 'HYPERMART').slice(0, 18).toUpperCase(), 256, 74);

    // Central product title box
    g.fillStyle = '#121822';
    g.font = '800 38px "Inter", "Segoe UI", sans-serif';
    const words = String(p.name || 'Product').split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 14 && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, idx) => g.fillText(ln, 256, 226 + idx * 46));

    // Authentic Veg / Non-Veg dot indicator (FSSAI style for Indian grocery/food)
    const isFood = (p.floor === 1 || p.category === 'food');
    if (isFood) {
      g.strokeStyle = '#147a32';
      g.lineWidth = 4;
      g.strokeRect(32, 422, 34, 34);
      g.fillStyle = '#147a32';
      g.beginPath();
      g.arc(49, 439, 9, 0, Math.PI * 2);
      g.fill();
    }

    // Price & Weight Pill
    g.fillStyle = primary;
    g.beginPath();
    g.roundRect(128, 396, 256, 76, 16);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 34px "Inter", "Segoe UI", sans-serif';
    g.fillText(`Rs. ${p.price || 99}`, 256, 436);
    g.font = '600 20px "Inter", "Segoe UI", sans-serif';
    g.fillStyle = accent;
    g.fillText(String(p.unit || '1 unit').slice(0, 18), 256, 463);

    // Mini barcode right
    g.fillStyle = '#1e2430';
    for (let x = 406; x < 484; x += 6) {
      g.fillRect(x, 420, (x % 12 === 0) ? 3 : 2, 44);
    }

    return c;
  }

  buildArtCatalog(products = []) {
    for (const p of products) {
      if (!p?.id || this.artMap.has(p.id)) continue;
      const c = this.makePackCanvas(p);
      this.artMap.set(p.id, c.toDataURL('image/webp', 0.86));
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.texCache.set(p.id, tex);
    }
    return this.artMap;
  }

  textureFor(p) {
    if (!this.texCache.has(p.id)) {
      this.buildArtCatalog([p]);
    }
    return this.texCache.get(p.id);
  }

  createProductMesh(p) {
    const geos = this.ensureGeos();
    const key = templateKeyForProduct(p);
    const geo = geos[key] || geos.box;
    const tex = this.textureFor(p);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: key === 'bottle' || key === 'device' ? 0.26 : 0.56,
      metalness: key === 'device' || key === 'appliance' ? 0.45 : 0.06,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = p.id;
    mesh.userData = { productId: p.id, floor: p.floor || 1 };
    return mesh;
  }

  createInstancedShelfGroup(products = [], anchors = []) {
    const group = new THREE.Group();
    group.name = 'ShelfProductsGroup';
    for (let i = 0; i < Math.min(products.length, anchors.length); i++) {
      const m = this.createProductMesh(products[i]);
      const a = anchors[i];
      m.position.set(a.x, a.y, a.z);
      if (a.ry) m.rotation.y = a.ry;
      group.add(m);
    }
    return group;
  }
}
