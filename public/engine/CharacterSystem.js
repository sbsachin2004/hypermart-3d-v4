import * as THREE from 'three';
import { floorY } from '../zones.js';

const OUTFITS = [
  { shirt: '#d9483b', pants: '#23324a', skin: '#b97c52', label: 'Shopper' },
  { shirt: '#2b6cb0', pants: '#1f2937', skin: '#9f6542', label: 'Shopper' },
  { shirt: '#eab308', pants: '#4a2511', skin: '#c98e63', label: 'Kurta' },
  { shirt: '#be185d', pants: '#1e1b4b', skin: '#ae724a', label: 'Saree/Ethnic' },
  { shirt: '#0d9488', pants: '#1f2937', skin: '#b47850', label: 'Shopper' },
  { shirt: '#7c3aed', pants: '#292524', skin: '#9d623f', label: 'Shopper' },
];

function createStylizedHuman(outfit, isStaff = false) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: outfit.skin, roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: isStaff ? '#0e523a' : outfit.shirt, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isStaff ? '#141a24' : outfit.pants, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#141316', roughness: 0.65 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.22), shirtMat);
  torso.position.y = 1.15;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  head.position.y = 1.60;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.y = 1.61;
  g.add(head, hair);

  const armGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.50, 8);
  const legGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.78, 8);

  const lArm = new THREE.Group();
  lArm.position.set(-0.24, 1.38, 0);
  const lArmMesh = new THREE.Mesh(armGeo, shirtMat);
  lArmMesh.position.y = -0.24;
  lArm.add(lArmMesh);

  const rArm = new THREE.Group();
  rArm.position.set(0.24, 1.38, 0);
  const rArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rArmMesh.position.y = -0.24;
  rArm.add(rArmMesh);

  const lLeg = new THREE.Group();
  lLeg.position.set(-0.10, 0.84, 0);
  const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
  lLegMesh.position.y = -0.40;
  lLeg.add(lLegMesh);

  const rLeg = new THREE.Group();
  rLeg.position.set(0.10, 0.84, 0);
  const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rLegMesh.position.y = -0.40;
  rLeg.add(rLegMesh);

  g.add(lArm, rArm, lLeg, rLeg);
  return { root: g, lArm, rArm, lLeg, rLeg };
}

/**
 * First-person hands + rigidly locked trolley handlebar + collision-safe 3-floor Indian NPCs & cashiers.
 */
export class CharacterSystem {
  constructor(scene, assetLoader, settings, physics) {
    this.scene = scene;
    this.assets = assetLoader;
    this.settings = settings;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'CharactersAndTrolleyGroup';

    this.playerRig = new THREE.Group();
    this.trolleyRig = new THREE.Group();
    this.handLeft = null;
    this.handRight = null;
    this.trolleyWheels = [];
    this.npcs = [];
    this.cashiers = [];
    this.peers = new Map();
    this.wheelSpin = 0;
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

  async init() {
    this.scene.add(this.group);
    this.group.add(this.playerRig);

    // 1. Build rigid jitter-free first-person forearms/hands + trolley
    this.buildFirstPersonHandsAndTrolley();

    // 2. Build 3 uniformed HyperMart Cashiers behind checkouts
    for (const cx of [6.2, 10.4, 14.6]) {
      const c = createStylizedHuman(OUTFITS[0], true);
      c.root.position.set(cx + 0.85, 0, 16.4);
      c.root.rotation.y = -Math.PI / 2;
      this.group.add(c.root);
      this.cashiers.push(c);
    }

    // 3. Build Floor-1, Floor-2 & Floor-3 collision-checked walking Indian shoppers
    const count = Math.min(14, this.settings?.npcCount || 8);
    const waypointsByFloor = {
      1: [
        [-8, -8], [8, -8], [8, 0], [-8, 0], [-8, 8], [8, 8], [0, -14.5], [0, 13.5],
      ],
      2: [
        [-12, -16], [12, -16], [12, 12], [-12, 12], [-12, 0], [12, 0],
      ],
      3: [
        [-12, -16], [12, -16], [11.5, 4], [11.5, -10], [-12, 6],
      ],
    };

    for (let i = 0; i < count; i++) {
      const fl = i < Math.ceil(count * 0.5) ? 1 : i < Math.ceil(count * 0.8) ? 2 : 3;
      const wps = waypointsByFloor[fl];
      const start = wps[i % wps.length];
      const target = wps[(i + 1) % wps.length];
      const actor = createStylizedHuman(OUTFITS[i % OUTFITS.length], false);
      actor.root.position.set(start[0], floorY(fl), start[1]);
      this.group.add(actor.root);
      this.npcs.push({
        ...actor,
        floor: fl,
        waypoints: wps,
        wpIdx: (i + 1) % wps.length,
        tx: target[0],
        tz: target[1],
        speed: 1.35 + (i % 3) * 0.25,
        phase: i * 1.4,
        pauseTimer: 0,
      });
    }

    return this;
  }

  async buildFirstPersonHandsAndTrolley() {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#b47850', roughness: 0.62 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1b355c', roughness: 0.72 });

    const mkArm = (sx) => {
      const arm = new THREE.Group();
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.42, 10), skinMat);
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, 0, -0.21);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.22, 10), sleeveMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(0, 0, -0.02);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), skinMat);
      hand.scale.set(0.95, 0.75, 1.35);
      hand.position.set(0, 0, -0.43);
      arm.add(sleeve, forearm, hand);
      arm.position.set(sx * 0.28, 1.06, -0.15);
      arm.rotation.x = -0.26;
      return arm;
    };

    this.handLeft = mkArm(-1);
    this.handRight = mkArm(1);
    this.playerRig.add(this.handLeft, this.handRight);

    // Sleek steel shopping trolley mounted rigidly in front of hands
    const glb = await this.loadGLB('assets/models/trolley.glb');
    if (glb) {
      const box = new THREE.Box3().setFromObject(glb);
      const size = box.getSize(new THREE.Vector3());
      const scale = 0.92 / Math.max(0.5, size.z || 1);
      glb.scale.setScalar(scale);
      glb.position.set(0, -box.min.y * scale, -1.06);
      this.trolleyRig.add(glb);
    } else {
      const chrome = new THREE.MeshStandardMaterial({ color: '#d4dce6', metalness: 0.85, roughness: 0.22 });
      const redHandle = new THREE.MeshStandardMaterial({ color: '#c92a2a', roughness: 0.4 });
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.82), chrome);
      basket.position.set(0, 0.62, -1.02);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), redHandle);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.94, -0.58);
      this.trolleyRig.add(basket, bar);
    }
    // Always add visible crossbar handle + 4 spinning caster wheels aligned directly to grip points
    const handleMat = new THREE.MeshStandardMaterial({ color: '#d63333', roughness: 0.35 });
    const gripBar = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.62, 10), handleMat);
    gripBar.rotation.z = Math.PI / 2;
    gripBar.position.set(0, 0.94, -0.58);
    this.trolleyRig.add(gripBar);

    const wGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.035, 10);
    wGeo.rotateZ(Math.PI / 2);
    const wMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.8 });
    for (const [wx, wz] of [[-0.25, -0.66], [0.25, -0.66], [-0.25, -1.36], [0.25, -1.36]]) {
      const w = new THREE.Mesh(wGeo, wMat);
      w.position.set(wx, 0.055, wz);
      this.trolleyRig.add(w);
      this.trolleyWheels.push(w);
    }

    this.playerRig.add(this.trolleyRig);
  }

  /**
   * Synchronizes rigid first-person hands & trolley directly to player position & yaw (zero jitter).
   */
  syncPlayerRig(pos, yaw, hasTrolley, speed, dt) {
    this.playerRig.position.set(pos.x, pos.y, pos.z);
    this.playerRig.rotation.y = yaw;

    this.trolleyRig.visible = !!hasTrolley;
    this.handLeft.visible = !!hasTrolley;
    this.handRight.visible = !!hasTrolley;

    if (hasTrolley) {
      // Zero vibration: keep hands locked cleanly onto trolley handle grip (-0.58m), subtle wheel spin only
      this.handLeft.position.set(-0.27, 1.04, -0.15);
      this.handRight.position.set(0.27, 1.04, -0.15);
      const bob = Math.min(0.008, Math.abs(speed) * 0.0015) * Math.sin(performance.now() * 0.01);
      this.trolleyRig.position.y = bob;
      this.wheelSpin -= (speed * dt) / 0.055;
      for (const w of this.trolleyWheels) w.rotation.x = this.wheelSpin;
    }
  }

  syncPeers(peers = [], activeFloor = 1) {
    const keep = new Set();
    for (const p of peers) {
      keep.add(p.id);
      let entry = this.peers.get(p.id);
      if (!entry) {
        entry = createStylizedHuman(OUTFITS[Math.abs(String(p.id).charCodeAt(0) || 1) % OUTFITS.length], false);
        this.group.add(entry.root);
        this.peers.set(p.id, entry);
      }
      entry.root.position.set(p.x || 0, floorY(p.floor || 1), p.z || 0);
      entry.root.rotation.y = p.yaw || 0;
      entry.root.visible = (p.floor || 1) === activeFloor || true;
    }
    for (const [id, entry] of this.peers.entries()) {
      if (!keep.has(id)) {
        this.group.remove(entry.root);
        this.peers.delete(id);
      }
    }
  }

  update(dt, elapsed, activeFloor = 1) {
    // 1. Idle cashier checkout hand sway
    for (const [idx, c] of this.cashiers.entries()) {
      c.rArm.rotation.x = -0.5 + Math.sin(elapsed * 2.2 + idx) * 0.18;
      c.lArm.rotation.x = -0.35 + Math.cos(elapsed * 1.8 + idx) * 0.12;
    }

    // 2. Collision-safe floor-aware walking Indian NPCs
    for (const n of this.npcs) {
      // Visibility cull non-active floor NPCs on Eco preset
      n.root.visible = this.settings?.detail === 0 ? n.floor === activeFloor : true;
      if (!n.root.visible) continue;

      if (n.pauseTimer > 0) {
        n.pauseTimer -= dt;
        n.lLeg.rotation.x *= 0.85;
        n.rLeg.rotation.x *= 0.85;
        n.lArm.rotation.x *= 0.85;
        n.rArm.rotation.x *= 0.85;
        continue;
      }

      const dx = n.tx - n.root.position.x;
      const dz = n.tz - n.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.65) {
        n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
        const nextWp = n.waypoints[n.wpIdx];
        n.tx = nextWp[0];
        n.tz = nextWp[1];
        n.pauseTimer = 0.8;
        continue;
      }

      const vx = (dx / dist) * n.speed * dt;
      const vz = (dz / dist) * n.speed * dt;
      const nx = n.root.position.x + vx;
      const nz = n.root.position.z + vz;

      // Never pass through shelves, walls, plants, or elevator shafts
      if (!this.physics || !this.physics.blocked(nx, nz, 0.36, n.floor, false)) {
        n.root.position.x = nx;
        n.root.position.z = nz;
      } else {
        // Advance cleanly to alternate waypoint if temporarily obstructed
        n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
        const alt = n.waypoints[n.wpIdx];
        n.tx = alt[0];
        n.tz = alt[1];
      }

      const targetYaw = Math.atan2(dx, dz);
      n.root.rotation.y = targetYaw;

      n.phase += dt * n.speed * 4.5;
      const swing = Math.sin(n.phase) * 0.52;
      n.lLeg.rotation.x = swing;
      n.rLeg.rotation.x = -swing;
      n.lArm.rotation.x = -swing * 0.7;
      n.rArm.rotation.x = swing * 0.7;
    }
  }
}
