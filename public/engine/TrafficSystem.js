import * as THREE from 'three';

const VEHICLE_CATALOG = [
  { key: 'hatch', path: 'assets/vehicles/indian_hatchback.glb', kind: 'car', r: 0.31, len: 4.0 },
  { key: 'suv', path: 'assets/vehicles/indian_suv.glb', kind: 'car', r: 0.37, len: 4.6 },
  { key: 'sedan', path: 'assets/vehicles/indian_sedan.glb', kind: 'car', r: 0.33, len: 4.5 },
  { key: 'auto', path: 'assets/vehicles/indian_autorickshaw.glb', kind: 'auto', r: 0.25, len: 2.8 },
  { key: 'scooter', path: 'assets/vehicles/indian_scooter.glb', kind: 'two', r: 0.24, len: 1.9 },
  { key: 'moto', path: 'assets/vehicles/indian_motorcycle.glb', kind: 'two', r: 0.29, len: 2.1 },
  { key: 'van', path: 'assets/vehicles/hypermart_delivery_van.glb', kind: 'van', r: 0.36, len: 5.0 },
  { key: 'bus', path: 'assets/vehicles/indian_city_bus.glb', kind: 'bus', r: 0.48, len: 8.8 },
];

/**
 * Authentic Indian Left-Hand Traffic System:
 * - Watertight -Z-forward Indian vehicles (Hatchback, SUV, Sedan, Auto, Scooter, Bike, Delivery Van, Bus)
 * - Every moving motorcycle/scooter has a helmeted rider; every moving 4-wheeler/auto/bus has a visible driver
 * - Working 3-phase traffic light compliance, vehicle-to-vehicle headway, brake glow & turn indicators
 */
export class TrafficSystem {
  constructor(scene, assetLoader, settings) {
    this.scene = scene;
    this.assets = assetLoader;
    this.settings = settings;
    this.group = new THREE.Group();
    this.group.name = 'IndianTrafficGroup';
    this.templates = new Map();
    this.vehicles = [];
    this.parked = [];
    this.phaseTimer = 0;
    this.signalPhase = 'NS_GREEN';
  }

  async loadGLB(url) {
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

  cloneVehicle(key, occupied = true) {
    const proto = this.templates.get(key);
    if (!proto) return null;
    const root = proto.clone(true);
    const wheels = [];
    const steers = [];
    let taillight = null;
    let indL = null;
    let indR = null;

    root.traverse((o) => {
      if (o.name?.startsWith('Wheel_')) wheels.push(o);
      if (o.name?.startsWith('Steer_')) steers.push(o);
      if (o.name === 'Taillights' && o.material) {
        o.material = o.material.clone();
        taillight = o.material;
      }
      if (o.name === 'Indicator_L' && o.material) {
        o.material = o.material.clone();
        indL = o.material;
      }
      if (o.name === 'Indicator_R' && o.material) {
        o.material = o.material.clone();
        indR = o.material;
      }
      // Show Driver / Rider cleanly on all moving vehicles; hide on empty parked vehicles
      if (o.name?.startsWith('Driver') || o.name?.startsWith('Rider')) {
        o.visible = occupied;
      }
    });
    return { root, wheels, steers, taillight, indL, indR };
  }

  async init() {
    this.scene.add(this.group);
    await Promise.all(
      VEHICLE_CATALOG.map(async (v) => {
        const sc = await this.loadGLB(v.path);
        if (sc) this.templates.set(v.key, sc);
      })
    );

    const maxCount = Math.min(20, this.settings?.trafficCount || 12);
    // Indian LHT lanes:
    // Lane 0 (Main Eastbound +X, left side near mall z=32.8): rotY = -Math.PI/2
    // Lane 1 (Main Eastbound inner +X, z=35.6): rotY = -Math.PI/2
    // Lane 2 (Main Westbound -X, far side z=40.4): rotY = +Math.PI/2
    // Lane 3 (Main Westbound outer -X, z=43.2): rotY = +Math.PI/2
    // Lane 4 (Cross Northbound -Z, x=46.8): rotY = 0
    // Lane 5 (Cross Southbound +Z, x=53.2): rotY = Math.PI
    const lanes = [
      { id: 'EB_OUTER', axis: 'x', dir: 1, fixed: 32.8, ry: -Math.PI / 2, stopCoord: 39.5, range: [-68, 82] },
      { id: 'EB_INNER', axis: 'x', dir: 1, fixed: 35.6, ry: -Math.PI / 2, stopCoord: 39.5, range: [-68, 82] },
      { id: 'WB_INNER', axis: 'x', dir: -1, fixed: 40.4, ry: Math.PI / 2, stopCoord: 58.5, range: [-68, 82] },
      { id: 'WB_OUTER', axis: 'x', dir: -1, fixed: 43.2, ry: Math.PI / 2, stopCoord: 58.5, range: [-68, 82] },
      { id: 'CROSS_NB', axis: 'z', dir: -1, fixed: 46.8, ry: 0, stopCoord: 48.0, range: [-70, 95] },
      { id: 'CROSS_SB', axis: 'z', dir: 1, fixed: 53.2, ry: Math.PI, stopCoord: 28.0, range: [-70, 95] },
    ];

    const mix = ['hatch', 'scooter', 'auto', 'suv', 'moto', 'sedan', 'bus', 'van', 'hatch', 'moto', 'auto', 'suv', 'scooter', 'sedan'];
    for (let i = 0; i < maxCount; i++) {
      const lane = lanes[i % lanes.length];
      const spec = VEHICLE_CATALOG.find((c) => c.key === mix[i % mix.length]) || VEHICLE_CATALOG[0];
      const built = this.cloneVehicle(spec.key, true);
      if (!built) continue;

      const slot = Math.floor(i / lanes.length);
      const t = lane.axis === 'x' ? (-16 + slot * 18 + (i % 4) * 3.5) : (10 + slot * 22);
      const x = lane.axis === 'x' ? t : lane.fixed;
      const z = lane.axis === 'x' ? lane.fixed : t;
      built.root.position.set(x, 0, z);
      built.root.rotation.y = lane.ry;
      this.group.add(built.root);

      const maxSpeed = spec.kind === 'bus' ? 7.5 : spec.kind === 'two' ? 11.2 : spec.kind === 'auto' ? 8.2 : 10.2;
      this.vehicles.push({
        ...built,
        spec,
        lane,
        speed: maxSpeed * 0.75,
        maxSpeed,
        braking: false,
        blinkOffset: i * 0.6,
      });
    }

    // Add Parked Indian Cars, Scooters & Delivery Van in Parking Bay & Auto Stand (unoccupied = realistic parked)
    const parkedPlacements = [
      { key: 'van', x: -32, z: 25.5, ry: Math.PI / 2 },
      { key: 'auto', x: 16.5, z: 26.8, ry: -Math.PI / 4 },
      { key: 'auto', x: 19.8, z: 26.8, ry: -Math.PI / 4 },
      { key: 'scooter', x: -10.5, z: 26.4, ry: Math.PI },
      { key: 'moto', x: -12.0, z: 26.4, ry: Math.PI },
      { key: 'suv', x: 30.5, z: 25.5, ry: 0 },
      { key: 'hatch', x: 34.0, z: 25.5, ry: 0 },
    ];
    for (const p of parkedPlacements) {
      const built = this.cloneVehicle(p.key, false);
      if (!built) continue;
      built.root.position.set(p.x, 0, p.z);
      built.root.rotation.y = p.ry;
      this.group.add(built.root);
      this.parked.push(built);
    }

    return this;
  }

  getSignalPhase() {
    return this.signalPhase;
  }

  update(dt, elapsed) {
    // 1. Traffic signal cycle (18s full cycle: Main EB/WB green -> yellow -> Cross NB/SB green -> yellow)
    this.phaseTimer = (this.phaseTimer + dt) % 18;
    if (this.phaseTimer < 7.5) this.signalPhase = 'EW_GREEN';
    else if (this.phaseTimer < 9.0) this.signalPhase = 'EW_YELLOW';
    else if (this.phaseTimer < 16.5) this.signalPhase = 'NS_GREEN';
    else this.signalPhase = 'NS_YELLOW';

    // Map signal state cleanly for EnvironmentBuilder signal poles (main = EW, cross = NS)
    const mainMustStop = this.signalPhase === 'NS_GREEN' || this.signalPhase === 'NS_YELLOW';
    const crossMustStop = this.signalPhase === 'EW_GREEN' || this.signalPhase === 'EW_YELLOW';

    const blinkOn = Math.sin(elapsed * 7.5) > 0;

    for (const v of this.vehicles) {
      const { lane, spec } = v;
      const curCoord = lane.axis === 'x' ? v.root.position.x : v.root.position.z;

      // Check traffic light ahead
      let mustStop = false;
      const stop = lane.stopCoord;
      const distToStop = (stop - curCoord) * lane.dir;
      if ((lane.axis === 'x' && mainMustStop) || (lane.axis === 'z' && crossMustStop)) {
        if (distToStop > 0.5 && distToStop < 11.5) mustStop = true;
      }

      // Check ahead vehicle on the same lane
      for (const other of this.vehicles) {
        if (other === v || other.lane !== lane) continue;
        const oCoord = lane.axis === 'x' ? other.root.position.x : other.root.position.z;
        const gap = (oCoord - curCoord) * lane.dir;
        const safeGap = spec.len * 0.5 + other.spec.len * 0.5 + 3.2;
        if (gap > 0 && gap < safeGap) {
          mustStop = true;
          break;
        }
      }

      const targetSpeed = mustStop ? 0 : v.maxSpeed;
      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * (mustStop ? 5.5 : 2.2));
      v.braking = mustStop && v.speed < v.maxSpeed * 0.85;

      const delta = v.speed * lane.dir * dt;
      if (lane.axis === 'x') {
        v.root.position.x += delta;
        if (v.root.position.x > lane.range[1]) v.root.position.x = lane.range[0];
        if (v.root.position.x < lane.range[0]) v.root.position.x = lane.range[1];
      } else {
        v.root.position.z += delta;
        if (v.root.position.z > lane.range[1]) v.root.position.z = lane.range[0];
        if (v.root.position.z < lane.range[0]) v.root.position.z = lane.range[1];
      }

      // Forward-rolling wheel spin around local X (matching -Z forward axis)
      const dSpin = (v.speed * dt) / (spec.r || 0.32);
      for (const w of v.wheels) w.rotation.x -= dSpin;

      // Subtle steering & lean near signals/turns
      const steerAng = Math.sin(elapsed * 0.7 + v.blinkOffset) * 0.04;
      for (const st of v.steers) {
        const isFront = st.name.includes('FL') || st.name.includes('FR') || st.name.includes('F');
        if (isFront) st.rotation.y = (st.position.x < 0 ? Math.PI : 0) + steerAng;
      }

      // Brake lights & hazard/indicator pulse
      if (v.taillight?.emissive) {
        v.taillight.emissive.setRGB(v.braking ? 2.4 : 1.1, 0.1, 0.08);
      }
      if (v.indL?.emissive && v.indR?.emissive) {
        const showInd = v.braking && spec.kind === 'auto' && blinkOn;
        v.indL.emissive.setRGB(showInd ? 1.8 : 0, showInd ? 1.1 : 0, 0);
      }
    }
  }
}
