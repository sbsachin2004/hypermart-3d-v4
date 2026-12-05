import * as THREE from 'three';
import { ELEVATORS, ESCALATORS, FLOOR_HEIGHT, RETURN_STATION, floorY } from '../zones.js';

const FONT_STACK = '"Inter", "Noto Sans Tamil", "Noto Sans Devanagari", "Nirmala UI", sans-serif';

function makePuddleMaskTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, size, size);
  let seed = 109;
  const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 38; i++) {
    const x = r() * size, y = r() * size;
    const rx = 25 + r() * 75, ry = 18 + r() * 55;
    const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(18,18,18,0.92)');
    g.addColorStop(0.65, 'rgba(38,38,38,0.65)');
    g.addColorStop(1, 'rgba(122,122,122,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

function makePromoSignTexture({ title, subtitle, highlight, bg1, bg2, accent, items = [] }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 640);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 640);

  const rg = ctx.createRadialGradient(256, 460, 20, 256, 460, 260);
  rg.addColorStop(0, 'rgba(255,255,255,0.22)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 512, 640);

  ctx.fillStyle = '#e2262f';
  ctx.beginPath();
  ctx.roundRect(38, 34, 48, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('HyperMart', 98, 65);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  title.split('\n').forEach((line, i) => ctx.fillText(line, 40, 155 + i * 62));

  if (highlight) {
    ctx.fillStyle = accent;
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText(highlight, 40, 355);
  }
  if (subtitle) {
    ctx.fillStyle = '#f2f6ef';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(subtitle, 40, 405);
  }
  items.forEach((col, i) => {
    const cx = 110 + (i % 4) * 95;
    const cy = 515 + Math.floor(i / 4) * 55;
    const fg = ctx.createRadialGradient(cx - 12, cy - 12, 4, cx, cy, 48);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.25, col);
    fg.addColorStop(1, '#1c1c1c');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHyperMartHeroSignTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 1024, 256);

  const rg = ctx.createLinearGradient(80, 42, 200, 170);
  rg.addColorStop(0, '#f23038');
  rg.addColorStop(1, '#b8131b');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.roundRect(78, 44, 134, 122, 24);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(100, 74); ctx.lineTo(118, 74); ctx.lineTo(132, 126);
  ctx.lineTo(182, 126); ctx.lineTo(192, 86); ctx.lineTo(123, 86);
  ctx.stroke();
  for (const wx of [138, 174]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(wx, 144, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = '900 110px system-ui, sans-serif';
  ctx.fillStyle = '#f23038';
  ctx.fillText('Hyper', 242, 138);
  const w = ctx.measureText('Hyper').width;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Mart', 242 + w, 138);

  ctx.fillStyle = '#f23038';
  ctx.fillRect(190, 186, 68, 6);
  ctx.fillRect(765, 186, 68, 6);
  ctx.fillStyle = '#e7edf2';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('3 - F L O O R   M A L L   •   S U P E R M A R K E T   •   M U L T I P L E X', 512, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePOSMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (lines = [], total = 0, count = 0) => {
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#111a26';
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#b9312a';
    ctx.fillRect(0, 0, 512, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('HyperMart POS  •  Lane 01', 18, 32);

    const shown = lines.slice(-6);
    if (!shown.length) {
      ctx.fillStyle = '#7f93a8';
      ctx.font = '18px monospace';
      ctx.fillText('Ready to scan trolley items...', 22, 110);
    } else {
      ctx.font = '18px monospace';
      shown.forEach((l, i) => {
        ctx.fillStyle = '#e7eff7';
        ctx.fillText(`${i + 1}. ${l.name.slice(0, 22)} x${l.scanned}`, 18, 84 + i * 32);
        ctx.fillStyle = '#a8e688';
        ctx.fillText(`₹${(l.price * l.scanned).toFixed(2)}`, 390, 84 + i * 32);
      });
    }

    ctx.fillStyle = '#19354a';
    ctx.fillRect(0, 294, 512, 90);
    ctx.fillStyle = '#a8c2d8';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`Items Scanned: ${count}`, 20, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`TOTAL: ₹${total.toLocaleString('en-IN')}.00`, 20, 368);
    tex.needsUpdate = true;
  };
  draw();
  return { tex, draw };
}

function makeSimpleSignTexture(text, bg = '#182430', fg = '#ffffff', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = sub ? 'bold 36px system-ui, sans-serif' : 'bold 42px system-ui, sans-serif';
  ctx.fillText(text, 256, sub ? 58 : 78, 480);
  if (sub) {
    ctx.fillStyle = '#cbd6df';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(sub, 256, 98, 480);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class EnvironmentBuilder {
  constructor(scene, pipeline, assetLoader, productPipeline, settings) {
    this.scene = scene;
    this.pipeline = pipeline;
    this.assets = assetLoader;
    this.products = productPipeline;
    this.settings = settings;

    this.floorGroups = new Map([[1, new THREE.Group()], [2, new THREE.Group()], [3, new THREE.Group()]]);
    this.atriumGroup = new THREE.Group();
    this.exteriorGroup = new THREE.Group();
    this.floorGroups.get(1).name = 'Floor1Group';
    this.floorGroups.get(2).name = 'Floor2Group';
    this.floorGroups.get(3).name = 'Floor3Group';
    this.atriumGroup.name = 'AtriumTransportGroup';
    this.exteriorGroup.name = 'Exterior320mGroup';

    this.interactives = [];
    this.targets = [];
    this.productMeshes = [];
    this.liftVisuals = new Map();
    this.escalatorSteps = [];
    this.entranceDoors = [];
    this.signalLights = [];
    this.envLights = {};
    this.posDisplay = null;
    this.scanLaser = null;
    this.conveyorMat = null;
    this.activeFloor = 1;
    this.lang = 'en';
    this.signEntries = [];
    this.cachedAnisotropy = Math.min(8, settings?.maxAnisotropy || 8);
  }

  async loadGLB(relPath) {
    const url = relPath.startsWith('/') ? relPath : `/${relPath.startsWith('assets/') ? relPath : `assets/${relPath}`}`;
    try {
      const res = await this.assets.instantiateGLB(url);
      return res?.scene || res || null;
    } catch {
      return null;
    }
  }

  makeSignTex({ title, subtitle = '', titleTa = '', titleHi = '', bg = '#152d24', fg = '#ffffff', accent = '#d4f18e', w = 1024, h = 256 }) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, 0, w, Math.round(h * 0.11));
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);

    const primary = (this.lang === 'ta' && titleTa) ? titleTa : (this.lang === 'hi' && titleHi) ? titleHi : title;
    const secondary = subtitle || ((this.lang === 'en' && titleTa) ? titleTa : title);

    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const px = h >= 360 ? 56 : 48;
    g.font = `800 ${px}px ${FONT_STACK}`;
    g.fillText(primary, w / 2, secondary ? h * 0.44 : h * 0.54, w - 64);

    if (secondary) {
      g.fillStyle = accent;
      g.font = `700 ${Math.round(px * 0.54)}px ${FONT_STACK}`;
      g.fillText(secondary, w / 2, h * 0.77, w - 64);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.cachedAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }

  addSignBoard(parent, spec, pos, rotY = 0, size = [3.6, 0.9]) {
    const tex = this.makeSignTex(spec);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.46,
      roughness: 0.35,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(...pos);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    this.signEntries.push({ mesh, spec });
    return mesh;
  }

  setLanguage(lang) {
    this.lang = lang || 'en';
    for (const e of this.signEntries) {
      const next = this.makeSignTex(e.spec);
      e.mesh.material.map?.dispose?.();
      e.mesh.material.map = next;
      e.mesh.material.emissiveMap = next;
      e.mesh.material.needsUpdate = true;
    }
  }

  groundToY(obj, targetY) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (!Number.isFinite(box.min.y)) return;
    obj.position.y += targetY - box.min.y;
    obj.updateMatrixWorld(true);
  }

  async setupHDRIAndLighting() {
    this.scene.background = new THREE.Color('#070d1a');
    this.scene.fog = new THREE.Fog('#070d1a', 55, 165);

    try {
      const hdr = await this.assets.loadHDR('/assets/hdri/hansaplatz_1k.hdr');
      this.scene.environment = hdr.envMap;
      this.scene.environmentIntensity = 0.76;
    } catch {}

    const hemi = new THREE.HemisphereLight('#c4d8f8', '#3c3024', 0.95);
    this.scene.add(hemi);

    const sunKey = new THREE.DirectionalLight('#fff2dc', 1.25);
    sunKey.position.set(18, 32, 34);
    sunKey.castShadow = !!this.pipeline.renderer?.shadowMap?.enabled;
    sunKey.shadow.mapSize.set(this.settings.detail >= 2 ? 2048 : 1024, this.settings.detail >= 2 ? 2048 : 1024);
    sunKey.shadow.camera.near = 2;
    sunKey.shadow.camera.far = 95;
    sunKey.shadow.camera.left = -35;
    sunKey.shadow.camera.right = 35;
    sunKey.shadow.camera.top = 35;
    sunKey.shadow.camera.bottom = -35;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
    this.scene.add(sunKey);

    const floorFill = new THREE.PointLight('#fff6e8', 28, 52, 1.35);
    floorFill.position.set(0, 4.8, 0);
    this.scene.add(floorFill);

    const canopyWarm = new THREE.PointLight('#ffe0a8', 16, 26, 1.5);
    canopyWarm.position.set(0, 3.8, 22.8);
    this.scene.add(canopyWarm);

    const streetWash = new THREE.PointLight('#ffdca4', 18, 42, 1.6);
    streetWash.position.set(0, 6.2, 39.0);
    this.scene.add(streetWash);

    this.envLights = { hemi, sunKey, floorFill, canopyWarm, streetWash };
  }

  async build(catalog) {
    this.catalog = catalog;
    await this.setupHDRIAndLighting();

    this.scene.add(this.atriumGroup);
    this.scene.add(this.exteriorGroup);
    for (const g of this.floorGroups.values()) this.scene.add(g);

    this.pbr = {
      asphalt: this.assets.loadPBRSet('/assets/textures/asphalt_02', [22, 6]),
      puddleMask: makePuddleMaskTexture(512),
      tile: this.assets.loadPBRSet('/assets/textures/floor_tiles_04', [14, 14]),
      pavers: this.assets.loadPBRSet('/assets/textures/concrete_pavers_02', [16, 6]),
      concrete: this.assets.loadPBRSet('/assets/textures/brushed_concrete', [6, 2]),
      metal: this.assets.loadPBRSet('/assets/textures/blue_metal_plate', [6, 2]),
      wood: this.assets.loadPBRSet('/assets/textures/american_walnut_veneer', [3, 2]),
      stone: this.assets.loadPBRSet('/assets/textures/grey_cartago_01', [4, 2]),
    };

    // Load all reusable V4 + V6 GLBs cleanly in parallel
    const propList = [
      ['pot', 'models/pot_ceramic.glb'],
      ['palm', 'models/palm_tree.glb'],
      ['anthurium', 'models/anthurium_botany_01.glb'],
      ['calathea', 'models/calathea_orbifolia_01.glb'],
      ['fern', 'models/fern_02.glb'],
      ['rackDetailed', 'models/clothing_rack_detailed.glb'],
      ['sareeTable', 'models/saree_folded_table.glb'],
      ['footwearRack', 'models/footwear_rack.glb'],
      ['mannequin', 'models/mannequin.glb'],
      ['bench', 'models/mall_bench.glb'],
      ['elecTable', 'models/electronics_table.glb'],
      ['tv', 'models/tv_display.glb'],
      ['washer', 'models/appliance_washer.glb'],
      ['foodDining', 'models/foodcourt_dining.glb'],
      ['cinemaLounge', 'models/cinema_lounge.glb'],
      ['arcade', 'models/arcade_cabinet.glb'],
      ['trolley', 'models/trolley.glb'],
      ['bag', 'models/shopping_bag.glb'],
      ['scannerGun', 'models/scanner_gun.glb'],
      ['fridge', 'models/commercial_refrigerator.glb'],
      ['streetLamp', 'models/street_lamp_01.glb'],
      ['manhole', 'models/water_manhole_cover.glb'],
      ['islandTree', 'models/island_tree_01.glb'],
      ['cctv', 'models/security_camera_01.glb'],
      ['extinguisher', 'models/korean_fire_extinguisher_01.glb'],
      ['fireAlarm', 'models/fire_alarm.glb'],
      ['wetSign', 'models/WetFloorSign_01.glb'],
      ['chalkboard', 'models/standing_chalkboard_01.glb'],
      ['trashCan', 'models/metal_trash_can.glb'],
    ];
    const loaded = await Promise.all(propList.map(([, p]) => this.loadGLB(p)));
    this.props = Object.fromEntries(propList.map(([k], i) => [k, loaded[i]]));

    this.buildArchitectureShell();
    this.buildAtriumAndTransports();
    await this.buildFloor1Supermarket(catalog);
    await this.buildFloor2Fashion(catalog);
    await this.buildFloor3Entertainment(catalog);
    this.buildV4Checkouts();
    this.buildIndianNightExterior();
    this.placeGroundedPropsAndPlants();

    this.setActiveFloor(1, true);
    return this;
  }

  buildArchitectureShell() {
    const floorMat1 = new THREE.MeshStandardMaterial({ ...this.pbr.tile, color: '#eae6de', roughness: 0.20, metalness: 0.08, envMapIntensity: 1.45 });
    const floorMat2 = new THREE.MeshStandardMaterial({ ...this.pbr.tile, color: '#f2ece2', roughness: 0.24, metalness: 0.06, envMapIntensity: 1.25 });
    const floorMat3 = new THREE.MeshStandardMaterial({ ...this.pbr.wood, color: '#c49d76', roughness: 0.36, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({ ...this.pbr.stone, color: '#d6dbd4', roughness: 0.68 });
    const darkCladdingMat = new THREE.MeshStandardMaterial({ ...this.pbr.metal, color: '#1b2028', metalness: 0.72, roughness: 0.34 });
    const woodMat = new THREE.MeshStandardMaterial({ ...this.pbr.wood, color: '#9c7148', roughness: 0.48 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#dfb14b', roughness: 0.24, metalness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#1b2c38', roughness: 0.06, metalness: 0.16, transparent: true, opacity: 0.26,
      clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.5, depthWrite: false,
    });
    const ledMat = new THREE.MeshStandardMaterial({ color: '#fff8ea', emissive: '#ffefd0', emissiveIntensity: 1.45 });

    this.mats = { wallMat, darkCladdingMat, woodMat, goldMat, glassMat, ledMat };

    // Floor 1 interior marble tile slab (y = 0)
    const f1Slab = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.20, 48.0), floorMat1);
    f1Slab.position.set(0, -0.10, -3.0);
    f1Slab.receiveShadow = true;
    this.floorGroups.get(1).add(f1Slab);

    // Floors 2 & 3 slabs framing Central Triple-Height Atrium Void (x in [-8.5..8.5], z in [-13.5..9.5])
    const addUpperSlab = (parent, yBase, mat) => {
      const y = yBase - 0.14;
      for (const [cx, cz, w, d] of [
        [-15.25, -3.0, 13.5, 46.4],
        [15.25, -3.0, 13.5, 46.4],
        [0, -19.85, 17.0, 12.7],
        [0, 14.75, 17.0, 10.5],
      ]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), mat);
        m.position.set(cx, y, cz);
        m.receiveShadow = true;
        parent.add(m);
      }
      const railY = yBase + 0.58;
      for (const [rx, rz, rw, rd] of [
        [-8.5, -2.0, 0.08, 23.0], [8.5, -2.0, 0.08, 23.0],
        [0, -13.5, 17.0, 0.08], [0, 9.5, 17.0, 0.08],
      ]) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.12, rd), glassMat);
        g.position.set(rx, railY, rz);
        parent.add(g);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.05, 0.06, rd + 0.05), goldMat);
        cap.position.set(rx, yBase + 1.16, rz);
        parent.add(cap);
      }
      for (const sx of [-18.5, -14.5, -10.5, 10.5, 14.5, 18.5]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 34), ledMat);
        strip.position.set(sx, yBase + 5.18, -3);
        parent.add(strip);
      }
    };
    addUpperSlab(this.floorGroups.get(2), floorY(2), floorMat2);
    addUpperSlab(this.floorGroups.get(3), floorY(3), floorMat3);

    // Industrial Steel Ceiling Trusses, Linear LED Luminaires & Galvanized HVAC Ducts (Floor 1 wings + Mezzanine)
    const trussMat = new THREE.MeshStandardMaterial({ color: '#2b313a', metalness: 0.72, roughness: 0.42 });
    const ductMat = new THREE.MeshStandardMaterial({ color: '#7a828a', metalness: 0.78, roughness: 0.35 });
    for (const x of [-14, -10, 10, 14]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 42), trussMat);
      beam.position.set(x, 5.18, -2);
      this.floorGroups.get(1).add(beam);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 36), ledMat);
      strip.position.set(x, 5.04, -1);
      this.floorGroups.get(1).add(strip);
    }
    for (const z of [-10, 0, 10]) {
      for (const sx of [-13.2, 13.2]) {
        const duct = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.32, 0.50), ductMat);
        duct.position.set(sx, 5.12, z);
        this.floorGroups.get(1).add(duct);
      }
    }

    // Perimeter Architectural Shell + V4 Facade Curtain Wall + Upper Mall Curtain Walls
    const shell = new THREE.Group();
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(44.6, 16.8, 0.5), wallMat);
    backWall.position.set(0, 8.4, -26.2);
    shell.add(backWall);

    for (const sx of [-1, 1]) {
      const f1Side = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 47.4), wallMat);
      f1Side.position.set(sx * 18.2, 2.7, -2.7);
      shell.add(f1Side);
      const upperSide = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11.3, 46.6), wallMat);
      upperSide.position.set(sx * 22.15, 11.05, -3.1);
      shell.add(upperSide);
    }

    // Warm Vertical Wood-Slat Feature Wall beside Trolley Return (V4 Ref 6)
    const slatWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.6, 0.14), woodMat);
    slatWall.position.set(-10.5, 2.3, 19.8);
    shell.add(slatWall);

    // Full-Height Front Glass Curtain Wall + Mullions (z = 21.0, opening at [-2.75..2.75])
    for (const side of [-1, 1]) {
      for (let x = 4.1; x <= 13.5; x += 2.35) {
        const wx = side * x;
        const pane = new THREE.Mesh(new THREE.BoxGeometry(2.26, 4.6, 0.06), glassMat);
        pane.position.set(wx, 2.35, 21.0);
        shell.add(pane);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.7, 0.14), darkCladdingMat);
        mullion.position.set(wx - side * 1.15, 2.35, 21.0);
        shell.add(mullion);
      }
      // Stone corner piers & Illuminated V4 Promo Lightboxes
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.8, 0.85), wallMat);
      pier.position.set(side * 16.4, 3.4, 21.0);
      shell.add(pier);

      const adTex = side < 0
        ? makePromoSignTexture({
            title: 'Fresh\nGroceries\nEveryday', highlight: '', subtitle: 'Farm to Shelf Produce',
            bg1: '#184b2c', bg2: '#0b2414', accent: '#b7e65e',
            items: ['#d63a2f', '#f1b62e', '#6cb342', '#e86f2c', '#82468c', '#e8c438', '#429b5b', '#d9483b'],
          })
        : makePromoSignTexture({
            title: 'Big\nSavings\nEveryday', highlight: '50% OFF', subtitle: 'Selected Grocery Lines',
            bg1: '#d91f2a', bg2: '#7a0d14', accent: '#ffd85e',
            items: ['#f2c146', '#71a25e', '#f8e9ce', '#dc7d37'],
          });
      const adBox = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 4.1, 0.16),
        new THREE.MeshStandardMaterial({ map: adTex, emissive: '#ffffff', emissiveMap: adTex, emissiveIntensity: 1.05, roughness: 0.2 })
      );
      adBox.position.set(side * 16.4, 3.8, 21.48);
      shell.add(adBox);

      // Upper 2nd & 3rd floor architectural curtain glass & gold fins
      const uGlass = new THREE.Mesh(new THREE.BoxGeometry(22.2, 10.6, 0.12), glassMat);
      uGlass.position.set(side * 11.1, 11.1, 20.1);
      shell.add(uGlass);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 16.8, 0.9), goldMat);
      fin.position.set(side * 21.9, 8.4, 20.4);
      shell.add(fin);
    }

    // Illuminated Parapet + Hero HyperMart Branding + Cantilevered Wood-Soffit Canopy
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(37.0, 2.2, 0.9), darkCladdingMat);
    parapet.position.set(0, 5.8, 21.0);
    shell.add(parapet);
    const coveLed = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: '#ffe5b4', emissive: '#ffd285', emissiveIntensity: 2.2 }));
    coveLed.position.set(0, 6.75, 21.48);
    shell.add(coveLed);

    const heroTex = makeHyperMartHeroSignTexture();
    const heroSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.8, 2.35),
      new THREE.MeshStandardMaterial({ map: heroTex, emissive: '#ffffff', emissiveMap: heroTex, emissiveIntensity: 1.25, roughness: 0.25 })
    );
    heroSign.position.set(0, 5.75, 21.49);
    shell.add(heroSign);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.32, 3.4), darkCladdingMat);
    canopy.position.set(0, 4.15, 22.3);
    shell.add(canopy);
    const canopySoffit = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.05, 3.1), woodMat);
    canopySoffit.position.set(0, 3.98, 22.25);
    shell.add(canopySoffit);
    for (let cx = -4; cx <= 4; cx += 2) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 2.8), ledMat);
      st.position.set(cx, 3.95, 22.25);
      shell.add(st);
    }

    // Upper rooftop crown sign
    this.addSignBoard(shell, {
      title: 'HYPERMART 3D • GRAND MALL & MULTIPLEX',
      subtitle: 'F1 HYPERMARKET • F2 FASHION • F3 ELECTRONICS • FOOD COURT • CINEPLEX',
      bg: '#0c182c',
      accent: '#f7b731',
      w: 1024,
      h: 256,
    }, [0, 15.2, 20.5], 0, [16.5, 2.2]);

    // Sliding Automatic Entrance Glass Doors with crisp yellow decals (<<< Automatic Door >>>)
    const doorDecalTex = makeSimpleSignTexture('<<<  Automatic Door  >>>', '#eec12c', '#181818');
    for (const side of [-1, 1]) {
      const doorGrp = new THREE.Group();
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.55, 0.06), glassMat);
      glassPane.position.y = 1.8;
      doorGrp.add(glassPane);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.10, 0.10), darkCladdingMat);
      frame.position.y = 3.6;
      doorGrp.add(frame);
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), new THREE.MeshBasicMaterial({ map: doorDecalTex }));
      decal.position.set(0, 1.15, 0.036);
      doorGrp.add(decal);
      const decalBack = decal.clone();
      decalBack.position.z = -0.036;
      decalBack.rotation.y = Math.PI;
      doorGrp.add(decalBack);
      doorGrp.position.set(side * 1.38, 0, 21.0);
      shell.add(doorGrp);
      this.entranceDoors.push({ grp: doorGrp, side });
    }

    // Store Directory Pillar at entrance right (7.6, 1.7, 21.55)
    this.addSignBoard(shell, {
      title: 'HYPERMART DIRECTORY',
      subtitle: 'F1 GROCERIES • F2 SILKS • F3 CINEPLEX',
      bg: '#141921',
      accent: '#f5a623',
      w: 512,
      h: 768,
    }, [7.6, 1.8, 21.55], 0, [2.1, 3.4]);

    // Triple-height roof + skylight frame
    for (const [rx, rz, rw, rd] of [[-15.25, -3.0, 13.6, 46.6], [15.25, -3.0, 13.6, 46.6], [0, 14.8, 17.0, 10.6], [0, -23.0, 17.0, 6.4]]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.3, rd), darkCladdingMat);
      r.position.set(rx, 16.7, rz);
      shell.add(r);
    }
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(17.0, 29.6), new THREE.MeshBasicMaterial({ color: '#1b355c', side: THREE.DoubleSide }));
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, 16.75, -5.2);
    shell.add(skylight);

    this.atriumGroup.add(shell);
  }

  buildAtriumAndTransports() {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.24, metalness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2530', roughness: 0.45, metalness: 0.35 });
    const { goldMat, glassMat } = this.mats;
    const stepMat = new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.55, metalness: 0.4 });
    const yellowTrim = new THREE.MeshStandardMaterial({ color: '#f4b400', roughness: 0.4 });

    for (const e of ELEVATORS) {
      const shaft = new THREE.Group();
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 16.6, 0.16), steelMat);
          col.position.set(e.x + sx * (e.halfW + 0.08), 8.3, e.z + sz * (e.halfD + 0.08));
          shaft.add(col);
        }
      }
      const backGlass = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2, 16.4, 0.06), glassMat);
      backGlass.position.set(e.x, 8.2, e.z - e.halfD - 0.05);
      shaft.add(backGlass);

      const car = new THREE.Group();
      car.position.set(e.x, 0, e.z);
      const carFloor = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2 - 0.08, 0.12, e.halfD * 2 - 0.08), darkMat);
      carFloor.position.y = -0.06;
      const carRoof = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2, 0.14, e.halfD * 2), goldMat);
      carRoof.position.y = 2.75;
      const carLight = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ color: '#fff8e6' }));
      carLight.rotation.x = Math.PI / 2;
      carLight.position.y = 2.66;
      car.add(carFloor, carRoof, carLight);

      const landingDoors = [];
      for (const f of [1, 2, 3]) {
        const fy = floorY(f);
        const doorL = new THREE.Mesh(new THREE.BoxGeometry(e.halfW - 0.02, 2.55, 0.07), glassMat);
        doorL.position.set(e.x - e.halfW * 0.5, fy + 1.28, e.doorZ);
        const doorR = new THREE.Mesh(new THREE.BoxGeometry(e.halfW - 0.02, 2.55, 0.07), glassMat);
        doorR.position.set(e.x + e.halfW * 0.5, fy + 1.28, e.doorZ);
        shaft.add(doorL, doorR);
        landingDoors.push({ floor: f, doorL, doorR, baseX: e.x, halfW: e.halfW });

        const btn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.08), goldMat);
        btn.position.set(e.x + e.halfW + 0.24, fy + 1.25, e.doorZ + 0.08);
        shaft.add(btn);

        this.addSignBoard(shaft, {
          title: `${e.id === 'lift-west' ? 'LIFT 1' : 'LIFT 2'} • FLOOR ${f}`,
          subtitle: 'TROLLEY ACCESSIBLE • [E]',
          bg: '#0c1c32',
          accent: '#4cd137',
        }, [e.x, fy + 3.05, e.doorZ + 0.05], 0, [2.4, 0.58]);

        this.interactives.push({
          type: 'lift-call',
          liftId: e.id,
          floor: f,
          pos: new THREE.Vector3(e.x, fy, e.doorZ + 0.9),
          label: `Call ${e.label} to Floor ${f} [E]`,
        });
      }

      this.interactives.push({
        type: 'lift-panel',
        liftId: e.id,
        pos: new THREE.Vector3(e.x, 0, e.z),
        label: `Select Floor inside ${e.label} [E]`,
      });

      shaft.add(car);
      this.atriumGroup.add(shaft);
      this.liftVisuals.set(e.id, { spec: e, car, landingDoors });
    }

    const stepGeo = new THREE.BoxGeometry(1.22, 0.14, 0.42);
    for (const esc of ESCALATORS) {
      const y0 = floorY(esc.fromFloor);
      const y1 = floorY(esc.toFloor);
      const len = Math.hypot(y1 - y0, esc.zEnd - esc.zStart);
      const g = new THREE.Group();
      const mid = new THREE.Vector3(esc.x, (y0 + y1) * 0.5, (esc.zStart + esc.zEnd) * 0.5);

      const truss = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, len), darkMat);
      truss.position.copy(mid).add(new THREE.Vector3(0, -0.22, 0));
      truss.lookAt(esc.x, y1 - 0.22, esc.zEnd);
      g.add(truss);

      for (const sx of [-0.74, 0.74]) {
        const railGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, len), glassMat);
        railGlass.position.set(esc.x + sx, mid.y + 0.48, mid.z);
        railGlass.lookAt(esc.x + sx, y1 + 0.48, esc.zEnd);
        g.add(railGlass);

        const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, len + 0.3), darkMat);
        handrail.position.set(esc.x + sx, mid.y + 0.96, mid.z);
        handrail.lookAt(esc.x + sx, y1 + 0.96, esc.zEnd);
        g.add(handrail);
      }

      const count = 22;
      const im = new THREE.InstancedMesh(stepGeo, stepMat, count);
      g.add(im);
      this.escalatorSteps.push({ esc, im, count, y0, y1 });

      this.addSignBoard(g, {
        title: `${esc.dir > 0 ? '▲ UP' : '▼ DOWN'} ESCALATOR`,
        subtitle: 'NO TROLLEYS • USE LIFT',
        bg: '#1c2432',
        accent: esc.dir > 0 ? '#2ecc71' : '#f39c12',
      }, [esc.x, y0 + 2.35, esc.zStart + (esc.dir > 0 ? 0.45 : -0.45)], esc.dir > 0 ? 0 : Math.PI, [1.55, 0.46]);

      this.atriumGroup.add(g);
    }

    const buildStairFlight = (baseY) => {
      const steps = 11;
      const flight = new THREE.Group();
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.48), darkMat);
        sA.position.set(-16.25, baseY + t * 2.75 - 0.12, -15.0 - t * 5.0);
        const noseA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.06), yellowTrim);
        noseA.position.set(-16.25, baseY + t * 2.75 + 0.01, -15.0 - t * 5.0 + 0.20);
        const sB = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.48), darkMat);
        sB.position.set(-14.35, baseY + 2.75 + t * 2.75 - 0.12, -20.0 + t * 5.0);
        const noseB = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.06), yellowTrim);
        noseB.position.set(-14.35, baseY + 2.75 + t * 2.75 + 0.01, -20.0 + t * 5.0 - 0.20);
        flight.add(sA, noseA, sB, noseB);
      }
      const land = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 4.6), darkMat);
      land.position.set(-15.3, baseY + 2.63, -22.3);
      const centerRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 5.4), glassMat);
      centerRail.position.set(-15.3, baseY + 3.2, -17.5);
      flight.add(land, centerRail);
      this.atriumGroup.add(flight);
    };
    buildStairFlight(0);
    buildStairFlight(FLOOR_HEIGHT);
    this.addSignBoard(this.atriumGroup, {
      title: 'STAIRS • படிக்கட்டு • F1-F2-F3',
      subtitle: 'NO TROLLEYS PERMITTED',
      bg: '#1c2432',
      accent: '#ff6b6b',
    }, [-15.3, 2.7, -14.7], 0, [3.2, 0.65]);
  }

  /**
   * Restores V4's rich walnut produce island, cold chillers, metal+oak gondolas,
   * and 1,152 GPU-instanced sculpted GLB packages across all 16 Indian aisles.
   */
  async buildFloor1Supermarket(catalog) {
    const f1 = this.floorGroups.get(1);
    const { woodMat, darkCladdingMat, ledMat } = this.mats;
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.45, metalness: 0.65 });
    const shelfLipMat = new THREE.MeshStandardMaterial({ color: '#e5e2d7', roughness: 0.4 });
    const coldMat = new THREE.MeshStandardMaterial({ color: '#d0dde3', roughness: 0.25, metalness: 0.55 });
    const coldGlow = new THREE.MeshStandardMaterial({ color: '#e6f7ff', emissive: '#cceeff', emissiveIntensity: 1.5 });

    const sections = catalog.sections || [];
    const products = catalog.products || [];
    const batchJobs = [];

    for (const s of sections) {
      const { x, z } = s;
      const ps = products.filter((p) => p.section === s.id);
      const isProduce = s.aisle === 1;
      const isCold = [2, 12].includes(s.aisle);

      const aisleGrp = new THREE.Group();
      aisleGrp.position.set(x, 0, z);

      if (isProduce) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 1.75), woodMat);
        base.position.y = 0.46;
        base.receiveShadow = true;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.9), woodMat);
        rim.position.y = 1.0;
        const pergola = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 1.8), woodMat);
        pergola.position.y = 3.05;
        const pLed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 0.18), ledMat);
        pLed.position.y = 2.96;
        const pSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.42, 0.05),
          new THREE.MeshStandardMaterial({ map: makeSimpleSignTexture('FRESH PRODUCE', '#1a2d1d', '#b8eb74', 'Farm to Shelf') })
        );
        pSign.position.set(0, 1.55, 0.92);
        aisleGrp.add(base, rim, pergola, pLed, pSign);
      } else {
        const back = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.25, 0.12), isCold ? coldMat : shelfMat);
        back.position.y = 1.18;
        aisleGrp.add(back);
        for (const ex of [-2.78, 2.78]) {
          const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 1.85), darkCladdingMat);
          endCap.position.set(ex, 1.22, 0);
          aisleGrp.add(endCap);
        }
        for (const ly of [0.30, 0.94, 1.58, 2.20]) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.06, 1.82), isCold ? coldMat : shelfMat);
          deck.position.y = ly;
          deck.receiveShadow = true;
          aisleGrp.add(deck);
          for (const side of [-1, 1]) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.045, 0.02), shelfLipMat);
            strip.position.set(0, ly + 0.01, side * 0.92);
            aisleGrp.add(strip);
            if (isCold) {
              const led = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.03, 0.03), coldGlow);
              led.position.set(0, ly + 0.52, side * 0.86);
              aisleGrp.add(led);
            }
          }
        }
      }

      // Crisp multilingual overhead aisle directory banner
      this.addSignBoard(aisleGrp, {
        title: `${String(s.aisle).padStart(2, '0')}  ${s.name.toUpperCase()}`,
        titleTa: `${String(s.aisle).padStart(2, '0')}  ${s.nameTa || s.name}`,
        titleHi: `${String(s.aisle).padStart(2, '0')}  ${s.nameHi || s.name}`,
        subtitle: `HYPERMART AISLE ${s.aisle}`,
        bg: '#152d24',
        accent: s.color || '#d4f18e',
      }, [0, 3.15, 0], 0, [3.2, 0.86]);

      f1.add(aisleGrp);

      // Stock 18 instances per product (3 rows x 2 sides x 3 columns -> 1,152 items total!)
      const levels = isProduce ? [1.14] : [0.46, 1.10, 1.74];
      for (const [j, p] of ps.entries()) {
        if (p.stock <= 0) continue;
        const px = x - 2.02 + j * 1.35;
        const placements = [];
        for (const side of [-1, 1]) {
          for (const ly of levels) {
            for (const k of [-0.35, 0, 0.35]) {
              const pz = z + side * 0.60;
              this.targets.push({ id: p.id, floor: 1, product: p, x: px + k, y: ly, z: pz, w: 0.32, h: 0.44, d: 0.36 });
              placements.push({ x: px + k, y: ly, z: pz, yaw: side === 1 ? 0 : Math.PI });
            }
          }
        }
        batchJobs.push(this.products.createInstancedShelfGroup(p, placements, this.settings?.detail ?? 2).then((grp) => f1.add(grp)));
      }
    }
    await Promise.all(batchJobs);

    // Overhead Departmental Directional Nav Board (V4 Ref 2)
    this.addSignBoard(f1, {
      title: '↑ CHECKOUT   •   ↑ PRODUCE',
      subtitle: '↑ LIFT TO F2 FASHION & F3 CINEPLEX',
      bg: '#174834',
      accent: '#a4db8c',
      w: 512,
      h: 384,
    }, [5.5, 4.1, 8.0], 0, [2.6, 1.8]);

    // Trolley Return Station Bay & Sign (-5.7, 17.5)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.06), this.mats.goldMat);
    rail.position.set(-5.7, 0.92, 17.7);
    f1.add(rail);
    const retBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.62, 0.08),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('Trolley Return  →', '#1d3247', '#ffffff', 'Return trolley here [T]'),
        emissive: '#ffffff',
        emissiveMap: makeSimpleSignTexture('Trolley Return  →', '#1d3247', '#ffffff', 'Return trolley here [T]'),
        emissiveIntensity: 0.75,
      })
    );
    retBoard.position.set(-5.7, 0.55, 17.7);
    f1.add(retBoard);
    this.interactives.push({
      type: 'trolley',
      floor: 1,
      pos: new THREE.Vector3(RETURN_STATION.x, 0, RETURN_STATION.z),
      label: 'Take / Return Shopping Trolley [T]',
    });
  }

  /**
   * V4 Physical Checkout Counters (Counters 01..03 at x=6, 10, 14; z=17.5)
   * with moving conveyor, POS billing monitor, red laser scanner & kraft packing bag.
   */
  buildV4Checkouts() {
    const f1 = this.floorGroups.get(1);
    const { woodMat, darkCladdingMat } = this.mats;
    const metalMat = new THREE.MeshStandardMaterial({ color: '#c8d0d6', metalness: 0.92, roughness: 0.16 });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#22262b', roughness: 0.72, metalness: 0.15 });
    this.conveyorMat = beltMat;
    this.posDisplay = makePOSMonitorTexture();

    for (let i = 0; i < 3; i++) {
      const x = 6 + i * 4;
      const z = 17.5;
      const cg = new THREE.Group();
      cg.position.set(x, 0, z);

      const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.96, 1.35), woodMat);
      body.position.y = 0.48;
      body.receiveShadow = true;
      const kick = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.14, 1.38), darkCladdingMat);
      kick.position.y = 0.07;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.07, 1.48), metalMat);
      top.position.y = 0.99;
      const belt = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.03, 0.76), beltMat);
      belt.position.set(-0.45, 1.03, 0);
      cg.add(body, kick, top, belt);

      // Live POS Billing Monitor on Lane 1
      const monStand = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 10), darkCladdingMat);
      monStand.position.set(0.35, 1.22, -0.35);
      const monBezel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.05), darkCladdingMat);
      monBezel.position.set(0.35, 1.48, -0.35);
      const monMat = i === 0
        ? new THREE.MeshStandardMaterial({ map: this.posDisplay.tex, emissive: '#ffffff', emissiveMap: this.posDisplay.tex, emissiveIntensity: 0.95 })
        : new THREE.MeshStandardMaterial({ color: '#1b2838', emissive: '#203040', emissiveIntensity: 0.25 });
      const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.40), monMat);
      monScreen.position.set(0.35, 1.48, -0.38);
      monScreen.rotation.y = Math.PI;
      cg.add(monStand, monBezel, monScreen);

      // Flatbed Scanner + Red Laser Beam
      const scanPlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), darkCladdingMat);
      scanPlate.position.set(0.55, 1.03, -0.05);
      cg.add(scanPlate);
      const laser = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.02, 0.24),
        new THREE.MeshStandardMaterial({ color: '#ff3028', emissive: '#ff2418', emissiveIntensity: 3.0 })
      );
      laser.position.set(0.55, 1.05, -0.05);
      laser.visible = false;
      cg.add(laser);
      if (i === 0) this.scanLaser = laser;

      const term = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), darkCladdingMat);
      term.position.set(0.88, 1.09, -0.45);
      term.rotation.x = -0.35;
      cg.add(term);

      if (this.props.bag) {
        const bag = this.props.bag.clone();
        bag.scale.setScalar(1.3);
        bag.position.set(1.12, 1.02, 0.35);
        cg.add(bag);
      }

      const laneSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.55, 0.10),
        new THREE.MeshStandardMaterial({
          map: makeSimpleSignTexture(`LANE 0${i + 1}`, '#142a22', '#d7f492', 'CHECKOUT'),
          emissive: '#ffffff',
          emissiveMap: makeSimpleSignTexture(`LANE 0${i + 1}`, '#142a22', '#d7f492', 'CHECKOUT'),
          emissiveIntensity: 0.45,
        })
      );
      laneSign.position.set(0, 2.9, 0);
      cg.add(laneSign);
      f1.add(cg);
    }

    this.interactives.push({
      type: 'checkout',
      floor: 1,
      pos: new THREE.Vector3(6, 0, 15.6),
      label: 'Start Manual Billing Counter 01 [E]',
    });
  }

  /**
   * Rebuilt Floor 2: Premium Indian Fashion Showrooms with hanging shirts, folded sarees,
   * footwear racks, mannequins, fashion ad lightboxes, mirrors & trial rooms.
   */
  async buildFloor2Fashion(catalog) {
    const f2 = this.floorGroups.get(2);
    const y = floorY(2);
    const velvet = new THREE.MeshStandardMaterial({ color: '#5c1828', roughness: 0.65 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: '#e2eef8', metalness: 0.95, roughness: 0.04 });

    for (const s of [
      { title: 'VASTHRA SILKS & ETHNIC', titleTa: 'வஸ்த்ரா பட்டு & உடை', subtitle: 'KANCHIPURAM • KURTAS', x: -12.6, z: -5, ry: Math.PI / 2, bg: '#3e1222' },
      { title: 'KAVERI WOMEN & KIDS', titleTa: 'காவேரி மகளிர் & குழந்தைகள்', subtitle: 'SALWAR • WESTERN • KIDS', x: -12.6, z: 7, ry: Math.PI / 2, bg: '#3a1a3d' },
      { title: 'METRO MENSWEAR & DENIM', titleTa: 'மெட்ரோ ஆண்கள் ஆடை', subtitle: 'LINEN SHIRTS • BLAZERS', x: 12.6, z: -5, ry: -Math.PI / 2, bg: '#15273e' },
      { title: 'AURA FOOTWEAR & PERFUMES', titleTa: 'ஆரா காலணிகள் & வாசனை', subtitle: 'SNEAKERS • WATCHES • BAGS', x: 12.6, z: 7, ry: -Math.PI / 2, bg: '#1d2f2b' },
    ]) {
      this.addSignBoard(f2, s, [s.x, y + 3.4, s.z], s.ry, [5.6, 1.05]);
    }

    // Populated clothing racks, folded saree/denim tables, footwear racks & mannequins
    for (const [idx, gz] of [-9, -3, 3, 9].entries()) {
      for (const sx of [-16.0, 16.0]) {
        if (this.props.rackDetailed && idx % 2 === 0) {
          const r = this.props.rackDetailed.clone();
          r.position.set(sx, y, gz);
          this.groundToY(r, y);
          f2.add(r);
        } else if (this.props.footwearRack && sx > 0) {
          const fw = this.props.footwearRack.clone();
          fw.position.set(sx, y, gz);
          this.groundToY(fw, y);
          f2.add(fw);
        } else if (this.props.sareeTable) {
          const st = this.props.sareeTable.clone();
          st.position.set(sx, y, gz);
          this.groundToY(st, y);
          f2.add(st);
        }
        if (this.props.mannequin) {
          const mq = this.props.mannequin.clone();
          mq.position.set(sx + (sx < 0 ? 3.2 : -3.2), y, gz + 1.1);
          mq.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
          this.groundToY(mq, y);
          f2.add(mq);
        }
      }
    }

    // Fashion editorial lightboxes along showroom walls
    const promoLeft = makePromoSignTexture({ title: 'Festive\nSilk\nEdit', highlight: 'NEW', subtitle: 'Handloom Collection', bg1: '#52152c', bg2: '#230812', accent: '#f5c451' });
    const promoRight = makePromoSignTexture({ title: 'Metro\nTailored\nFit', highlight: '30% OFF', subtitle: 'Menswear & Sneakers', bg1: '#152946', bg2: '#0b1424', accent: '#60a5fa' });
    for (const [px, pz, ry, tx] of [[-21.7, -2, Math.PI / 2, promoLeft], [21.7, 2, -Math.PI / 2, promoRight]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.6, 0.14), new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.75 }));
      box.position.set(px, y + 2.3, pz);
      box.rotation.y = ry;
      f2.add(box);
    }

    // Interactive Floor 2 products
    const f2Products = (catalog.mallProducts || []).filter((p) => p.floor === 2);
    const jobs = [];
    f2Products.forEach((p, idx) => {
      const col = idx < 6 ? -16.0 : 16.0;
      const rowZ = -8.5 + (idx % 6) * 3.1;
      const px = col + (col < 0 ? 4.2 : -4.2);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.84, 1.05), velvet);
      ped.position.set(px, y + 0.42, rowZ);
      f2.add(ped);
      jobs.push(
        this.products.createProductMesh(p, 0.95).then((m) => {
          m.position.set(px, y + 1.02, rowZ);
          m.userData = { productId: p.id, floor: 2 };
          f2.add(m);
          this.productMeshes.push({ mesh: m, product: p, floor: 2 });
          this.targets.push({ id: p.id, floor: 2, product: p, x: px, y: y + 1.02, z: rowZ, w: 0.8, h: 1.0, d: 0.8 });
        })
      );
    });
    await Promise.all(jobs);

    // Trial Rooms & Full-Length Mirrors
    for (const sx of [-20.2, 20.2]) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 5.4), velvet);
      cabin.position.set(sx, y + 1.4, 15.0);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.6), mirrorMat);
      mirror.position.set(sx + (sx < 0 ? 1.15 : -1.15), y + 1.25, 15.0);
      f2.add(cabin, mirror);
      this.addSignBoard(f2, { title: 'TRIAL ROOMS', subtitle: 'FITTING SUITE & MIRRORS', bg: '#2c1220', accent: '#f7b731' },
        [sx + (sx < 0 ? 1.2 : -1.2), y + 3.05, 15.0], sx < 0 ? Math.PI / 2 : -Math.PI / 2, [3.0, 0.65]);
    }
    if (this.props.bench) {
      for (const bx of [-4.5, 4.5]) {
        const b = this.props.bench.clone();
        b.position.set(bx, y, 14.5);
        this.groundToY(b, y);
        f2.add(b);
      }
    }
  }

  /**
   * Rebuilt Floor 3: TechZone Electronics, HomePlus Appliances, Furnished Dakshin Food Court
   * & PVR-inspired CinePlex Multiplex Lobby.
   */
  async buildFloor3Entertainment(catalog) {
    const f3 = this.floorGroups.get(3);
    const y = floorY(3);
    const { woodMat, darkCladdingMat, goldMat } = this.mats;

    this.addSignBoard(f3, { title: 'TECHZONE ELECTRONICS & LAPTOPS', titleTa: 'டெக்ஸோன் எலக்ட்ரானிக்ஸ்', subtitle: 'PHONES • LAPTOPS • 4K OLED', bg: '#0c2240', accent: '#38bdf8' }, [-12.6, y + 3.4, -4], Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, { title: 'HOMEPLUS SMART APPLIANCES', titleTa: 'ஹோம்பிளஸ் உபயோகம்', subtitle: 'REFRIGERATORS • WASHERS • KITCHENS', bg: '#142a38', accent: '#2ecc71' }, [-12.6, y + 3.4, 7.5], Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, { title: 'DAKSHIN FOOD COURT & CAFE', titleTa: 'தக்ஷின் உணவகம் & காபி', subtitle: 'FILTER COFFEE • DOSA • INTERACTIVE DEMO', bg: '#3b1c0e', accent: '#f59e0b' }, [12.6, y + 3.4, -5], -Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, { title: 'CINEPLEX MULTIPLEX & ARCADE', titleTa: 'சினிபிளெக்ஸ் சினிமா & கேம்ஸ்', subtitle: '4K LASER • ARCADE • DEMO PASS', bg: '#2b0d2f', accent: '#f43f5e' }, [12.6, y + 3.4, 9.5], -Math.PI / 2, [5.8, 1.05]);

    for (const tz of [-8, 0]) {
      if (this.props.elecTable) {
        const tbl = this.props.elecTable.clone();
        tbl.position.set(-15.5, y, tz);
        this.groundToY(tbl, y);
        f3.add(tbl);
      }
    }
    if (this.props.tv) {
      for (const tz of [-6.5, -1.5]) {
        const tv = this.props.tv.clone();
        tv.position.set(-20.4, y, tz);
        tv.rotation.y = Math.PI / 2;
        this.groundToY(tv, y);
        f3.add(tv);
      }
    }
    if (this.props.washer) {
      for (const wz of [6.0, 8.2, 10.4]) {
        const w = this.props.washer.clone();
        w.position.set(-19.5, y, wz);
        w.rotation.y = Math.PI / 2;
        this.groundToY(w, y);
        f3.add(w);
      }
    }
    if (this.props.fridge) {
      const rf = this.props.fridge.clone();
      rf.position.set(-19.6, y, 3.6);
      rf.rotation.y = Math.PI / 2;
      this.groundToY(rf, y);
      f3.add(rf);
    }

    // East Wing North: Furnished Dakshin Food Court (Counters, Espresso Machine, Digital Menu, Tables + 4 Chairs + Trays)
    const foodCounter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 11.8), woodMat);
    foodCounter.position.set(19.9, y + 0.575, -5.0);
    f3.add(foodCounter);
    this.addSignBoard(f3, {
      title: 'FILTER COFFEE ₹60 • GHEE DOSA ₹140',
      subtitle: 'CHICKEN BIRYANI COMBO ₹280 • KULFI',
      bg: '#2b1208',
      accent: '#fbbf24',
    }, [18.5, y + 2.8, -5.0], -Math.PI / 2, [8.4, 1.25]);

    if (this.props.foodDining) {
      for (const [dx, dz] of [[14.0, -9.0], [14.0, -3.5], [14.0, 2.0]]) {
        const d = this.props.foodDining.clone();
        d.position.set(dx, y, dz);
        this.groundToY(d, y);
        f3.add(d);
      }
    }

    // East Wing South: PVR-style CinePlex Multiplex Lobby (Marquee, Posters, Lounge Sofas, Stanchions, Arcade)
    const cinemaBox = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 10.8), new THREE.MeshStandardMaterial({ color: '#1b0e26', roughness: 0.42 }));
    cinemaBox.position.set(17.7, y + 2.2, 13.0);
    f3.add(cinemaBox);
    this.addSignBoard(f3, {
      title: 'CINEPLEX SCREEN 1 • NOW SHOWING',
      subtitle: 'CHENNAI EXPRESSWAY 4K (INTERACTIVE DEMO PASS)',
      bg: '#1c0b24',
      accent: '#ec4899',
    }, [13.7, y + 2.8, 13.0], -Math.PI / 2, [5.2, 1.45]);

    if (this.props.cinemaLounge) {
      const lg = this.props.cinemaLounge.clone();
      lg.position.set(11.4, y, 10.2);
      lg.rotation.y = -Math.PI / 2;
      this.groundToY(lg, y);
      f3.add(lg);
    }
    if (this.props.arcade) {
      for (const ax of [10.4, 12.2]) {
        const arc = this.props.arcade.clone();
        arc.position.set(ax, y, 16.5);
        arc.rotation.y = Math.PI;
        this.groundToY(arc, y);
        f3.add(arc);
      }
    }

    const f3Products = (catalog.mallProducts || []).filter((p) => p.floor === 3);
    const jobs = [];
    f3Products.forEach((p, idx) => {
      const isEast = idx >= 6;
      const px = (isEast ? 13.8 : -15.5) + (isEast ? -2.2 : 2.6);
      const pz = isEast ? (-9.5 + (idx - 6) * 3.6) : (-8.8 + idx * 3.4);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.84, 0.95), darkCladdingMat);
      ped.position.set(px, y + 0.42, pz);
      f3.add(ped);
      jobs.push(
        this.products.createProductMesh(p, 0.95).then((m) => {
          m.position.set(px, y + 1.02, pz);
          m.userData = { productId: p.id, floor: 3 };
          f3.add(m);
          this.productMeshes.push({ mesh: m, product: p, floor: 3 });
          this.targets.push({ id: p.id, floor: 3, product: p, x: px, y: y + 1.02, z: pz, w: 0.8, h: 1.0, d: 0.8 });
        })
      );
    });
    await Promise.all(jobs);
  }

  /**
   * Restores V4 wet-puddle asphalt, black-yellow curb, bollards & multi-window lit skyline + V5 320m Indian commercial avenue.
   */
  buildIndianNightExterior() {
    const ext = this.exteriorGroup;
    const roadMat = new THREE.MeshStandardMaterial({
      ...this.pbr.asphalt, color: '#525963', roughnessMap: this.pbr.puddleMask, roughness: 0.88, metalness: 0.14, envMapIntensity: 2.0,
    });
    const plazaMat = new THREE.MeshStandardMaterial({
      ...this.pbr.pavers, color: '#9aa0a4', roughness: 0.36, metalness: 0.08, envMapIntensity: 1.35,
    });
    const groundMat = new THREE.MeshStandardMaterial({ color: '#101622', roughness: 0.92 });
    const markingMat = new THREE.MeshStandardMaterial({ color: '#e9e6d8', roughness: 0.45 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: '#c8d0d6', metalness: 0.92, roughness: 0.16 });
    const bollardGlow = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffcf70', emissiveIntensity: 1.8 });

    const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(0, -0.11, 15);
    ext.add(baseGround);

    // Paver parking plaza & forecourt (z = 21..31.5)
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(120, 0.14, 12.0), plazaMat);
    plaza.position.set(0, -0.05, 26.2);
    plaza.receiveShadow = true;
    ext.add(plaza);

    // Main 4-lane reflective wet asphalt road (z in [31..46]) & cross avenue (x in [44..56])
    const road = new THREE.Mesh(new THREE.BoxGeometry(300, 0.05, 15.0), roadMat);
    road.position.set(0, -0.04, 38.5);
    road.receiveShadow = true;
    ext.add(road);

    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.05, 280), roadMat);
    crossRoad.position.set(50.0, -0.038, 12.0);
    ext.add(crossRoad);

    // Median, dashes, zebra crossings & black/yellow curb
    const median = new THREE.Mesh(new THREE.BoxGeometry(280, 0.14, 0.6), new THREE.MeshStandardMaterial({ color: '#39414f', roughness: 0.6 }));
    median.position.set(0, 0.05, 38.0);
    ext.add(median);

    const dashGeo = new THREE.BoxGeometry(2.6, 0.014, 0.15);
    const dashMats = [], stripeMats = [], tmpM = new THREE.Object3D();
    for (let x = -110; x <= 110; x += 6) {
      if (Math.abs(x - 50) < 9) continue;
      for (const lz of [34.4, 41.6]) {
        tmpM.position.set(x, -0.008, lz);
        tmpM.updateMatrix();
        dashMats.push(tmpM.matrix.clone());
      }
    }
    for (const zx of [0, 41.5]) {
      for (let ox = -2.8; ox <= 2.8; ox += 0.9) {
        tmpM.position.set(zx + ox, -0.006, 38.5);
        tmpM.updateMatrix();
        stripeMats.push(tmpM.matrix.clone());
      }
    }
    if (dashMats.length) {
      const dm = new THREE.InstancedMesh(dashGeo, markingMat, dashMats.length);
      dashMats.forEach((m4, i) => dm.setMatrixAt(i, m4));
      dm.instanceMatrix.needsUpdate = true;
      ext.add(dm);
    }
    if (stripeMats.length) {
      const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.014, 13.0), markingMat, stripeMats.length);
      stripeMats.forEach((m4, i) => sm.setMatrixAt(i, m4));
      sm.instanceMatrix.needsUpdate = true;
      ext.add(sm);
    }

    const curbGeo = new THREE.BoxGeometry(0.98, 0.16, 0.35);
    const curbB = new THREE.MeshStandardMaterial({ ...this.pbr.concrete, color: '#24272b', roughness: 0.65 });
    const curbY = new THREE.MeshStandardMaterial({ ...this.pbr.concrete, color: '#d8a62a', roughness: 0.55 });
    const curbBM = new THREE.InstancedMesh(curbGeo, curbB, 24);
    const curbYM = new THREE.InstancedMesh(curbGeo, curbY, 24);
    for (let i = 0; i < 48; i++) {
      tmpM.position.set(-23.5 + i, 0.05, 31.2);
      tmpM.updateMatrix();
      if (i % 2 === 0) curbBM.setMatrixAt(i >> 1, tmpM.matrix);
      else curbYM.setMatrixAt(i >> 1, tmpM.matrix);
    }
    curbBM.instanceMatrix.needsUpdate = true;
    curbYM.instanceMatrix.needsUpdate = true;
    ext.add(curbBM, curbYM);

    // Illuminated Stainless Steel Forecourt Bollards (V4 Ref 1 & 3)
    for (const bx of [-10, -6.5, -3.2, 3.2, 6.5, 10]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.92, 16), bollardMat);
      post.position.set(bx, 0.46, 30.2);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 16), bollardGlow);
      ring.position.set(bx, 0.80, 30.2);
      ext.add(post, ring);
    }

    // Outdoor Trolley Collection Canopy at (-11.5, 23.2)
    const collRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 2.4), this.mats.glassMat);
    collRoof.position.set(-11.5, 2.35, 23.2);
    ext.add(collRoof);
    for (const sx of [-13.5, -9.5]) {
      for (const sz of [22.2, 24.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 10), this.mats.darkCladdingMat);
        p.position.set(sx, 1.175, sz);
        ext.add(p);
      }
    }
    this.addSignBoard(ext, { title: 'TROLLEY COLLECTION', bg: '#1a2028', accent: '#ffffff' }, [-11.5, 2.0, 24.3], 0, [2.6, 0.44]);

    // 3-Phase Indian Traffic Signals (x=42.5)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#272c36', metalness: 0.5, roughness: 0.4 });
    for (const sz of [30.6, 46.2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 10), poleMat);
      pole.position.set(42.5, 2.6, sz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.36), poleMat);
      box.position.set(42.5, 4.7, sz);
      const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
      const amb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#553a00' }));
      const grn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#004422' }));
      red.position.set(42.5, 5.02, sz + (sz < 38 ? 0.2 : -0.2));
      amb.position.set(42.5, 4.70, sz + (sz < 38 ? 0.2 : -0.2));
      grn.position.set(42.5, 4.38, sz + (sz < 38 ? 0.2 : -0.2));
      ext.add(pole, box, red, amb, grn);
      this.signalLights.push({ red, amb, grn });
    }

    // MTC Bus Stop, Auto Stand, Security Cabin & 24x7 ATM Kiosk
    const busRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: '#1b355c', roughness: 0.35 }));
    busRoof.position.set(-18, 2.75, 28.4);
    ext.add(busRoof);
    this.addSignBoard(ext, { title: 'MTC BUS STOP • பேருந்து நிறுத்தம்', subtitle: '18A • 29C • 47D', bg: '#0c2c52', accent: '#f7b731' }, [-18, 3.25, 28.8], 0, [4.6, 0.72]);
    this.addSignBoard(ext, { title: 'AUTO STAND • ஆட்டோ நிறுத்தம்', subtitle: 'PREPAID BOOTH', bg: '#2b2406', accent: '#f5b727' }, [18, 2.6, 28.8], 0, [3.6, 0.72]);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 2.2), new THREE.MeshStandardMaterial({ color: '#27384d', roughness: 0.45 }));
    cabin.position.set(-26, 1.35, 27.6);
    const atm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 2.6), new THREE.MeshStandardMaterial({ color: '#10345e', roughness: 0.35 }));
    atm.position.set(25.8, 1.45, 26.8);
    ext.add(cabin, atm);
    this.addSignBoard(ext, { title: 'SECURITY', bg: '#162436', accent: '#38bdf8' }, [-26, 2.95, 28.75], 0, [2.2, 0.5]);
    this.addSignBoard(ext, { title: '24x7 ATM • ஏடிஎம்', subtitle: 'INDIAN BANK • UPI', bg: '#0c366b', accent: '#60a5fa' }, [25.8, 2.95, 28.15], 0, [2.4, 0.6]);

    // Surrounding Lit Multi-Window City Skyline & Commercial Complexes (instanced windows for minimal draw calls!)
    const bldgMat = new THREE.MeshStandardMaterial({ ...this.pbr.concrete, color: '#2b323d', roughness: 0.80 });
    const winLit = new THREE.MeshStandardMaterial({ color: '#e6c588', emissive: '#e6b86a', emissiveIntensity: 0.48 });
    const winDark = new THREE.MeshStandardMaterial({ color: '#1b2b3d', roughness: 0.25, metalness: 0.4 });
    const winGeo = new THREE.PlaneGeometry(1.25, 1.05);
    const litMats = [], darkMats = [], tmpObj = new THREE.Object3D();
    const skylineSpecs = [
      { x: -34, z: 58, w: 18, h: 16, d: 14, title: 'LAKSHMI SILKS & JEWELLERY', bg: '#3b0e24', accent: '#f59e0b' },
      { x: -12, z: 58, w: 16, h: 14, d: 14, title: 'APOLLO PHARMACY & CLINIC', bg: '#0b3828', accent: '#4ade80' },
      { x: 12, z: 58, w: 18, h: 18, d: 14, title: 'CHENNAI TECH TOWER', bg: '#10223b', accent: '#38bdf8' },
      { x: 34, z: 58, w: 16, h: 15, d: 14, title: 'ROYAL MOBILES & CAFE', bg: '#192242', accent: '#a78bfa' },
    ];
    for (const s of skylineSpecs) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), bldgMat);
      b.position.set(s.x, s.h / 2, s.z);
      ext.add(b);
      for (let wy = 2.4; wy < s.h - 1.4; wy += 2.2) {
        for (let wx = -s.w / 2 + 2.2; wx <= s.w / 2 - 2.2; wx += 2.4) {
          tmpObj.position.set(s.x + wx, wy, s.z - s.d / 2 - 0.05);
          tmpObj.rotation.set(0, Math.PI, 0);
          tmpObj.updateMatrix();
          if (((Math.abs(s.x) + wy * 3 + wx * 5) % 3) !== 0) litMats.push(tmpObj.matrix.clone());
          else darkMats.push(tmpObj.matrix.clone());
        }
      }
      this.addSignBoard(ext, { title: s.title, bg: s.bg, accent: s.accent }, [s.x, 2.2, s.z - s.d / 2 - 0.08], Math.PI, [Math.min(11, s.w * 0.65), 1.45]);
    }
    for (const [mats, mat] of [[litMats, winLit], [darkMats, winDark]]) {
      if (!mats.length) continue;
      const im = new THREE.InstancedMesh(winGeo, mat, mats.length);
      mats.forEach((m4, i) => im.setMatrixAt(i, m4));
      im.instanceMatrix.needsUpdate = true;
      ext.add(im);
    }
  }

  /**
   * Places V4 hero store GLB props + safely grounded vegetation (zero root/leaf floor clipping).
   */
  placeGroundedPropsAndPlants() {
    const f1 = this.floorGroups.get(1);
    const f2 = this.floorGroups.get(2);
    const f3 = this.floorGroups.get(3);
    const ext = this.exteriorGroup;

    // Separate ultra-high-poly secondary decorative GLBs into heavyDecorGroup (culled smoothly on Eco preset)
    this.heavyDecorF1 = new THREE.Group();
    this.heavyDecorF1.name = 'HeavyDecorF1';
    this.heavyDecorExt = new THREE.Group();
    this.heavyDecorExt.name = 'HeavyDecorExt';
    f1.add(this.heavyDecorF1);
    ext.add(this.heavyDecorExt);

    const addClone = (proto, parent, x, y, z, ry = 0, scale = 1.0, ground = false) => {
      if (!proto) return;
      const obj = proto.clone();
      obj.scale.setScalar(scale);
      obj.position.set(x, y, z);
      obj.rotation.y = ry;
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
      if (ground) this.groundToY(obj, y);
      parent.add(obj);
    };

    // High-poly Streetlamps & Drain Covers inside HeavyDecorExt; lightweight poles always present on Eco
    for (const sx of [-28, -14, 14, 28]) addClone(this.props.streetLamp, this.heavyDecorExt, sx, 0, 31.2, Math.PI, 1.45, true);
    for (const mx of [-14, 14]) addClone(this.props.manhole, this.heavyDecorExt, mx, -0.01, 35.1, 0, 1.0);

    // Lightweight Trolleys + Floor-1 essential Wet Sign + Chalkboard
    addClone(this.props.wetSign, f1, 3.4, 0, 19.4, -0.3, 1.1, true);
    addClone(this.props.chalkboard, this.heavyDecorExt, -4.8, 0, 23.2, 0.25, 1.15, true);
    addClone(this.props.trashCan, this.heavyDecorExt, 15.5, 0, 22.8, 0, 1.1, true);
    for (const [tx, tz, ry] of [[-10.2, 23.2, Math.PI / 2], [-5.7, 18.4, 0], [-6.6, 18.4, 0]]) {
      addClone(this.props.trolley, tx > -9 ? f1 : ext, tx, 0, tz, ry, 1.0, true);
    }

    // Secondary Interior High-Poly Safety, CCTV & Fridge Units inside HeavyDecorF1 (culled cleanly in Eco mode)
    for (const [rx, rz, ry] of [[-17.0, -4.0, Math.PI / 2], [-17.0, -1.8, Math.PI / 2], [17.0, 4.0, -Math.PI / 2], [17.0, 6.2, -Math.PI / 2]]) {
      addClone(this.props.fridge, this.heavyDecorF1, rx, 0, rz, ry, 1.08, true);
    }
    for (const [cx, cz, ry] of [[-14, 4.9, 0.4], [14, 4.9, -0.4], [-14, -14, 2.5], [14, -14, -2.5]]) {
      addClone(this.props.cctv, this.heavyDecorF1, cx, 4.8, cz, ry, 1.5);
    }
    addClone(this.props.extinguisher, this.heavyDecorF1, -17.3, 0.9, -7, Math.PI / 2, 1.25);
    addClone(this.props.extinguisher, this.heavyDecorF1, 17.3, 0.9, 7, -Math.PI / 2, 1.25);
    addClone(this.props.fireAlarm, this.heavyDecorF1, -17.5, 1.75, -7, Math.PI / 2, 1.4);

    // Grounded Stone Planters & Raised Ceramic Pots for all indoor vegetation (zero floating leaves)
    const stone = new THREE.MeshStandardMaterial({ color: '#8e8a80', roughness: 0.72 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#2b1d12', roughness: 0.94 });
    const plantModels = [this.props.anthurium, this.props.calathea, this.props.fern].filter(Boolean);

    const placePotPlant = (parent, x, baseY, z, idx) => {
      if (this.props.pot) {
        addClone(this.props.pot, parent, x, baseY, z, 0, 1.0, true);
      } else {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.46, 16), stone);
        b.position.set(x, baseY + 0.23, z);
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16), soilMat);
        s.position.set(x, baseY + 0.45, z);
        parent.add(b, s);
      }
      const pm = plantModels[idx % plantModels.length];
      if (pm) {
        const pl = pm.clone();
        pl.scale.setScalar(0.66);
        pl.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(pl);
        const ctr = box.getCenter(new THREE.Vector3());
        pl.position.set(x - ctr.x, baseY + 0.42 - box.min.y, z - ctr.z);
        parent.add(pl);
      }
    };

    [[-4.2, 0, 22.4, ext], [4.2, 0, 22.4, ext], [-4.2, 0, 19.6, f1], [-12.6, 0, -15.2, f1], [12.6, 0, -15.2, f1]].forEach(([x, y, z, grp], i) => {
      placePotPlant(grp, x, y, z, i);
    });
    for (const [f, grp] of [[2, f2], [3, f3]]) {
      const fy = floorY(f);
      [[-9.5, -13.5], [9.5, -13.5], [-9.5, 10.5], [9.5, 10.5]].forEach(([x, z], i) => placePotPlant(grp, x, fy, z, i + f));
    }

    // Raised Granite Roadside Tree Pits for Palms & Island Trees
    for (const [idx, px] of [-24, -14.5, 14.5, 24].entries()) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.36, 16), stone);
      rim.position.set(px, 0.18, 25.0);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.80, 0.38, 16), soilMat);
      soil.position.set(px, 0.20, 25.0);
      ext.add(rim, soil);
      const isIsland = idx % 2 !== 0 && this.props.islandTree;
      addClone(isIsland ? this.props.islandTree : this.props.palm, isIsland ? this.heavyDecorExt : ext, px, 0.34, 25.0, idx * 1.1, 1.0, true);
    }
  }

  setActiveFloor(floor, force = false) {
    const f = Math.max(1, Math.min(3, floor || 1));
    if (!force && this.activeFloor === f) return;
    this.activeFloor = f;
    if (this.envLights.floorFill) this.envLights.floorFill.position.y = floorY(f) + 4.8;
    const d = this.settings?.detail ?? 2;
    const aggressive = d <= 2;
    for (const [fl, grp] of this.floorGroups.entries()) {
      grp.visible = aggressive ? fl === f : true;
    }
    this.exteriorGroup.visible = aggressive ? f === 1 : true;
    if (this.heavyDecorF1) this.heavyDecorF1.visible = d >= 2;
    if (this.heavyDecorExt) this.heavyDecorExt.visible = d >= 2;
  }

  update(dt, elapsed, playerPos, liftsMap, trafficSignalPhase = 'NS_GREEN', billing = null) {
    // 1. V4 Smooth automatic sliding glass doors (at z = 21)
    const dist = playerPos && playerPos.floor === 1 ? Math.hypot(playerPos.x, playerPos.z - 21) : 99;
    const open = Math.max(0, Math.min(1, 1 - (dist - 1.2) / 3.4));
    for (const d of this.entranceDoors) {
      const targetX = d.side * (1.38 + open * 2.15);
      d.grp.position.x += (targetX - d.grp.position.x) * Math.min(1, dt * 8);
    }

    // 2. Passenger Glass Lifts
    if (liftsMap) {
      for (const [id, lift] of liftsMap.entries()) {
        const vis = this.liftVisuals.get(id);
        if (!vis) continue;
        vis.car.position.y = lift.carY;
        const panel = this.interactives.find((i) => i.type === 'lift-panel' && i.liftId === id);
        if (panel) panel.pos.y = lift.carY;
        for (const ld of vis.landingDoors) {
          const openAmt = lift.carFloor === ld.floor ? lift.doorOpen : 0;
          const slide = openAmt * (ld.halfW - 0.14);
          ld.doorL.position.x = ld.baseX - ld.halfW * 0.5 - slide;
          ld.doorR.position.x = ld.baseX + ld.halfW * 0.5 + slide;
        }
      }
    }

    // 3. Moving Escalators
    const m4 = new THREE.Matrix4();
    for (const item of this.escalatorSteps) {
      const { esc, im, count, y0, y1 } = item;
      const offset = ((elapsed * 0.16) % 1 + 1) % 1;
      for (let i = 0; i < count; i++) {
        const t = (i / count + offset) % 1;
        m4.makeTranslation(esc.x, y0 + (y1 - y0) * t + 0.04, esc.zStart + (esc.zEnd - esc.zStart) * t);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // 4. Traffic Signal Poles
    const redOn = trafficSignalPhase === 'EW_GREEN' || trafficSignalPhase === 'EW_YELLOW';
    const ambOn = trafficSignalPhase === 'NS_YELLOW';
    const grnOn = trafficSignalPhase === 'NS_GREEN';
    for (const s of this.signalLights) {
      s.red.material.color.setHex(redOn ? 0xff3b30 : 0x3b0d0a);
      s.amb.material.color.setHex(ambOn ? 0xffb703 : 0x3b2a00);
      s.grn.material.color.setHex(grnOn ? 0x22c55e : 0x093018);
    }

    // 5. Live Checkout POS Display Monitor
    if (this.posDisplay && billing) {
      this.posDisplay.draw(billing.lines, billing.total, billing.count);
    }
  }
}
