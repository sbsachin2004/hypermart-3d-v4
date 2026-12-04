import * as THREE from 'three';
import { ELEVATORS, ESCALATORS, FLOOR_HEIGHT, RETURN_STATION, STAIR_BOUNDS, floorY } from '../zones.js';

const FONT_STACK = '"Inter", "Noto Sans Tamil", "Noto Sans Devanagari", "Nirmala UI", sans-serif';

export class EnvironmentBuilder {
  constructor(scene, pipeline, assetLoader, productPipeline, settings) {
    this.scene = scene;
    this.pipeline = pipeline;
    this.assets = assetLoader;
    this.products = productPipeline;
    this.settings = settings;

    this.floorGroups = new Map([
      [1, new THREE.Group()],
      [2, new THREE.Group()],
      [3, new THREE.Group()],
    ]);
    this.atriumGroup = new THREE.Group();
    this.exteriorGroup = new THREE.Group();
    this.floorGroups.get(1).name = 'Floor1Group';
    this.floorGroups.get(2).name = 'Floor2Group';
    this.floorGroups.get(3).name = 'Floor3Group';
    this.atriumGroup.name = 'AtriumTransportGroup';
    this.exteriorGroup.name = 'Exterior320mGroup';

    this.interactives = [];
    this.productMeshes = [];
    this.liftVisuals = new Map();
    this.escalatorSteps = [];
    this.entranceDoors = [];
    this.signalLights = [];
    this.envLights = {};
    this.activeFloor = 1;
    this.lang = 'en';
    this.signEntries = [];
    this.cachedAnisotropy = Math.min(8, settings?.maxAnisotropy || 4);
  }

  async loadGLB(relPath) {
    const url = relPath.startsWith('assets/') ? relPath : `assets/${relPath}`;
    try {
      if (this.assets?.instantiateGLB) {
        const res = await this.assets.instantiateGLB(url);
        return res?.scene || res || null;
      }
      if (this.assets?.loadGLTF) {
        const g = await this.assets.loadGLTF(url);
        return g?.scene?.clone?.(true) || null;
      }
    } catch {
      return null;
    }
    return null;
  }

  loadTex(url, rx = 1, ry = 1, isColor = true) {
    const tex = new THREE.TextureLoader().load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = this.cachedAnisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * High-DPI multilingual canvas signboard texture (crisp at oblique angles).
   */
  makeSignTex({ title, subtitle = '', titleTa = '', titleHi = '', bg = '#132036', fg = '#ffffff', accent = '#f6b93b', w = 1024, h = 256 }) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Sleek border + top accent strip
    g.fillStyle = accent;
    g.fillRect(0, 0, w, Math.round(h * 0.11));
    g.strokeStyle = accent;
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);

    const primary = (this.lang === 'ta' && titleTa) ? titleTa : (this.lang === 'hi' && titleHi) ? titleHi : title;
    const secondary = subtitle || ((this.lang === 'en' && titleTa) ? titleTa : title);

    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const mainPx = h >= 360 ? 58 : 50;
    g.font = `800 ${mainPx}px ${FONT_STACK}`;
    g.fillText(primary, w / 2, secondary ? h * 0.44 : h * 0.54, w - 72);

    if (secondary) {
      g.fillStyle = accent;
      g.font = `700 ${Math.round(mainPx * 0.56)}px ${FONT_STACK}`;
      g.fillText(secondary, w / 2, h * 0.77, w - 72);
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
      emissiveIntensity: 0.42,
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

  /**
   * Aligns bottom of any plant/prop bounding box cleanly to targetSoilY (no floating, no root clipping).
   */
  groundToY(obj, targetY) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (!Number.isFinite(box.min.y)) return;
    obj.position.y += targetY - box.min.y;
    obj.updateMatrixWorld(true);
  }

  async setupStableLighting() {
    this.scene.background = new THREE.Color('#09111f');
    this.scene.fog = new THREE.FogExp2('#0b1424', 0.0042);

    // Single stable PMREM IBL (never swapped dynamically -> zero screen flickering!)
    try {
      const pmrem = new THREE.PMREMGenerator(this.pipeline.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color('#1c2a42');
      const g1 = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: '#ffeed6' }));
      g1.position.set(0, 14, 0);
      g1.rotation.x = Math.PI / 2;
      envScene.add(g1);
      const g2 = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: '#8ab4e8' }));
      g2.position.set(0, -10, 0);
      g2.rotation.x = -Math.PI / 2;
      envScene.add(g2);
      const rt = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = 0.62;
      pmrem.dispose();
    } catch {
      // ignore on WebGPU fallback if PMREM unavailable
    }

    // Minimal clean hardware light rig (<= 5 lights total, bright neutral mall interior + nighttime ambience)
    const hemi = new THREE.HemisphereLight('#f2f6ff', '#463b30', 1.65);
    this.scene.add(hemi);

    const sunKey = new THREE.DirectionalLight('#fff8eb', 1.55);
    sunKey.position.set(22, 34, 28);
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

    // 1 active floor interior overhead fill light (tracks active floor smoothly)
    const floorFill = new THREE.PointLight('#fffaf2', 36, 56, 1.15);
    floorFill.position.set(0, 4.6, 0);
    this.scene.add(floorFill);

    // 1 warm entrance marquee light
    const facadeFill = new THREE.PointLight('#ffe4bd', 42, 48, 1.2);
    facadeFill.position.set(0, 5.4, 24.5);
    this.scene.add(facadeFill);

    // 1 North atrium skylight fill light
    const atriumFill = new THREE.PointLight('#f8faff', 30, 52, 1.2);
    atriumFill.position.set(0, 14.5, -16.0);
    this.scene.add(atriumFill);

    this.envLights = { hemi, sunKey, floorFill, facadeFill, atriumFill };
  }

  async build(catalog) {
    this.catalog = catalog;
    await this.setupStableLighting();

    this.scene.add(this.atriumGroup);
    this.scene.add(this.exteriorGroup);
    for (const g of this.floorGroups.values()) this.scene.add(g);

    // Preload reusable V5 plant & mall prop GLBs in parallel for fast startup
    const keys = [
      ['pot', 'models/pot_ceramic.glb'],
      ['palm', 'models/palm_tree.glb'],
      ['anthurium', 'models/anthurium_botany_01.glb'],
      ['calathea', 'models/calathea_orbifolia_01.glb'],
      ['fern', 'models/fern_02.glb'],
      ['rack', 'models/clothing_rack.glb'],
      ['mannequin', 'models/mannequin.glb'],
      ['bench', 'models/mall_bench.glb'],
      ['elecTable', 'models/electronics_table.glb'],
      ['tv', 'models/tv_display.glb'],
      ['washer', 'models/appliance_washer.glb'],
      ['arcade', 'models/arcade_cabinet.glb'],
      ['trolley', 'models/trolley.glb'],
    ];
    const loaded = await Promise.all(keys.map(([, p]) => this.loadGLB(p)));
    this.props = Object.fromEntries(keys.map(([k], i) => [k, loaded[i]]));

    this.buildArchitectureShell();
    this.buildAtriumAndTransports();
    this.buildFloor1Supermarket(catalog);
    this.buildFloor2Fashion(catalog);
    this.buildFloor3Entertainment(catalog);
    this.buildIndianNightExterior();
    this.placeAllGroundedPlants();

    this.setActiveFloor(1, true);
    return this;
  }

  /**
   * Builds the 3-floor mall structural envelope + open central skylight void.
   */
  buildArchitectureShell() {
    const tileTex = this.loadTex('assets/textures/floor_tiles_04/albedo.jpg', 12, 14, true);
    const tileNorm = this.loadTex('assets/textures/floor_tiles_04/normal.jpg', 12, 14, false);
    const concreteTex = this.loadTex('assets/textures/brushed_concrete/albedo.jpg', 10, 10, true);
    const woodTex = this.loadTex('assets/textures/american_walnut_veneer/albedo.jpg', 6, 6, true);

    const floorMat1 = new THREE.MeshStandardMaterial({ map: tileTex, normalMap: tileNorm, roughness: 0.42, metalness: 0.05 });
    const floorMat2 = new THREE.MeshStandardMaterial({ map: tileTex, color: '#f3ede3', roughness: 0.32, metalness: 0.06 });
    const floorMat3 = new THREE.MeshStandardMaterial({ map: woodTex, color: '#dfd6cb', roughness: 0.38, metalness: 0.06 });
    const wallMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: '#e6ebf2', roughness: 0.58 });
    const darkFacadeMat = new THREE.MeshStandardMaterial({ color: '#2b3952', roughness: 0.42, metalness: 0.25 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#e3b652', roughness: 0.22, metalness: 0.85 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#c8e4f8', transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.05 });

    // Ground slab (Floor 1 interior y=0, outer plaza slightly stepped down at y=-0.03 so zero z-fighting!)
    const f1Slab = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.24, 48.0), floorMat1);
    f1Slab.position.set(0, -0.12, -3.0);
    f1Slab.receiveShadow = true;
    this.floorGroups.get(1).add(f1Slab);

    // Floors 2 & 3 slabs built cleanly around the Central Atrium Void (x in [-8.5, 8.5], z in [-13.5, 9.5])
    const addUpperSlab = (parent, yBase, mat) => {
      const y = yBase - 0.14;
      const pieces = [
        [-15.25, -3.0, 13.5, 46.4], // West wing x in [-22, -8.5]
        [15.25, -3.0, 13.5, 46.4],  // East wing x in [8.5, 22]
        [0, -19.85, 17.0, 12.7],    // North Atrium Promenade z in [-26.2, -13.5]
        [0, 14.75, 17.0, 10.5],     // South Mezzanine z in [9.5, 20.0]
      ];
      for (const [cx, cz, w, d] of pieces) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), mat);
        m.position.set(cx, y, cz);
        m.receiveShadow = true;
        parent.add(m);
      }
      // Tempered glass safety railings along Atrium Void perimeter
      const railY = yBase + 0.58;
      const rails = [
        [-8.5, -2.0, 0.08, 23.0],
        [8.5, -2.0, 0.08, 23.0],
        [0, -13.5, 17.0, 0.08],
        [0, 9.5, 17.0, 0.08],
      ];
      for (const [rx, rz, rw, rd] of rails) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.12, rd), glassMat);
        g.position.set(rx, railY, rz);
        parent.add(g);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.04, 0.06, rd + 0.04), goldTrimMat);
        cap.position.set(rx, yBase + 1.16, rz);
        parent.add(cap);
      }
      // Subtle soffit ceiling LED strips
      const ledMat = new THREE.MeshBasicMaterial({ color: '#fdfaf0' });
      for (const sx of [-15.2, -11.5, 11.5, 15.2]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 34), ledMat);
        strip.rotation.x = Math.PI / 2;
        strip.position.set(sx, yBase + 5.16, -3);
        parent.add(strip);
      }
    };
    addUpperSlab(this.floorGroups.get(2), floorY(2), floorMat2);
    addUpperSlab(this.floorGroups.get(3), floorY(3), floorMat3);

    // Outer perimeter architectural shell (Floor 1: |x|=18.2; Floor 2 & 3: |x|=22.1; skylight above atrium)
    const shell = new THREE.Group();
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(44.6, 16.8, 0.5), wallMat);
    backWall.position.set(0, 8.4, -26.2);
    shell.add(backWall);

    // Floor 1 lower side walls (|x|=18.2) + Upper side walls (|x|=22.1)
    for (const sx of [-1, 1]) {
      const f1Side = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 47.4), wallMat);
      f1Side.position.set(sx * 18.2, 2.7, -2.7);
      shell.add(f1Side);

      const upperSide = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11.3, 46.6), wallMat);
      upperSide.position.set(sx * 22.15, 11.05, -3.1);
      shell.add(upperSide);
    }

    // Front Facade at z = 21.0 (Glass curtain wall + Gold architectural fins + Center sliding entrance)
    for (const sx of [-1, 1]) {
      const fPanel = new THREE.Mesh(new THREE.BoxGeometry(14.5, 5.2, 0.36), darkFacadeMat);
      fPanel.position.set(sx * 10.75, 2.6, 21.0);
      shell.add(fPanel);
      const uFacade = new THREE.Mesh(new THREE.BoxGeometry(22.2, 10.6, 0.36), glassMat);
      uFacade.position.set(sx * 11.1, 11.1, 20.1);
      shell.add(uFacade);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 16.8, 0.9), goldTrimMat);
      fin.position.set(sx * 21.9, 8.4, 20.4);
      shell.add(fin);
    }

    // Sliding Automatic Entrance Glass Doors at (0, 21.0)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 0.55), goldTrimMat);
    doorFrame.position.set(0, 3.85, 21.0);
    shell.add(doorFrame);
    for (const sx of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.6, 0.08), glassMat);
      d.position.set(sx * 0.9, 1.8, 21.0);
      d.userData = { closedX: sx * 0.9, openX: sx * 2.5 };
      shell.add(d);
      this.entranceDoors.push(d);
    }

    // Grand Front Canopy & HyperMart Mall Roof Signboard (prominently facing street at z=25.4 & crown)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.42, 4.6), darkFacadeMat);
    canopy.position.set(0, 4.5, 23.0);
    shell.add(canopy);
    this.addSignBoard(shell, {
      title: 'HYPERMART 3D • GRAND MALL & MULTIPLEX',
      subtitle: 'GROCERIES • FASHION • ELECTRONICS • FOOD COURT • CINEPLEX',
      bg: '#0c182c',
      accent: '#f7b731',
      w: 1024,
      h: 256,
    }, [0, 5.55, 25.35], 0, [14.5, 2.2]);

    // Triple-height Roof + Glowing Atrium Skylight Grid at y = 16.7
    const roofSides = [
      [-15.25, -3.0, 13.6, 46.6],
      [15.25, -3.0, 13.6, 46.6],
      [0, 14.8, 17.0, 10.6],
      [0, -23.0, 17.0, 6.4],
    ];
    for (const [rx, rz, rw, rd] of roofSides) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.3, rd), darkFacadeMat);
      r.position.set(rx, 16.7, rz);
      shell.add(r);
    }
    const skylight = new THREE.Mesh(
      new THREE.PlaneGeometry(17.0, 29.6),
      new THREE.MeshBasicMaterial({ color: '#1b355c', side: THREE.DoubleSide })
    );
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, 16.75, -5.2);
    shell.add(skylight);

    this.atriumGroup.add(shell);
  }

  /**
   * Builds 2 Panoramic Glass Lifts (F1/F2/F3), 4 Moving Escalators, and the Grand Switchback Staircase.
   */
  buildAtriumAndTransports() {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.25, metalness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2530', roughness: 0.45, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e1b14b', roughness: 0.22, metalness: 0.88 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#bce0f7', transparent: true, opacity: 0.38, roughness: 0.08 });
    const stepMat = new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.55, metalness: 0.4 });
    const yellowTrim = new THREE.MeshStandardMaterial({ color: '#f4b400', roughness: 0.4 });

    // 1. Two Passenger Glass Elevators spanning all 3 floors (y = 0..16.5)
    for (const e of ELEVATORS) {
      const shaft = new THREE.Group();
      // Vertical structural corner columns spanning y=0..16.5
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 16.6, 0.16), steelMat);
          col.position.set(e.x + sx * (e.halfW + 0.08), 8.3, e.z + sz * (e.halfD + 0.08));
          shaft.add(col);
        }
      }
      // Glass back & side panels for shaft
      const backGlass = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2, 16.4, 0.06), glassMat);
      backGlass.position.set(e.x, 8.2, e.z - e.halfD - 0.05);
      shaft.add(backGlass);

      // Moving glass cab at lift.carY
      const car = new THREE.Group();
      car.position.set(e.x, 0, e.z);
      const carFloor = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2 - 0.08, 0.12, e.halfD * 2 - 0.08), darkMat);
      carFloor.position.y = -0.06;
      car.add(carFloor);
      const carRoof = new THREE.Mesh(new THREE.BoxGeometry(e.halfW * 2, 0.14, e.halfD * 2), goldMat);
      carRoof.position.y = 2.75;
      car.add(carRoof);
      const carLight = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ color: '#fff8e6' }));
      carLight.rotation.x = Math.PI / 2;
      carLight.position.y = 2.66;
      car.add(carLight);

      // Floor landing doors & call buttons on each floor (1, 2, 3)
      const landingDoors = [];
      const indicators = [];
      for (const f of [1, 2, 3]) {
        const fy = floorY(f);
        const doorL = new THREE.Mesh(new THREE.BoxGeometry(e.halfW - 0.02, 2.55, 0.07), glassMat);
        doorL.position.set(e.x - e.halfW * 0.5, fy + 1.28, e.doorZ);
        const doorR = new THREE.Mesh(new THREE.BoxGeometry(e.halfW - 0.02, 2.55, 0.07), glassMat);
        doorR.position.set(e.x + e.halfW * 0.5, fy + 1.28, e.doorZ);
        shaft.add(doorL, doorR);
        landingDoors.push({ floor: f, doorL, doorR, baseX: e.x, halfW: e.halfW });

        // Call button pedestal beside landing door
        const btn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.08), goldMat);
        btn.position.set(e.x + e.halfW + 0.24, fy + 1.25, e.doorZ + 0.08);
        shaft.add(btn);

        const ind = this.addSignBoard(shaft, {
          title: `${e.id === 'lift-west' ? 'LIFT 1' : 'LIFT 2'} • FLOOR ${f}`,
          subtitle: 'TROLLEY FRIENDLY • PRESS [E]',
          bg: '#0c1c32',
          accent: '#4cd137',
        }, [e.x, fy + 3.05, e.doorZ + 0.05], 0, [2.4, 0.58]);
        indicators.push(ind);

        this.interactives.push({
          type: 'lift-call',
          liftId: e.id,
          floor: f,
          pos: new THREE.Vector3(e.x, fy, e.doorZ + 0.9),
          label: `Call ${e.label} to Floor ${f}`,
        });
      }

      // Interior Lift Control trigger (moves with cab)
      this.interactives.push({
        type: 'lift-panel',
        liftId: e.id,
        pos: new THREE.Vector3(e.x, 0, e.z),
        label: `Select Floor inside ${e.label} [E]`,
      });

      shaft.add(car);
      this.atriumGroup.add(shaft);
      this.liftVisuals.set(e.id, { spec: e, car, landingDoors, indicators });
    }

    // 2. Four Moving Escalators (F1<->F2 at x=-4.0,-1.8 ; F2<->F3 at x=1.8,4.0)
    const stepGeo = new THREE.BoxGeometry(1.22, 0.14, 0.42);
    for (const esc of ESCALATORS) {
      const y0 = floorY(esc.fromFloor);
      const y1 = floorY(esc.toFloor);
      const dy = y1 - y0;
      const dz = esc.zEnd - esc.zStart;
      const len = Math.hypot(dy, dz);
      const pitch = Math.atan2(dy, -dz);

      const g = new THREE.Group();
      // Inclined steel truss + glass balustrades + black handrail
      const truss = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, len), darkMat);
      truss.position.set(esc.x, (y0 + y1) * 0.5 - 0.18, (esc.zStart + esc.zEnd) * 0.5);
      truss.rotation.x = Math.atan2(dy, Math.abs(dz)) * Math.sign(esc.zStart - esc.zEnd) * -1;
      // Align cleanly via two-point matrix lookAt
      const mid = new THREE.Vector3(esc.x, (y0 + y1) * 0.5, (esc.zStart + esc.zEnd) * 0.5);
      const target = new THREE.Vector3(esc.x, y1, esc.zEnd);
      truss.position.copy(mid).add(new THREE.Vector3(0, -0.22, 0));
      truss.lookAt(target.x, target.y - 0.22, target.z);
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

      // Moving escalator steps along the slope
      const count = 22;
      const im = new THREE.InstancedMesh(stepGeo, stepMat, count);
      g.add(im);
      this.escalatorSteps.push({ esc, im, count, y0, y1 });

      // Crisp UP / DOWN + NO TROLLEYS warning sign
      this.addSignBoard(g, {
        title: `${esc.dir > 0 ? '▲ UP' : '▼ DOWN'} ESCALATOR (F${esc.fromFloor}→F${esc.toFloor})`,
        subtitle: 'NO TROLLEYS • USE LIFT',
        bg: '#1c2432',
        accent: esc.dir > 0 ? '#2ecc71' : '#f39c12',
      }, [esc.x, y0 + 2.35, esc.zStart + (esc.dir > 0 ? 0.45 : -0.45)], esc.dir > 0 ? 0 : Math.PI, [1.55, 0.46]);

      this.atriumGroup.add(g);
    }

    // 3. Grand Switchback Staircase (West Atrium: x in [-17.4, -13.4], z in [-24.5, -14.8])
    const buildStairFlight = (baseY) => {
      const steps = 11;
      const flight = new THREE.Group();
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        // Flight A: -Z up to landing
        const sA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.48), darkMat);
        sA.position.set(-16.25, baseY + t * 2.75 - 0.12, -15.0 - t * 5.0);
        flight.add(sA);
        const noseA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.06), yellowTrim);
        noseA.position.set(-16.25, baseY + t * 2.75 + 0.01, -15.0 - t * 5.0 + 0.20);
        flight.add(noseA);

        // Flight B: +Z back up from landing to upper floor
        const sB = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.48), darkMat);
        sB.position.set(-14.35, baseY + 2.75 + t * 2.75 - 0.12, -20.0 + t * 5.0);
        flight.add(sB);
        const noseB = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.06), yellowTrim);
        noseB.position.set(-14.35, baseY + 2.75 + t * 2.75 + 0.01, -20.0 + t * 5.0 - 0.20);
        flight.add(noseB);
      }
      // Mid-level landing
      const land = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 4.6), darkMat);
      land.position.set(-15.3, baseY + 2.63, -22.3);
      flight.add(land);
      const centerRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 5.4), glassMat);
      centerRail.position.set(-15.3, baseY + 3.2, -17.5);
      flight.add(centerRail);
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
   * Floor 1 (y = 0): Authentic Indian Hypermarket (16 aisles, checkouts, trolley return, info kiosk).
   */
  buildFloor1Supermarket(catalog) {
    const f1 = this.floorGroups.get(1);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#27303d', roughness: 0.45, metalness: 0.4 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.4, metalness: 0.12 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e67e22', roughness: 0.35 });

    // 16 Indian Grocery Gondolas (thin center spine so colorful packaged goods showcase openly!)
    const shelfGeo = new THREE.BoxGeometry(5.2, 2.25, 0.24);
    const tierGeo = new THREE.BoxGeometry(5.24, 0.05, 1.24);
    const sections = catalog.sections || [];
    const products = catalog.products || [];

    sections.forEach((sec, idx) => {
      const g = new THREE.Group();
      g.position.set(sec.x, 0, sec.z);

      const core = new THREE.Mesh(shelfGeo, frameMat);
      core.position.y = 1.125;
      core.castShadow = this.settings.detail >= 2;
      core.receiveShadow = true;
      g.add(core);

      for (const ty of [0.35, 0.92, 1.48, 2.02]) {
        const tier = new THREE.Mesh(tierGeo, shelfMat);
        tier.position.y = ty;
        g.add(tier);
      }

      const cap = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.14, 1.30), trimMat);
      cap.position.y = 2.28;
      g.add(cap);

      // Crisp overhead multilingual aisle sign (front & back)
      this.addSignBoard(g, {
        title: `${sec.aisle}. ${sec.name.toUpperCase()}`,
        titleTa: `${sec.aisle}. ${sec.nameTa || sec.name}`,
        titleHi: `${sec.aisle}. ${sec.nameHi || sec.name}`,
        subtitle: `AISLE ${sec.aisle}`,
        bg: '#13233a',
        accent: sec.color || '#f6b93b',
      }, [0, 2.85, 0.72], 0, [3.6, 0.85]);

      // Place the 4 products belonging to this section cleanly along open front & back ledges
      const secProducts = products.slice(idx * 4, idx * 4 + 4);
      secProducts.forEach((p, j) => {
        const ox = -2.02 + j * 1.35;
        for (const [py, pz, ry] of [[1.10, 0.42, 0], [1.66, 0.42, 0], [1.10, -0.42, Math.PI]]) {
          const mesh = this.products.createProductMesh(p);
          mesh.position.set(sec.x + ox, py, sec.z + pz);
          mesh.rotation.y = ry;
          f1.add(mesh);
          this.productMeshes.push({ mesh, product: p, floor: 1 });
        }
      });

      f1.add(g);
    });

    // 3 Branded Checkout Lanes (x = 6.2, 10.4, 14.6 at z = 16.4)
    const counterMat = new THREE.MeshStandardMaterial({ color: '#1b2638', roughness: 0.35 });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#101216', roughness: 0.75 });
    for (const [ci, cx] of [6.2, 10.4, 14.6].entries()) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.96, 2.9), counterMat);
      body.position.set(cx, 0.48, 16.4);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 2.5), beltMat);
      belt.position.set(cx, 0.98, 16.4);
      f1.add(body, belt);
      this.addSignBoard(f1, {
        title: `CHECKOUT LANE ${ci + 1}`,
        titleTa: `பில்லிங் கவுண்டர் ${ci + 1}`,
        subtitle: 'UPI • CARD • CASH • [E] BILLING',
        bg: '#0e3028',
        accent: '#2ecc71',
      }, [cx, 2.55, 16.4], 0, [2.1, 0.62]);
    }
    this.interactives.push({
      type: 'checkout',
      pos: new THREE.Vector3(6.2, 0, 15.0),
      label: 'Start Billing & Checkout [E]',
    });

    // Trolley Return & Collection Bay (-5.7, 17.0)
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.06, 3.0),
      new THREE.MeshStandardMaterial({ color: '#1d4d3a', roughness: 0.45 })
    );
    pad.position.set(RETURN_STATION.x, 0.03, RETURN_STATION.z);
    f1.add(pad);
    if (this.props.trolley) {
      for (const ox of [-1.0, 0.2]) {
        const tc = this.props.trolley.clone();
        tc.position.set(RETURN_STATION.x + ox, 0, RETURN_STATION.z + 0.4);
        this.groundToY(tc, 0.06);
        f1.add(tc);
      }
    }
    this.addSignBoard(f1, {
      title: 'TROLLEY BAY • டிராலி நிலையம்',
      subtitle: 'COLLECT OR RETURN HERE [T]',
      bg: '#133a2a',
      accent: '#4cd137',
    }, [RETURN_STATION.x, 2.25, RETURN_STATION.z - 1.2], 0, [2.8, 0.72]);
    this.interactives.push({
      type: 'trolley',
      pos: new THREE.Vector3(RETURN_STATION.x, 0, RETURN_STATION.z),
      label: 'Take / Return Shopping Trolley [T]',
    });

    // Front-West Concierge & Mall Directory Standee (-13.0, 16.7)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 1.5), counterMat);
    desk.position.set(-13.0, 0.525, 16.7);
    f1.add(desk);
    this.addSignBoard(f1, {
      title: 'MALL CONCIERGE & DIRECTORY',
      subtitle: 'F1 GROCERIES • F2 FASHION • F3 TECH & CINEPLEX [M]',
      bg: '#172845',
      accent: '#f7b731',
    }, [-13.0, 2.2, 16.7], 0, [3.6, 0.9]);
  }

  /**
   * Floor 2 (y = 5.5): Fashion, Ethnic Wear, Menswear, Women/Kids & Lifestyle Showrooms.
   */
  buildFloor2Fashion(catalog) {
    const f2 = this.floorGroups.get(2);
    const y = floorY(2);
    const f2Products = (catalog.mallProducts || []).filter((p) => p.floor === 2);
    const gold = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.25, metalness: 0.8 });
    const velvet = new THREE.MeshStandardMaterial({ color: '#5c1828', roughness: 0.65 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: '#dbe9f4', metalness: 0.95, roughness: 0.04 });

    // Showroom Facade Header Signs & Clothing Racks + Mannequins
    const wingSigns = [
      { title: 'VASTHRA SILKS & ETHNIC', titleTa: 'வஸ்த்ரா பட்டு & பாரம்பரிய உடை', subtitle: 'KANCHIPURAM • KURTAS • [E] VIEW', x: -12.8, z: -5, ry: Math.PI / 2, bg: '#3e1222' },
      { title: 'KAVERI WOMEN & KIDS', titleTa: 'காவேரி மகளிர் & குழந்தைகள்', subtitle: 'WESTERN • ETHNIC • KIDS', x: -12.8, z: 7, ry: Math.PI / 2, bg: '#3a1a3d' },
      { title: 'METRO MENSWEAR & DENIM', titleTa: 'மெட்ரோ ஆண்கள் ஆடை', subtitle: 'SHIRTS • BLAZERS • JEANS', x: 12.8, z: -5, ry: -Math.PI / 2, bg: '#15273e' },
      { title: 'AURA FOOTWEAR & PERFUMES', titleTa: 'ஆரா காலணிகள் & வாசனை', subtitle: 'WATCHES • SNEAKERS • LUXURY', x: 12.8, z: 7, ry: -Math.PI / 2, bg: '#1d2f2b' },
    ];
    for (const s of wingSigns) {
      this.addSignBoard(f2, s, [s.x, y + 3.4, s.z], s.ry, [5.6, 1.05]);
    }

    // Place Clothing Racks + Mannequins cleanly along both shopping wings
    for (const gz of [-9, -3, 3, 9]) {
      for (const sx of [-16.0, 16.0]) {
        if (this.props.rack) {
          const r = this.props.rack.clone();
          r.position.set(sx, y, gz);
          this.groundToY(r, y);
          f2.add(r);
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

    // Interactive Floor 2 Display Pedestals for all Floor 2 fashion products
    f2Products.forEach((p, idx) => {
      const col = idx < 6 ? -16.0 : 16.0;
      const rowZ = -8.5 + (idx % 6) * 3.1;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), velvet);
      ped.position.set(col + (col < 0 ? 4.2 : -4.2), y + 0.425, rowZ);
      f2.add(ped);
      const item = this.products.createProductMesh(p);
      item.position.set(ped.position.x, y + 1.12, rowZ);
      f2.add(item);
      this.productMeshes.push({ mesh: item, product: p, floor: 2 });
    });

    // Trial Rooms & Full-Length Mirrors on South-West & South-East Corners
    for (const sx of [-20.2, 20.2]) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 5.4), velvet);
      cabin.position.set(sx, y + 1.4, 15.0);
      f2.add(cabin);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.6), mirrorMat);
      mirror.position.set(sx + (sx < 0 ? 1.15 : -1.15), y + 1.25, 15.0);
      f2.add(mirror);
      this.addSignBoard(f2, {
        title: 'TRIAL ROOMS',
        subtitle: 'MIRRORS & FITTING SUITE',
        bg: '#2c1220',
        accent: '#f7b731',
      }, [sx + (sx < 0 ? 1.2 : -1.2), y + 3.05, 15.0], sx < 0 ? Math.PI / 2 : -Math.PI / 2, [3.0, 0.65]);
    }
    // Seating benches on South Atrium Lounge (Floor 2)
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
   * Floor 3 (y = 11.0): TechZone Electronics, HomePlus Appliances, Dakshin Food Court & CinePlex Multiplex.
   */
  buildFloor3Entertainment(catalog) {
    const f3 = this.floorGroups.get(3);
    const y = floorY(3);
    const f3Products = (catalog.mallProducts || []).filter((p) => p.floor === 3);
    const counterMat = new THREE.MeshStandardMaterial({ color: '#222a38', roughness: 0.35 });
    const tableMat = new THREE.MeshStandardMaterial({ color: '#e8decb', roughness: 0.42 });

    // Section Header Signs on Floor 3
    this.addSignBoard(f3, {
      title: 'TECHZONE ELECTRONICS & 4K TV',
      titleTa: 'டெக்ஸோன் எலக்ட்ரானிக்ஸ் & லேப்டாப்',
      subtitle: 'SMARTPHONES • LAPTOPS • OLED TV',
      bg: '#0c2240',
      accent: '#38bdf8',
    }, [-12.8, y + 3.4, -4], Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, {
      title: 'HOMEPLUS SMART APPLIANCES',
      titleTa: 'ஹோம்பிளஸ் வீட்டு உபயோகம்',
      subtitle: 'WASHERS • REFRIGERATORS • KITCHEN',
      bg: '#142a38',
      accent: '#2ecc71',
    }, [-12.8, y + 3.4, 7.5], Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, {
      title: 'DAKSHIN FOOD COURT & CAFE',
      titleTa: 'தக்ஷின் உணவகம் & காபி',
      subtitle: 'FILTER COFFEE • DOSA • BIRYANI (INTERACTIVE DEMO)',
      bg: '#3b1c0e',
      accent: '#f59e0b',
    }, [12.8, y + 3.4, -5], -Math.PI / 2, [5.8, 1.05]);
    this.addSignBoard(f3, {
      title: 'CINEPLEX MULTIPLEX & ARCADE',
      titleTa: 'சினிபிளெக்ஸ் சினிமா & கேம்ஸ்',
      subtitle: '4K LASER • DOLBY ATMOS • INTERACTIVE DEMO PASS',
      bg: '#2b0d2f',
      accent: '#f43f5e',
    }, [12.8, y + 3.4, 9.5], -Math.PI / 2, [5.8, 1.05]);

    // West Wing: Electronics Tables, 4K OLED TV Wall & Appliances
    for (const tz of [-8, 0]) {
      if (this.props.elecTable) {
        const tbl = this.props.elecTable.clone();
        tbl.position.set(-15.5, y, tz);
        this.groundToY(tbl, y);
        f3.add(tbl);
      }
    }
    if (this.props.tv) {
      const tv = this.props.tv.clone();
      tv.position.set(-20.4, y, -4.0);
      tv.rotation.y = Math.PI / 2;
      this.groundToY(tv, y);
      f3.add(tv);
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

    // East Wing: Dakshin Food Court Counter & Dining Tables + CinePlex Auditorium & Arcade
    const foodCounter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 11.8), counterMat);
    foodCounter.position.set(19.9, y + 0.575, -5.0);
    f3.add(foodCounter);
    for (const dz of [-9.0, -3.0]) {
      const dtbl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 1.4), tableMat);
      dtbl.position.set(13.9, y + 0.39, dz);
      f3.add(dtbl);
    }

    // CinePlex Multiplex Box + Glowing Marquee + 4K Screen Preview + Arcade Cabinets
    const cinemaBox = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 4.4, 10.8),
      new THREE.MeshStandardMaterial({ color: '#180d22', roughness: 0.45 })
    );
    cinemaBox.position.set(17.7, y + 2.2, 13.0);
    f3.add(cinemaBox);
    this.addSignBoard(f3, {
      title: 'CINEPLEX SCREEN 1 • NOW SHOWING',
      subtitle: 'SCREENING: CHENNAI EXPRESSWAY (DEMO PASS)',
      bg: '#1c0b24',
      accent: '#ec4899',
    }, [13.7, y + 2.6, 13.0], -Math.PI / 2, [4.8, 1.4]);
    if (this.props.arcade) {
      for (const ax of [10.4, 12.2]) {
        const arc = this.props.arcade.clone();
        arc.position.set(ax, y, 16.5);
        arc.rotation.y = Math.PI;
        this.groundToY(arc, y);
        f3.add(arc);
      }
    }

    // Interactive Floor 3 product meshes (Electronics, Appliances, Food Court Combos, Cinema Passes)
    f3Products.forEach((p, idx) => {
      const isEast = idx >= 6;
      const px = isEast ? 13.8 : -15.5;
      const pz = isEast ? (-9.5 + (idx - 6) * 3.6) : (-8.8 + idx * 3.4);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), counterMat);
      ped.position.set(px + (isEast ? -2.2 : 2.6), y + 0.425, pz);
      f3.add(ped);
      const item = this.products.createProductMesh(p);
      item.position.set(ped.position.x, y + 1.12, pz);
      f3.add(item);
      this.productMeshes.push({ mesh: item, product: p, floor: 3 });
    });
  }

  /**
   * 320m x 320m Nighttime Indian Commercial Exterior with left-hand avenue, signals, MTC bus stop,
   * auto stand, parking, neighboring Indian shops & distant city skyline.
   */
  buildIndianNightExterior() {
    const ext = this.exteriorGroup;
    const asphaltTex = this.loadTex('assets/textures/asphalt_02/albedo.jpg', 28, 14, true);
    const asphaltNorm = this.loadTex('assets/textures/asphalt_02/normal.jpg', 28, 14, false);
    const paverTex = this.loadTex('assets/textures/concrete_pavers_02/albedo.jpg', 18, 12, true);

    const groundMat = new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.92 });
    const paverMat = new THREE.MeshStandardMaterial({ map: paverTex, color: '#a8b0ba', roughness: 0.62 });
    const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, normalMap: asphaltNorm, roughness: 0.34, metalness: 0.08 });
    const whitePaint = new THREE.MeshBasicMaterial({ color: '#eef2f6' });
    const yellowPaint = new THREE.MeshBasicMaterial({ color: '#f5b727' });

    // Expansive 320m x 320m ground plane at y = -0.08 (below mall slab -> zero z-fighting)
    const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(0, -0.08, 15);
    ext.add(baseGround);

    // Front Mall Pedestrian Forecourt & Parking Apron (z in [21..30.5], x in [-70..70])
    const apron = new THREE.Mesh(new THREE.BoxGeometry(140, 0.08, 11), paverMat);
    apron.position.set(0, -0.02, 25.5);
    apron.receiveShadow = true;
    ext.add(apron);

    // Main 4-Lane Indian Commercial Avenue (x in [-155..155], z in [31..45]) & Cross Avenue (x in [44..56], z in [-140..160])
    const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(310, 0.05, 14.5), asphaltMat);
    mainRoad.position.set(0, -0.04, 38.0);
    mainRoad.receiveShadow = true;
    ext.add(mainRoad);

    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.05, 300), asphaltMat);
    crossRoad.position.set(50.0, -0.038, 10.0);
    ext.add(crossRoad);

    // Median divider & road markings
    const median = new THREE.Mesh(new THREE.BoxGeometry(280, 0.16, 0.65), new THREE.MeshStandardMaterial({ color: '#39414f', roughness: 0.6 }));
    median.position.set(0, 0.06, 38.0);
    ext.add(median);

    for (let dx = -120; dx <= 120; dx += 6) {
      if (Math.abs(dx - 50) < 9) continue;
      for (const lz of [34.4, 41.6]) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.015, 0.16), whitePaint);
        dash.position.set(dx, -0.008, lz);
        ext.add(dash);
      }
    }

    // Zebra Crossings near Entrance (x = 0) and Cross Signal (x = 42)
    for (const zx of [0, 41.5]) {
      for (let ox = -3.0; ox <= 3.0; ox += 1.0) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.015, 13.0), whitePaint);
        bar.position.set(zx + ox, -0.006, 38.0);
        ext.add(bar);
      }
    }

    // Working 3-Phase Indian Traffic Signals at Main/Cross Junction (x = 42.5, z = 30.2 & 45.8)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#272c36', metalness: 0.5, roughness: 0.4 });
    for (const sz of [30.2, 45.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 10), poleMat);
      pole.position.set(42.5, 2.6, sz);
      ext.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.36), poleMat);
      box.position.set(42.5, 4.7, sz);
      ext.add(box);
      const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
      const amb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#553a00' }));
      const grn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#004422' }));
      red.position.set(42.5, 5.02, sz + (sz < 38 ? 0.2 : -0.2));
      amb.position.set(42.5, 4.70, sz + (sz < 38 ? 0.2 : -0.2));
      grn.position.set(42.5, 4.38, sz + (sz < 38 ? 0.2 : -0.2));
      ext.add(red, amb, grn);
      this.signalLights.push({ red, amb, grn });
    }

    // MTC Bus Stop Shelter (x=-18, z=28.2), Auto-Rickshaw Stand (x=18, z=28.2), Security & ATM Kiosks
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: '#1b355c', roughness: 0.35 }));
    shelterRoof.position.set(-18, 2.75, 28.4);
    ext.add(shelterRoof);
    for (const px of [-21, -15]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.75, 8), poleMat);
      p.position.set(px, 1.37, 29.2);
      ext.add(p);
    }
    this.addSignBoard(ext, {
      title: 'MTC BUS STOP • பேருந்து நிறுத்தம்',
      subtitle: 'ROUTES 18A • 29C • 47D',
      bg: '#0c2c52',
      accent: '#f7b731',
    }, [-18, 3.25, 28.8], 0, [4.6, 0.72]);

    this.addSignBoard(ext, {
      title: 'AUTO STAND • ஆட்டோ நிறுத்தம்',
      subtitle: 'METER & PREPAID BOOTH',
      bg: '#2b2406',
      accent: '#f5b727',
    }, [18, 2.6, 28.8], 0, [3.6, 0.72]);

    // Security Guard Cabin (-26, 27.6) & 24x7 ATM Kiosk (25.8, 26.8)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 2.2), new THREE.MeshStandardMaterial({ color: '#27384d', roughness: 0.45 }));
    cabin.position.set(-26, 1.35, 27.6);
    const atm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 2.6), new THREE.MeshStandardMaterial({ color: '#10345e', roughness: 0.35 }));
    atm.position.set(25.8, 1.45, 26.8);
    ext.add(cabin, atm);
    this.addSignBoard(ext, { title: 'SECURITY • பாதுகாப்பு', bg: '#162436', accent: '#38bdf8' }, [-26, 2.95, 28.75], 0, [2.2, 0.5]);
    this.addSignBoard(ext, { title: '24x7 ATM • ஏடிஎம்', subtitle: 'INDIAN BANK • SBI • UPI', bg: '#0c366b', accent: '#60a5fa' }, [25.8, 2.95, 28.15], 0, [2.4, 0.6]);

    // Streetlights lining both sides of main commercial avenue (emissive glow, zero heavy point-light bloat!)
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe5a3' });
    for (let sx = -84; sx <= 84; sx += 24) {
      for (const [sz, armDir] of [[30.6, 1], [45.6, -1]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.8, 8), poleMat);
        post.position.set(sx, 3.4, sz);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.35), bulbMat);
        lamp.position.set(sx, 6.75, sz + armDir * 0.65);
        ext.add(post, lamp);
      }
    }

    // Surrounding Commercial Complex & Distant Chennai-style Skyline (300m depth!)
    const shops = [
      { x: -40, z: 12, w: 20, h: 12, d: 28, title: 'APOLLO PHARMACY & CLINIC', bg: '#0b3828', accent: '#4ade80' },
      { x: 40, z: 12, w: 20, h: 14, d: 28, title: 'MADRAS FILTER COFFEE HOUSE', bg: '#3b1e0a', accent: '#fbbf24' },
      { x: -34, z: 58, w: 22, h: 16, d: 20, title: 'LAKSHMI SILKS & JEWELLERY', bg: '#3b0e24', accent: '#f59e0b' },
      { x: 0, z: 60, w: 28, h: 18, d: 20, title: 'CHENNAI TECH TOWER', bg: '#10223b', accent: '#38bdf8' },
      { x: 34, z: 58, w: 20, h: 15, d: 20, title: 'ROYAL MOBILES & ELECTRONICS', bg: '#192242', accent: '#a78bfa' },
    ];
    for (const s of shops) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(s.w, s.h, s.d),
        new THREE.MeshStandardMaterial({ color: '#1b2434', roughness: 0.72 })
      );
      b.position.set(s.x, s.h / 2, s.z);
      ext.add(b);
      this.addSignBoard(ext, { title: s.title, bg: s.bg, accent: s.accent }, [s.x, 4.4, s.z + (s.z < 38 ? s.d / 2 + 0.15 : -s.d / 2 - 0.15)], s.z < 38 ? 0 : Math.PI, [Math.min(12, s.w * 0.7), 1.6]);
    }

    // Distant city towers along outer perimeter (-115..+115) for realistic horizon silhouette
    const towerMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
    for (let tx = -110; tx <= 110; tx += 22) {
      if (Math.abs(tx) < 42) continue;
      const h = 20 + ((Math.abs(tx) * 7) % 24);
      const t = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), towerMat);
      t.position.set(tx, h / 2, -45);
      ext.add(t);
    }
  }

  /**
   * Grounds every single indoor plant inside ceramic pots (soil at baseY + 0.42) and exterior palms inside raised granite tree pits (soil at y = 0.28).
   */
  placeAllGroundedPlants() {
    const pitStone = new THREE.MeshStandardMaterial({ color: '#454d59', roughness: 0.55 });
    const pitSoil = new THREE.MeshStandardMaterial({ color: '#2b1d12', roughness: 0.92 });
    // Exterior perimeter architectural Colliders: palm planters sit at x = -24, -14.5, 14.5, 24 framing the 22m canopy
    const plantModels = [this.props.anthurium, this.props.calathea, this.props.fern].filter(Boolean);

    const placePotted = (parent, x, baseY, z, idx) => {
      if (this.props.pot) {
        const pot = this.props.pot.clone();
        pot.position.set(x, baseY, z);
        this.groundToY(pot, baseY);
        parent.add(pot);
      }
      const pm = plantModels[idx % plantModels.length];
      if (pm) {
        const plant = pm.clone();
        plant.scale.setScalar(0.68);
        plant.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(plant);
        const ctr = box.getCenter(new THREE.Vector3());
        // Seat plant root stem right inside ceramic pot soil top (y = baseY + 0.41)
        plant.position.set(x - ctr.x, baseY + 0.41 - box.min.y, z - ctr.z);
        parent.add(plant);
      }
    };

    // Floor 1 Potted Plants (Entrance Lobby & Atrium Corners)
    [[-16.2, 13.8], [-8.0, 14.2], [-12.6, -15.2], [12.6, -15.2]].forEach(([x, z], i) => {
      placePotted(this.floorGroups.get(1), x, 0, z, i);
    });
    // Floor 2 & Floor 3 Potted Atrium Plants
    for (const f of [2, 3]) {
      const fy = floorY(f);
      [[-9.5, -13.5], [9.5, -13.5], [-9.5, 10.5], [9.5, 10.5]].forEach(([x, z], i) => {
        placePotted(this.floorGroups.get(f), x, fy, z, i + f);
      });
    }

    // Exterior Roadside Palm Trees strictly inside Raised Granite Tree Pits framing canopy cleanly
    for (const [idx, px] of [-24, -14.5, 14.5, 24].entries()) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.94, 0.34, 16), pitStone);
      rim.position.set(px, 0.17, 23.7);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.36, 16), pitSoil);
      soil.position.set(px, 0.19, 23.7);
      this.exteriorGroup.add(rim, soil);

      if (this.props.palm) {
        const tree = this.props.palm.clone();
        tree.position.set(px, 0.30, 23.7);
        tree.rotation.y = idx * 1.1;
        this.groundToY(tree, 0.30);
        this.exteriorGroup.add(tree);
      }
    }
  }

  /**
   * Floor-scoped visibility & detail culling for smooth TN Govt laptop FPS across all 3 floors.
   */
  setActiveFloor(floor, force = false) {
    const f = Math.max(1, Math.min(3, floor || 1));
    if (!force && this.activeFloor === f) return;
    this.activeFloor = f;

    // Smoothly track active floor overhead fill light
    if (this.envLights.floorFill) {
      this.envLights.floorFill.position.y = floorY(f) + 4.6;
    }

    // On Eco preset (detail === 0), cull non-active floor prop density aggressively; on Balanced+ keep nearby floors visible for atrium sightlines!
    const aggressiveCull = this.settings?.detail === 0;
    for (const [fl, grp] of this.floorGroups.entries()) {
      if (aggressiveCull) {
        grp.visible = fl === f;
      } else {
        grp.visible = true;
      }
    }
    this.exteriorGroup.visible = aggressiveCull ? f === 1 : true;
  }

  update(dt, elapsed, playerPos, liftsMap, trafficSignalPhase = 'NS_GREEN') {
    // 1. Automatic sliding entrance doors at z = 21
    const doorNear = playerPos && playerPos.floor === 1 && Math.abs(playerPos.x) < 4.5 && Math.abs(playerPos.z - 21) < 5.5;
    for (const d of this.entranceDoors) {
      const target = doorNear ? d.userData.openX : d.userData.closedX;
      d.position.x += (target - d.position.x) * Math.min(1, dt * 8);
    }

    // 2. Passenger Glass Elevators (cab Y & floor door animations)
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

    // 3. Moving Escalator Steps along inclined run
    const m4 = new THREE.Matrix4();
    for (const item of this.escalatorSteps) {
      const { esc, im, count, y0, y1 } = item;
      const speed = 0.16;
      const offset = ((elapsed * speed) % 1 + 1) % 1;
      for (let i = 0; i < count; i++) {
        const t = (i / count + offset) % 1;
        const py = y0 + (y1 - y0) * t + 0.04;
        const pz = esc.zStart + (esc.zEnd - esc.zStart) * t;
        m4.makeTranslation(esc.x, py, pz);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // 4. Exterior 3-Phase Indian Traffic Signals
    const redOn = trafficSignalPhase === 'EW_GREEN' || trafficSignalPhase === 'EW_YELLOW';
    const ambOn = trafficSignalPhase === 'NS_YELLOW';
    const grnOn = trafficSignalPhase === 'NS_GREEN';
    for (const s of this.signalLights) {
      s.red.material.color.setHex(redOn ? 0xff3b30 : 0x3b0d0a);
      s.amb.material.color.setHex(ambOn ? 0xffb703 : 0x3b2a00);
      s.grn.material.color.setHex(grnOn ? 0x22c55e : 0x093018);
    }
  }
}
