import * as THREE from 'three';

function makePuddleMaskTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  // Base damp asphalt roughness (~0.48)
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, size, size);
  let seed = 109;
  const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  // Smooth organic wet puddles (dark = near-zero roughness = mirror-like reflection)
  for (let i = 0; i < 38; i++) {
    const x = r() * size;
    const y = r() * size;
    const rx = 25 + r() * 75;
    const ry = 18 + r() * 55;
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

  // Subtle radial glow
  const rg = ctx.createRadialGradient(256, 460, 20, 256, 460, 260);
  rg.addColorStop(0, 'rgba(255,255,255,0.22)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 512, 640);

  // HyperMart top badge
  ctx.fillStyle = '#e2262f';
  ctx.beginPath();
  ctx.roundRect(38, 34, 48, 42, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(49, 47);
  ctx.lineTo(54, 47);
  ctx.lineTo(58, 63);
  ctx.lineTo(76, 63);
  ctx.lineTo(79, 51);
  ctx.lineTo(55, 51);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('HyperMart', 98, 65);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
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

  // Stylized produce / grocery illustration cluster at bottom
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

  // Red rounded-square shopping cart icon (matching Ref 1)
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
  ctx.moveTo(100, 74);
  ctx.lineTo(118, 74);
  ctx.lineTo(132, 126);
  ctx.lineTo(182, 126);
  ctx.lineTo(192, 86);
  ctx.lineTo(123, 86);
  ctx.stroke();
  for (const wx of [138, 174]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(wx, 144, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = '900 116px system-ui, sans-serif';
  ctx.fillStyle = '#f23038';
  ctx.fillText('Hyper', 242, 142);
  const w = ctx.measureText('Hyper').width;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Mart', 242 + w, 142);

  // Horizontal accent bars + SUPERMARKET
  ctx.fillStyle = '#f23038';
  ctx.fillRect(295, 186, 68, 6);
  ctx.fillRect(660, 186, 68, 6);
  ctx.fillStyle = '#e7edf2';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S  U  P  E  R  M  A  R  K  E  T', 512, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAisleSignTexture(s) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#152d24';
  ctx.fillRect(0, 0, 512, 192);
  ctx.fillStyle = s.color;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillStyle = '#d4f18e';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(s.aisle).padStart(2, '0'), 28, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(s.name.toUpperCase(), 130, 110, 355);
  ctx.fillStyle = '#a4c0b0';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('HYPERMART AISLE DIRECTORY', 130, 146);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDirectoryPillarTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 896;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141921';
  ctx.fillRect(0, 0, 512, 896);
  ctx.fillStyle = '#f5a623';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('HyperMart', 48, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('OPEN DAILY', 48, 166);
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillStyle = '#d3dce4';
  ctx.fillText('8:00 AM – 11:00 PM', 48, 212);
  ctx.fillStyle = '#2c3644';
  ctx.fillRect(48, 248, 416, 3);
  const depts = ['Groceries', 'Fresh Produce', 'Bakery', 'Dairy & Frozen', 'Household', 'Personal Care'];
  ctx.fillStyle = '#f4f7f9';
  ctx.font = '600 32px system-ui, sans-serif';
  depts.forEach((d, i) => ctx.fillText(`•  ${d}`, 54, 320 + i * 74));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeOverheadNavSignTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#174834';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 368, 22);
  ctx.fill();
  ctx.strokeStyle = '#a4db8c';
  ctx.lineWidth = 4;
  ctx.stroke();
  const rows = ['↑  Checkout', '↑  Fresh Produce', '↑  Frozen Foods', '↑  Beverages'];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  rows.forEach((r, i) => ctx.fillText(r, 42, 86 + i * 78));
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

    ctx.fillStyle = '#dbe4ef';
    ctx.font = '18px monospace';
    const shown = lines.slice(-6);
    if (!shown.length) {
      ctx.fillStyle = '#7f93a8';
      ctx.fillText('Ready to scan trolley items...', 22, 110);
    } else {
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
  constructor(scene, assetLoader, productPipeline) {
    this.scene = scene;
    this.loader = assetLoader;
    this.productsPipe = productPipeline;
    this.root = new THREE.Group();
    this.root.name = 'HyperMartEnvironment';
    this.scene.add(this.root);

    this.slidingDoors = [];
    this.targets = [];
    this.posDisplay = null;
    this.scanLaser = null;
    this.conveyorMat = null;
    this.interiorLights = [];
    this.exteriorLights = [];
    this.envNight = null;
    this.envIndoor = null;
  }

  async build(products, sections, obstacles) {
    // 1. Load HDRI environments for IBL (Night Plaza + Interior)
    try {
      const [nightH, indoorH] = await Promise.all([
        this.loader.loadHDR('/assets/hdri/hansaplatz_1k.hdr'),
        this.loader.loadHDR('/assets/hdri/dresden_station_night_1k.hdr'),
      ]);
      this.envNight = nightH.envMap;
      this.envIndoor = indoorH.envMap;
      this.scene.environment = this.envNight;
      this.scene.environmentIntensity = 0.68;
      this.scene.background = new THREE.Color('#060b16');
      // Linear distant fog starting past 38m so interior & entrance stay 100% haze-free
      this.scene.fog = new THREE.Fog('#060b16', 38, 108);
    } catch (e) {
      console.warn('HDRI load fallback:', e);
      this.scene.background = new THREE.Color('#060b16');
    }

    // 2. Calibrated PBR Lighting Rig (rich night contrast + warm interior illumination)
    const hemi = new THREE.HemisphereLight('#7a9ad0', '#332b22', 0.45);
    this.root.add(hemi);

    const moonDir = new THREE.DirectionalLight('#a9c2ff', 0.62);
    moonDir.position.set(16, 28, 34);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 85;
    moonDir.shadow.camera.left = -26;
    moonDir.shadow.camera.right = 26;
    moonDir.shadow.camera.top = 26;
    moonDir.shadow.camera.bottom = -26;
    moonDir.shadow.bias = -0.0006;
    this.root.add(moonDir);

    // 3. PBR Textures (Poly Haven CC0)
    const asphaltPBR = this.loader.loadPBRSet('/assets/textures/asphalt_02', [14, 4]);
    const puddleMask = makePuddleMaskTexture(512);
    const tilePBR = this.loader.loadPBRSet('/assets/textures/floor_tiles_04', [14, 14]);
    const paversPBR = this.loader.loadPBRSet('/assets/textures/concrete_pavers_02', [14, 6]);
    const concretePBR = this.loader.loadPBRSet('/assets/textures/brushed_concrete', [6, 2]);
    const metalPBR = this.loader.loadPBRSet('/assets/textures/blue_metal_plate', [6, 2]);
    const woodPBR = this.loader.loadPBRSet('/assets/textures/american_walnut_veneer', [3, 2]);
    const stonePBR = this.loader.loadPBRSet('/assets/textures/grey_cartago_01', [4, 2]);

    // 4. Exterior Wet Rainy Road & Plaza (Ref 1, 3, 6)
    const roadMat = new THREE.MeshStandardMaterial({
      ...asphaltPBR,
      color: '#525963',
      roughnessMap: puddleMask,
      roughness: 0.88,
      metalness: 0.14,
      envMapIntensity: 2.1,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 14), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.0, 44.5);
    road.receiveShadow = true;
    this.root.add(road);

    // Road lane dashes + zebra pedestrian crossing
    const markingMat = new THREE.MeshStandardMaterial({ color: '#e9e6d8', roughness: 0.45, metalness: 0.02 });
    for (let x = -34; x <= 34; x += 4.5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.012, 0.14), markingMat);
      dash.position.set(x, 0.008, 43.4);
      this.root.add(dash);
    }
    for (let z = 39.3; z <= 48.2; z += 0.85) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.014, 0.42), markingMat);
      stripe.position.set(0, 0.01, z);
      this.root.add(stripe);
    }

    // Wet Granite / Paver Sidewalk & Parking Plaza (z = 21 .. 38)
    const plazaMat = new THREE.MeshStandardMaterial({
      ...paversPBR,
      color: '#9aa0a4',
      roughness: 0.38,
      metalness: 0.08,
      envMapIntensity: 1.35,
    });
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, 0.14, 17.5), plazaMat);
    plaza.position.set(0, -0.05, 29.75);
    plaza.receiveShadow = true;
    this.root.add(plaza);

    // Parking Bay lines
    for (const x of [-15, -11, -7, 7, 11, 15]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.015, 5.4), markingMat);
      line.position.set(x - 1.7, 0.025, 31.6);
      this.root.add(line);
      const stop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.015, 0.10), markingMat);
      stop.position.set(x, 0.025, 34.3);
      this.root.add(stop);
    }

    // Black & Yellow Concrete Curb + Tactile Yellow Crossing Strip (Ref 1 & 3)
    const curbMatB = new THREE.MeshStandardMaterial({ ...concretePBR, color: '#24272b', roughness: 0.65 });
    const curbMatY = new THREE.MeshStandardMaterial({ ...concretePBR, color: '#d8a62a', roughness: 0.55 });
    for (let i = 0; i < 48; i++) {
      const cx = -23.5 + i * 1.0;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.35), i % 2 === 0 ? curbMatB : curbMatY);
      curb.position.set(cx, 0.05, 38.3);
      curb.receiveShadow = true;
      this.root.add(curb);
    }
    const tactile = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.65), new THREE.MeshStandardMaterial({ color: '#d9b232', roughness: 0.52 }));
    tactile.position.set(0, 0.025, 37.5);
    this.root.add(tactile);

    // Stainless Steel Bollards along entrance plaza (Ref 1, 3, 6)
    const bollardMat = new THREE.MeshStandardMaterial({ color: '#c8d0d6', metalness: 0.92, roughness: 0.16 });
    const bollardGlow = new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffcf70', emissiveIntensity: 2.0 });
    for (const bx of [-10, -6.5, -3.2, 3.2, 6.5, 10]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.92, 16), bollardMat);
      post.position.set(bx, 0.46, 36.8);
      post.castShadow = true;
      this.root.add(post);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 16), bollardGlow);
      ring.position.set(bx, 0.80, 36.8);
      this.root.add(ring);
    }

    // 5. Supermarket Interior Floor & Walls & Industrial Open Ceiling (Ref 2, 4, 5, 6)
    const floorMat = new THREE.MeshStandardMaterial({
      ...tilePBR,
      color: '#e8e5de',
      roughness: 0.18,
      metalness: 0.08,
      envMapIntensity: 1.5,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.16, 39.2), floorMat);
    floor.position.set(0, -0.08, 1.4);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Perimeter interior walls + warm wood accent wall at exit (Ref 6)
    const wallMat = new THREE.MeshStandardMaterial({ ...stonePBR, color: '#cfd4ce', roughness: 0.72 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(36.4, 6.0, 0.35), wallMat);
    backWall.position.set(0, 3.0, -17.8);
    backWall.receiveShadow = true;
    this.root.add(backWall);
    for (const sx of [-17.8, 17.8]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.0, 39.2), wallMat);
      sideW.position.set(sx, 3.0, 1.4);
      sideW.receiveShadow = true;
      this.root.add(sideW);
    }

    // Warm Vertical Wood-Slat Feature Wall beside Trolley Return (Ref 6)
    const woodMat = new THREE.MeshStandardMaterial({ ...woodPBR, color: '#9c7148', roughness: 0.52 });
    const slatWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.6, 0.14), woodMat);
    slatWall.position.set(-10.5, 2.3, 19.8);
    this.root.add(slatWall);
    const wallSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.85),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('HyperMart', '#6e4e32', '#ffffff', 'Your Everyday Supermarket'),
        emissive: '#ffffff',
        emissiveMap: makeSimpleSignTexture('HyperMart', '#000000', '#ffe4b5', 'Your Everyday Supermarket'),
        emissiveIntensity: 1.1,
      })
    );
    wallSign.position.set(-10.5, 2.8, 19.7);
    wallSign.rotation.y = Math.PI;
    this.root.add(wallSign);

    // Open Dark Industrial Ceiling + Structural Steel Trusses + Linear LED Luminaires (Ref 2)
    const ceilMat = new THREE.MeshStandardMaterial({ color: '#1b1f25', roughness: 0.85, metalness: 0.35 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(36.8, 0.25, 39.6), ceilMat);
    roof.position.set(0, 5.95, 1.4);
    this.root.add(roof);

    const trussMat = new THREE.MeshStandardMaterial({ color: '#2b313a', metalness: 0.72, roughness: 0.42 });
    const ledMat = new THREE.MeshStandardMaterial({ color: '#fff8ea', emissive: '#ffefd0', emissiveIntensity: 1.45 });
    for (let x = -14; x <= 14; x += 7) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 38.5), trussMat);
      beam.position.set(x, 5.58, 1.4);
      this.root.add(beam);
      // Continuous suspended linear LED bars
      const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 34), trussMat);
      ledHousing.position.set(x, 5.38, 1.0);
      this.root.add(ledHousing);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 33.8), ledMat);
      ledStrip.position.set(x, 5.32, 1.0);
      this.root.add(ledStrip);
    }
    // HVAC galvanized ducts
    const ductMat = new THREE.MeshStandardMaterial({ color: '#7a828a', metalness: 0.78, roughness: 0.35 });
    for (const z of [-10, 0, 10]) {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(34, 0.38, 0.55), ductMat);
      duct.position.set(0, 5.55, z);
      this.root.add(duct);
    }

    // Interior Warm-White Lighting (2 broad ceiling lights + HDRI IBL for 60 FPS PBR)
    for (const lz of [-4, 12]) {
      const pt = new THREE.PointLight('#fff4e2', 20, 34, 1.4);
      pt.position.set(0, 5.1, lz);
      this.root.add(pt);
      this.interiorLights.push(pt);
    }

    // 6. HyperMart Architectural Facade, Canopy, Branding, Digital Ads & Glass Curtain Wall (Ref 1, 3, 6)
    const darkCladdingMat = new THREE.MeshStandardMaterial({ ...metalPBR, color: '#1b2028', metalness: 0.72, roughness: 0.34 });
    const stoneFacadeMat = new THREE.MeshStandardMaterial({ ...stonePBR, color: '#6b675f', roughness: 0.65 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#1b2c38',
      roughness: 0.06,
      metalness: 0.18,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
      depthWrite: false,
    });

    // Upper parapet & dark metal fascia
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(37.0, 2.2, 0.9), darkCladdingMat);
    parapet.position.set(0, 5.8, 21.0);
    parapet.castShadow = true;
    this.root.add(parapet);

    // Warm LED cove trim under parapet
    const coveLed = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.08, 0.14), new THREE.MeshStandardMaterial({ color: '#ffe5b4', emissive: '#ffd285', emissiveIntensity: 2.5 }));
    coveLed.position.set(0, 6.75, 21.48);
    this.root.add(coveLed);

    // Hero Illuminated HyperMart Supermarket Signboard (Ref 1 & 3)
    const heroTex = makeHyperMartHeroSignTexture();
    const heroSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.3),
      new THREE.MeshStandardMaterial({ map: heroTex, emissive: '#ffffff', emissiveMap: heroTex, emissiveIntensity: 1.35, roughness: 0.25 })
    );
    heroSign.position.set(0, 5.75, 21.48);
    this.root.add(heroSign);

    // Entrance Cantilevered Canopy with warm wood-slat soffit & recessed LEDs (Ref 1 & 3)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.32, 3.4), darkCladdingMat);
    canopy.position.set(0, 4.15, 22.3);
    canopy.castShadow = true;
    this.root.add(canopy);
    const canopySoffit = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.05, 3.1), woodMat);
    canopySoffit.position.set(0, 3.98, 22.25);
    this.root.add(canopySoffit);
    for (let cx = -4; cx <= 4; cx += 2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 2.8), ledMat);
      strip.position.set(cx, 3.95, 22.25);
      this.root.add(strip);
    }
    const canopyLight = new THREE.PointLight('#ffe0a8', 9, 16, 1.8);
    canopyLight.position.set(0, 3.7, 22.8);
    this.root.add(canopyLight);
    this.exteriorLights.push(canopyLight);

    // Flanking Stone Piers + Backlit Digital Ad Lightboxes (Ref 1 & 3)
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.8, 0.85), stoneFacadeMat);
      pier.position.set(side * 16.4, 3.4, 21.0);
      this.root.add(pier);

      const adTex = side < 0
        ? makePromoSignTexture({
            title: 'Fresh\nGroceries\nEveryday',
            highlight: '',
            subtitle: 'Farm to Shelf Produce',
            bg1: '#184b2c',
            bg2: '#0b2414',
            accent: '#b7e65e',
            items: ['#d63a2f', '#f1b62e', '#6cb342', '#e86f2c', '#82468c', '#e8c438', '#429b5b', '#d9483b'],
          })
        : makePromoSignTexture({
            title: 'Big\nSavings\nEveryday',
            highlight: '50% OFF',
            subtitle: 'Selected Grocery Lines',
            bg1: '#d91f2a',
            bg2: '#7a0d14',
            accent: '#ffd85e',
            items: ['#f2c146', '#71a25e', '#f8e9ce', '#dc7d37'],
          });
      const adBox = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 4.1, 0.16),
        new THREE.MeshStandardMaterial({ map: adTex, emissive: '#ffffff', emissiveMap: adTex, emissiveIntensity: 1.05, roughness: 0.2 })
      );
      adBox.position.set(side * 16.4, 3.8, 21.48);
      this.root.add(adBox);
    }

    // Illuminated Store Directory Pillar at right of entrance (Ref 3)
    const dirTex = makeDirectoryPillarTexture();
    const dirPillar = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 3.4, 0.22),
      new THREE.MeshStandardMaterial({ map: dirTex, emissive: '#ffffff', emissiveMap: dirTex, emissiveIntensity: 0.9, roughness: 0.25 })
    );
    dirPillar.position.set(7.6, 1.7, 21.55);
    this.root.add(dirPillar);

    // Full-Height Glass Curtain Wall + Mullions (leaving central x = -2.75..2.75 open for sliding doors)
    for (const side of [-1, 1]) {
      for (let x = 4.1; x <= 13.5; x += 2.35) {
        const wx = side * x;
        const pane = new THREE.Mesh(new THREE.BoxGeometry(2.26, 4.6, 0.06), glassMat);
        pane.position.set(wx, 2.35, 21.0);
        this.root.add(pane);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.7, 0.14), darkCladdingMat);
        mullion.position.set(wx - side * 1.15, 2.35, 21.0);
        this.root.add(mullion);
      }
      // Solid collision blocks behind flanking curtain walls (matching world.blocked at z=21, |x|>2.75)
      obstacles.push({ x: side * 10.2, z: 21.0, w: 14.8, d: 0.6 });
    }

    // Automatic Sliding Glass Doors at x = -2.75 .. 2.75, z = 21 (Ref 6)
    const doorDecalTex = makeSimpleSignTexture('<<<  Automatic Door  >>>', '#eec12c', '#181818');
    for (const side of [-1, 1]) {
      const doorGrp = new THREE.Group();
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.55, 0.06), glassMat);
      glassPane.position.y = 1.8;
      doorGrp.add(glassPane);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.10, 0.10), darkCladdingMat);
      frame.position.y = 3.6;
      doorGrp.add(frame);
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.36),
        new THREE.MeshBasicMaterial({ map: doorDecalTex })
      );
      decal.position.set(0, 1.15, 0.036);
      doorGrp.add(decal);
      const decalBack = decal.clone();
      decalBack.position.z = -0.036;
      decalBack.rotation.y = Math.PI;
      doorGrp.add(decalBack);
      doorGrp.position.set(side * 1.38, 0, 21.0);
      this.root.add(doorGrp);
      this.slidingDoors.push({ grp: doorGrp, side });
    }

    // Interior Exit Transom & Glowing Green Exit Sign (Ref 6)
    const exitHeader = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.62, 0.14),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('Thank You for Shopping at HyperMart', '#1d2734', '#ffffff', 'Fresh  •  Value  •  Everyday'),
        emissive: '#ffffff',
        emissiveMap: makeSimpleSignTexture('Thank You for Shopping at HyperMart', '#1d2734', '#ffffff', 'Fresh  •  Value  •  Everyday'),
        emissiveIntensity: 0.9,
      })
    );
    exitHeader.position.set(0, 4.15, 20.85);
    this.root.add(exitHeader);

    const exitGreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.42, 0.08),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('EXIT  ↑', '#137a3f', '#ffffff'),
        emissive: '#34d06d',
        emissiveIntensity: 1.5,
      })
    );
    exitGreen.position.set(3.6, 4.2, 20.75);
    this.root.add(exitGreen);

    // 7. Outdoor Trolley Collection Shelter (x=-11.5, z=23.2, Ref 1) + Indoor Trolley Return Station (x=-5.7, z=18.2, Ref 6)
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 2.4), glassMat);
    shelterRoof.position.set(-11.5, 2.35, 23.2);
    this.root.add(shelterRoof);
    for (const sx of [-13.5, -9.5]) {
      for (const sz of [22.2, 24.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 10), darkCladdingMat);
        post.position.set(sx, 1.175, sz);
        this.root.add(post);
      }
    }
    const collSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.44, 0.08),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('Trolley Collection', '#1a2028', '#ffffff'),
        emissive: '#ffffff',
        emissiveMap: makeSimpleSignTexture('Trolley Collection', '#1a2028', '#ffffff'),
        emissiveIntensity: 0.85,
      })
    );
    collSign.position.set(-11.5, 2.0, 24.3);
    this.root.add(collSign);
    obstacles.push({ x: -11.5, z: 23.2, w: 4.2, d: 2.2 });

    // Indoor Trolley Return Bay Rails & Sign (Ref 6)
    const railMat = bollardMat;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.06), railMat);
    rail.position.set(-6.0, 0.92, 17.7);
    this.root.add(rail);
    const retBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.62, 0.08),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('Trolley Return  →', '#1d3247', '#ffffff', 'Please return your trolley here'),
        emissive: '#ffffff',
        emissiveMap: makeSimpleSignTexture('Trolley Return  →', '#1d3247', '#ffffff', 'Please return your trolley here'),
        emissiveIntensity: 0.8,
      })
    );
    retBoard.position.set(-6.0, 0.55, 17.7);
    this.root.add(retBoard);

    // 8. Surrounding Commercial Skyline (City Plaza + Lit Storefronts)
    const bldgMat = new THREE.MeshStandardMaterial({ ...concretePBR, color: '#2b323d', roughness: 0.82 });
    const winLit = new THREE.MeshStandardMaterial({ color: '#e6c588', emissive: '#e6b86a', emissiveIntensity: 0.42 });
    const winDark = new THREE.MeshStandardMaterial({ color: '#1b2b3d', roughness: 0.25, metalness: 0.4 });
    for (let x = -30; x <= 30; x += 10) {
      const h = 9 + ((Math.abs(x * 7) % 5) * 2.5);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(8.5, h, 7), bldgMat);
      bldg.position.set(x, h / 2, 56.5);
      this.root.add(bldg);
      for (let wy = 2.0; wy < h - 1.2; wy += 1.9) {
        for (let wx = -2.8; wx <= 2.8; wx += 1.8) {
          const lit = ((Math.abs(x) + wy * 3 + wx * 5) % 3) !== 0;
          const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), lit ? winLit : winDark);
          win.position.set(x + wx, wy, 52.96);
          win.rotation.y = Math.PI;
          this.root.add(win);
        }
      }
    }
    const cityPlazaSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.9),
      new THREE.MeshStandardMaterial({
        map: makeSimpleSignTexture('City Plaza', '#0e1b2e', '#65b7ff'),
        emissive: '#50a6ff',
        emissiveIntensity: 1.6,
      })
    );
    cityPlazaSign.position.set(-20, 15.6, 52.9);
    cityPlazaSign.rotation.y = Math.PI;
    this.root.add(cityPlazaSign);

    // 9. Supermarket Aisles (Produce Island, Refrigerators, Gondola Shelves) + 64 Product Instances
    await this.buildAisles(products, sections, obstacles, woodMat, darkCladdingMat);

    // 10. Checkout Counters (Counter 01 Hero + Lanes 02-03, Ref 5)
    await this.buildCheckouts(obstacles, woodMat, darkCladdingMat, bollardMat);
  }

  async streamProps(obstacles) {
    // 11. Stream in Downloaded CC0/CC-BY GLB Props (Streetlamps, Trees, Plants, CCTV, Fire Safety, Refrigerators, Nested Trolleys)
    await this.placeHeroGLBProps(obstacles);
  }

  async buildAisles(products, sections, obstacles, woodMat, darkCladdingMat) {
    this.targets = [];
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.45, metalness: 0.65 });
    const shelfLipMat = new THREE.MeshStandardMaterial({ color: '#e5e2d7', roughness: 0.4 });
    const coldMat = new THREE.MeshStandardMaterial({ color: '#d0dde3', roughness: 0.25, metalness: 0.55 });
    const coldGlow = new THREE.MeshStandardMaterial({ color: '#e6f7ff', emissive: '#cceeff', emissiveIntensity: 1.6 });

    for (const s of sections) {
      const { x, z } = s;
      const ps = products.filter((p) => p.section === s.id);
      const isProduce = s.aisle === 1;
      const isCold = [2, 12].includes(s.aisle);
      obstacles.push({ x, z, w: 5.8, d: 1.9 });

      const aisleGrp = new THREE.Group();
      aisleGrp.position.set(x, 0, z);

      if (isProduce) {
        // Wooden Produce Island Stand (Ref 2 & 4 right)
        const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.92, 1.75), woodMat);
        base.position.y = 0.46;
        base.castShadow = true;
        base.receiveShadow = true;
        aisleGrp.add(base);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.9), woodMat);
        rim.position.y = 1.0;
        aisleGrp.add(rim);
        // Overhead wooden pergola canopy with hanging LED strip (Ref 2 right)
        const pergola = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 1.8), woodMat);
        pergola.position.y = 3.05;
        aisleGrp.add(pergola);
        const pLed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 0.18), new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffdf9e', emissiveIntensity: 2.0 }));
        pLed.position.y = 2.96;
        aisleGrp.add(pLed);
        // Produce price board ("FRESH PRODUCE • ₹/kg")
        const pSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.42, 0.05),
          new THREE.MeshStandardMaterial({ map: makeSimpleSignTexture('FRESH PRODUCE', '#1a2d1d', '#b8eb74', 'Farm to Shelf') })
        );
        pSign.position.set(0, 1.55, 0.92);
        aisleGrp.add(pSign);
      } else {
        // Modern HyperMart Gondola Shelf / Glass Chiller
        const back = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.25, 0.12), isCold ? coldMat : shelfMat);
        back.position.y = 1.18;
        aisleGrp.add(back);
        for (const ex of [-2.78, 2.78]) {
          const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 1.85), darkCladdingMat);
          endCap.position.set(ex, 1.22, 0);
          endCap.castShadow = true;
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

      // Hanging Aisle Directory Signboard above section
      const signTex = makeAisleSignTexture(s);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.85, 0.10),
        new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.45, roughness: 0.35 })
      );
      sign.position.y = 3.15;
      aisleGrp.add(sign);

      this.root.add(aisleGrp);

      // Populate products using GPU-instanced GLB packaging templates & real food GLBs
      const levels = isProduce ? [1.14] : [0.46, 1.10, 1.74];
      for (const [j, p] of ps.entries()) {
        if (p.stock <= 0) continue;
        const px = x - 2.02 + j * 1.35;
        const placements = [];
        for (const side of [-1, 1]) {
          for (const ly of levels) {
            for (const k of [-0.35, 0, 0.35]) {
              const pz = z + side * 0.60;
              this.targets.push({ id: p.id, x: px + k, y: ly, z: pz, w: 0.32, h: 0.44, d: 0.36 });
              placements.push({ x: px + k, y: ly, z: pz, yaw: side === 1 ? 0 : Math.PI });
            }
          }
        }
        this.productsPipe.createInstancedShelfGroup(p, placements).then((grp) => {
          this.root.add(grp);
        });
      }
    }

    // Overhead Departmental Directional Sign hanging near main aisle (Ref 2)
    const navSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.9, 0.10),
      new THREE.MeshStandardMaterial({
        map: makeOverheadNavSignTexture(),
        emissive: '#ffffff',
        emissiveMap: makeOverheadNavSignTexture(),
        emissiveIntensity: 0.45,
      })
    );
    navSign.position.set(5.5, 4.1, 8.0);
    this.root.add(navSign);
  }

  async buildCheckouts(obstacles, woodMat, darkCladdingMat, metalMat) {
    const beltTex = makeSimpleSignTexture('', '#1f2328', '#353a42');
    const beltMat = new THREE.MeshStandardMaterial({ color: '#22262b', roughness: 0.72, metalness: 0.15 });
    this.conveyorMat = beltMat;
    this.posDisplay = makePOSMonitorTexture();

    for (let i = 0; i < 3; i++) {
      const x = 6 + i * 4;
      const z = 17.5;
      obstacles.push({ x, z, w: 2.7, d: 1.4 });
      const cg = new THREE.Group();
      cg.position.set(x, 0, z);

      // Wood & charcoal counter base + stainless steel countertop (Ref 5)
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.96, 1.35), woodMat);
      body.position.y = 0.48;
      body.castShadow = true;
      body.receiveShadow = true;
      cg.add(body);
      const kick = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.14, 1.38), darkCladdingMat);
      kick.position.y = 0.07;
      cg.add(kick);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.07, 1.48), metalMat);
      top.position.y = 0.99;
      top.receiveShadow = true;
      cg.add(top);

      // Black conveyor belt
      const belt = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.03, 0.76), beltMat);
      belt.position.set(-0.45, 1.03, 0);
      cg.add(belt);

      // POS Billing Monitor (Lane 1 uses live updatable canvas texture!)
      const monStand = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 10), darkCladdingMat);
      monStand.position.set(0.35, 1.22, -0.35);
      cg.add(monStand);
      const monBezel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.05), darkCladdingMat);
      monBezel.position.set(0.35, 1.48, -0.35);
      cg.add(monBezel);
      const monMat = i === 0
        ? new THREE.MeshStandardMaterial({ map: this.posDisplay.tex, emissive: '#ffffff', emissiveMap: this.posDisplay.tex, emissiveIntensity: 0.95 })
        : new THREE.MeshStandardMaterial({ map: beltTex, emissive: '#203040', emissiveIntensity: 0.25 });
      const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.40), monMat);
      monScreen.position.set(0.35, 1.48, -0.38);
      monScreen.rotation.y = Math.PI;
      cg.add(monScreen);

      // Flatbed laser scanner plate + red scan laser glow (Ref 5)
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

      // EMV Card Payment Terminal on customer side
      const term = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), darkCladdingMat);
      term.position.set(0.88, 1.09, -0.45);
      term.rotation.x = -0.35;
      cg.add(term);

      // Overhead Lane Number Sign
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

      // Kraft Paper Shopping Bag in bagging area (Ref 5)
      this.loader.instantiateGLB('/assets/models/shopping_bag.glb').then(({ scene: bag }) => {
        bag.scale.setScalar(1.3);
        bag.position.set(1.12, 1.02, 0.35);
        cg.add(bag);
      }).catch(() => {});

      this.root.add(cg);
    }
  }

  async placeHeroGLBProps(obstacles) {
    const place = async (url, positions, scale = 1, rotY = 0) => {
      try {
        // Load once, clone cached scene graph for all placements
        const { scene: first } = await this.loader.instantiateGLB(url);
        for (let idx = 0; idx < positions.length; idx++) {
          const [x, y, z, ry] = positions[idx];
          const obj = idx === 0 ? first : first.clone(true);
          obj.scale.setScalar(scale);
          obj.position.set(x, y, z);
          obj.rotation.y = ry ?? rotY;
          this.root.add(obj);
        }
      } catch (e) {
        console.warn('Prop load failed:', url, e);
      }
    };

    const treePos = [];
    for (const side of [-1, 1]) {
      for (const z of [27, 37, 49]) {
        const tx = side * 21.5;
        obstacles.push({ x: tx, z, w: 2.0, d: 2.0 });
        treePos.push([tx, 0, z, (side + z) * 0.5]);
      }
    }

    for (const sx of [-19, -9, 9, 19]) {
      const glowOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#ffefc8' })
      );
      glowOrb.position.set(sx, 5.35, 38.2);
      this.root.add(glowOrb);
    }
    const streetWash = new THREE.PointLight('#ffdca4', 12, 34, 1.8);
    streetWash.position.set(0, 5.8, 39.0);
    this.root.add(streetWash);
    this.exteriorLights.push(streetWash);

    // Stone Planter Boxes framing entrance (matching Ref 1)
    const planterMat = new THREE.MeshStandardMaterial({ color: '#8e8a80', roughness: 0.75 });
    for (const [px, py, pz] of [[-4.2, 0.28, 22.4], [4.2, 0.28, 22.4], [-4.2, 0.28, 19.6]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.15), planterMat);
      box.position.set(px, py, pz);
      box.castShadow = true;
      box.receiveShadow = true;
      this.root.add(box);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.02), new THREE.MeshStandardMaterial({ color: '#2c221a', roughness: 0.95 }));
      soil.position.set(px, 0.55, pz);
      this.root.add(soil);
    }

    await Promise.all([
      place('/assets/models/street_lamp_01.glb', [[-19, 0, 38.0, Math.PI], [-9, 0, 38.0, Math.PI], [9, 0, 38.0, Math.PI], [19, 0, 38.0, Math.PI]], 1.45),
      place('/assets/models/water_manhole_cover.glb', [[-14, 0.015, 39.1, 0], [14, 0.015, 39.1, 0.5]], 1.0),
      place('/assets/models/island_tree_01.glb', treePos, 1.1),
      place('/assets/models/anthurium_botany_01.glb', [[-4.2, 0.56, 22.4, 0], [4.2, 0.56, 22.4, 1.2], [-4.2, 0.56, 19.6, 0.5]], 1.25),
      place('/assets/models/calathea_orbifolia_01.glb', [[-12.0, 3.12, -12.0, 0], [-10.5, 3.12, -12.0, 1.4], [-13.5, 3.12, -12.0, 2.2]], 1.3),
      place('/assets/models/commercial_refrigerator.glb', [[-17.0, 0, -4.0, Math.PI / 2], [-17.0, 0, -1.8, Math.PI / 2], [17.0, 0, 4.0, -Math.PI / 2], [17.0, 0, 6.2, -Math.PI / 2]], 1.08),
      place('/assets/models/security_camera_01.glb', [[-14, 5.1, 18, 0.4], [14, 5.1, 18, -0.4], [-14, 5.1, -14, 2.5], [14, 5.1, -14, -2.5]], 1.6),
      place('/assets/models/korean_fire_extinguisher_01.glb', [[-17.3, 0.9, -7, Math.PI / 2], [17.3, 0.9, 7, -Math.PI / 2]], 1.25),
      place('/assets/models/fire_alarm.glb', [[-17.5, 1.75, -7, Math.PI / 2], [17.5, 1.75, 7, -Math.PI / 2]], 1.4),
      place('/assets/models/WetFloorSign_01.glb', [[3.4, 0, 19.4, -0.3]], 1.1),
      place('/assets/models/standing_chalkboard_01.glb', [[-4.8, 0, 23.2, 0.25]], 1.15),
      place('/assets/models/metal_trash_can.glb', [[15.5, 0, 22.8, 0]], 1.1),
      place('/assets/models/trolley.glb', [
        [-10.2, 0, 23.2, Math.PI / 2], [-10.8, 0, 23.2, Math.PI / 2], [-11.4, 0, 23.2, Math.PI / 2],
        [-5.7, 0, 18.6, 0], [-6.6, 0, 18.6, 0], [-7.5, 0, 18.6, 0],
      ], 1.0),
    ]);
  }

  update(dt, pos, billing) {
    // Smooth automatic sliding glass doors based on proximity to (0, 21)
    const dist = Math.hypot(pos.x, pos.z - 21);
    const open = Math.max(0, Math.min(1, 1 - (dist - 1.2) / 3.4));
    for (const d of this.slidingDoors) {
      const targetX = d.side * (1.38 + open * 2.15);
      d.grp.position.x += (targetX - d.grp.position.x) * Math.min(1, dt * 8);
    }

    // Switch IBL smoothly between Night Exterior HDR and Indoor Commercial HDR
    if (this.envNight && this.envIndoor) {
      this.scene.environment = pos.z > 21 ? this.envNight : this.envIndoor;
    }

    // Update live POS monitor display during checkout billing
    if (this.posDisplay) {
      if (billing) {
        this.posDisplay.draw(billing.lines, billing.total, billing.count);
      }
    }
    return open;
  }
}
