import * as THREE from 'three';
import { floorY } from '../zones.js';

function retargetMixamoClip(clip, targetRoot) {
  const boneNames = new Set();
  targetRoot.traverse((o) => {
    if (o.isBone || o.name) boneNames.add(o.name);
  });
  const tracks = [];
  for (const tr of clip.tracks) {
    const dot = tr.name.indexOf('.');
    if (dot < 0) continue;
    const rawNode = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot + 1);
    if (prop === 'position' && /hips/i.test(rawNode)) continue;
    const stripped = rawNode.replace(/^mixamorig:?/i, '');
    const candidates = [rawNode, stripped, `mixamorig:${stripped}`, `mixamorig${stripped}`];
    const match = candidates.find((c) => boneNames.has(c));
    if (match) {
      const cloned = tr.clone();
      cloned.name = `${match}.${prop}`;
      tracks.push(cloned);
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function normalizeCharacter(model, targetHeight = 1.72) {
  const wrap = new THREE.Group();
  wrap.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const h = Math.max(0.01, box.max.y - box.min.y);
  const scale = targetHeight / h;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(model);
  const c2 = box2.getCenter(new THREE.Vector3());
  model.position.set(-c2.x, -box2.min.y, -c2.z);

  const bones = {};
  model.traverse((o) => {
    if (o.isBone || /arm|hand|wrist|head|spine|hips|shoulder/i.test(o.name)) {
      bones[o.name] = o;
    }
  });
  return { root: wrap, model, bones };
}

function makeBadgeSprite(text, bg = '#15372ce0', fg = '#d8fa91') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 40, 20);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.95, 0.24, 1);
  sp.position.set(0, 2.02, 0);
  return sp;
}

class RiggedActor {
  constructor({ root, model, bones, mixer, actions }) {
    this.root = root;
    this.model = model;
    this.bones = bones;
    this.mixer = mixer;
    this.actions = actions;
    this.current = null;
    this.leftBag = null;
    this.rightBag = null;
    this.scannerProp = null;
    if (actions.idle) {
      actions.idle.play();
      this.current = 'idle';
    }
  }

  findBone(...names) {
    for (const n of names) {
      if (this.bones[n]) return this.bones[n];
      for (const k of Object.keys(this.bones)) {
        if (k.toLowerCase().endsWith(n.toLowerCase())) return this.bones[k];
      }
    }
    return null;
  }

  fadeTo(state, duration = 0.22) {
    const next = this.actions[state] || this.actions.idle;
    if (!next || this.current === state) return;
    const prev = this.actions[this.current];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, duration, true);
    this.current = state;
  }

  update(dt, { walking = false, pushingTrolley = false, carryingBags = 0, reaching = 0, pose = null } = {}) {
    this.fadeTo(walking ? 'walk' : 'idle');
    if (this.mixer) this.mixer.update(dt);

    const rArm = this.findBone('UpperArm.R', 'RightArm', 'mixamorigRightArm', 'mixamorig:RightArm');
    const lArm = this.findBone('UpperArm.L', 'LeftArm', 'mixamorigLeftArm', 'mixamorig:LeftArm');
    const rFore = this.findBone('LowerArm.R', 'RightForeArm', 'mixamorigRightForeArm', 'mixamorig:RightForeArm');
    const lFore = this.findBone('LowerArm.L', 'LeftForeArm', 'mixamorigLeftForeArm', 'mixamorig:LeftForeArm');
    const spine = this.findBone('Torso', 'Spine1', 'Spine', 'mixamorigSpine1');

    if (pushingTrolley) {
      if (rArm) { rArm.rotation.x = -0.78; rArm.rotation.z = 0.08; }
      if (lArm) { lArm.rotation.x = -0.78; lArm.rotation.z = -0.08; }
      if (rFore) { rFore.rotation.x = -0.35; }
      if (lFore) { lFore.rotation.x = -0.35; }
      if (spine) { spine.rotation.x = 0.08; }
    } else if (reaching > 0.01) {
      if (rArm) { rArm.rotation.x = -1.25 * reaching; rArm.rotation.y = 0.25 * reaching; }
      if (rFore) { rFore.rotation.x = -0.45 * reaching; }
    } else if (pose) {
      if (rArm && pose.rArm) rArm.rotation.set(...pose.rArm);
      if (lArm && pose.lArm) lArm.rotation.set(...pose.lArm);
      if (rFore && pose.rFore) rFore.rotation.set(...pose.rFore);
      if (lFore && pose.lFore) lFore.rotation.set(...pose.lFore);
      if (spine && pose.spine) spine.rotation.set(...pose.spine);
    }

    if (this.leftBag) this.leftBag.visible = carryingBags >= 1 && !pushingTrolley;
    if (this.rightBag) this.rightBag.visible = carryingBags >= 2 && !pushingTrolley;
  }

  getRightHandWorldPos(out = new THREE.Vector3()) {
    const hand = this.findBone('Wrist.R', 'RightHand', 'mixamorigRightHand', 'mixamorig:RightHand');
    if (hand) return hand.getWorldPosition(out);
    return this.root.getWorldPosition(out).add(new THREE.Vector3(0.25, 1.15, 0.25));
  }
}

/**
 * V6 CharacterSystem:
 * - Restores V4 Mixamo skeletal humans (shoppers + cashiers w/ scanner gun & manual scanning poses)
 * - Restores V4 tapered sleeve + watch + articulated 5-finger hands rigidly locked to trolley.glb
 * - Preserves V5 3-floor collision-checked NPC navigation + floor-scoped culling + peer floor sync
 */
export class CharacterSystem {
  constructor(scene, assetLoader, settings, physics) {
    this.scene = scene;
    this.loader = assetLoader;
    this.settings = settings;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'CharacterSystem';
    this.scene.add(this.group);

    this.playerActor = null;
    this.playerTrolley = null;
    this.trolleyWheels = [];
    this.firstPersonHands = null;
    this.cashiers = [];
    this.staff = [];
    this.npcs = [];
    this.peerActors = new Map();
    this.mixamoClips = null;
    this.bagProto = null;
    this.scannerProto = null;
    this.wheelSpin = 0;
    this.ready = false;
  }

  async createActor(url, { height = 1.72, uniformTint = null, badgeText = null, attachBags = false } = {}) {
    const { scene, animations } = await this.loader.instantiateGLB(url, { skinned: true });
    if (uniformTint) {
      scene.traverse((o) => {
        if (o.isMesh && /shirt|torso|body|top|cloth/i.test(o.name)) {
          o.material = o.material.clone();
          o.material.color.set(uniformTint);
        }
      });
    }
    const { root, model, bones } = normalizeCharacter(scene, height);
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};

    if (animations.length) {
      for (const clip of animations) {
        const n = clip.name.toLowerCase();
        if (n.includes('idle')) actions.idle = mixer.clipAction(clip);
        else if (n.includes('walk')) actions.walk = mixer.clipAction(clip);
        else if (n.includes('run')) actions.run = mixer.clipAction(clip);
      }
    } else if (this.mixamoClips) {
      for (const [k, srcClip] of Object.entries(this.mixamoClips)) {
        const ret = retargetMixamoClip(srcClip, model);
        if (ret.tracks.length) actions[k] = mixer.clipAction(ret);
      }
    }
    if (!actions.idle && animations[0]) actions.idle = mixer.clipAction(animations[0]);
    if (!actions.walk) actions.walk = actions.idle;

    const actor = new RiggedActor({ root, model, bones, mixer, actions });
    if (badgeText) root.add(makeBadgeSprite(badgeText));
    if (attachBags && this.bagProto) {
      const rHand = actor.findBone('Wrist.R', 'RightHand', 'mixamorigRightHand');
      const lHand = actor.findBone('Wrist.L', 'LeftHand', 'mixamorigLeftHand');
      if (lHand) {
        const bL = this.bagProto.clone();
        bL.scale.setScalar(1.8);
        bL.position.set(0, -0.35, 0);
        bL.visible = false;
        lHand.add(bL);
        actor.leftBag = bL;
      }
      if (rHand) {
        const bR = this.bagProto.clone();
        bR.scale.setScalar(1.8);
        bR.position.set(0, -0.35, 0);
        bR.visible = false;
        rHand.add(bR);
        actor.rightBag = bR;
      }
    }
    return actor;
  }

  buildFirstPersonHands() {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#c48d68', roughness: 0.58, metalness: 0.02 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1b222a', roughness: 0.78, metalness: 0.04 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#bfc6cc', roughness: 0.22, metalness: 0.92 });

    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      const start = new THREE.Vector3(side * 0.56, 1.44, 2.15);
      const end = new THREE.Vector3(side * 0.24, 1.04, 0.54);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, len, 16), sleeveMat);
      sleeve.position.copy(start).addScaledVector(dir, 0.5);
      sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      arm.add(sleeve);

      if (side === -1) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 18), metalMat);
        watch.position.copy(start).addScaledVector(dir, 0.93);
        watch.quaternion.copy(sleeve.quaternion);
        arm.add(watch);
      }

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.042, 0.082), skinMat);
      palm.position.set(side * 0.23, 1.03, 0.51);
      palm.rotation.y = side * -0.08;
      arm.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 4, 8), skinMat);
      thumb.position.set(side * 0.185, 1.045, 0.50);
      thumb.rotation.z = side * 1.1;
      arm.add(thumb);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 8), skinMat);
        finger.position.set(side * (0.20 + f * 0.018), 1.035, 0.47);
        finger.rotation.x = 1.15;
        arm.add(finger);
      }
      g.add(arm);
    }
    return g;
  }

  async init() {
    try {
      const soldier = await this.loader.loadGLTF('/assets/characters/Soldier.glb');
      this.mixamoClips = {};
      for (const c of soldier.animations) {
        if (c.name === 'Idle') this.mixamoClips.idle = c;
        if (c.name === 'Walk') this.mixamoClips.walk = c;
        if (c.name === 'Run') this.mixamoClips.run = c;
      }
    } catch {}

    try {
      this.bagProto = (await this.loader.instantiateGLB('/assets/models/shopping_bag.glb')).scene;
      this.scannerProto = (await this.loader.instantiateGLB('/assets/models/scanner_gun.glb')).scene;
      this.playerTrolley = (await this.loader.instantiateGLB('/assets/models/trolley.glb')).scene;
      this.playerTrolley.visible = false;
      this.playerTrolley.traverse((o) => {
        if (o.isMesh && /wheel|caster/i.test(o.name)) this.trolleyWheels.push(o);
      });
      this.group.add(this.playerTrolley);
    } catch {}

    try {
      this.playerActor = await this.createActor('/assets/characters/casual-man.glb', { height: 1.74, attachBags: true });
      this.playerActor.root.visible = false;
      this.group.add(this.playerActor.root);
    } catch {}

    this.firstPersonHands = this.buildFirstPersonHands();
    this.firstPersonHands.visible = false;
    this.group.add(this.firstPersonHands);

    // 3 Floor-1 HyperMart Cashiers (with scanner gun on Lane 1)
    const cashierUrls = ['/assets/characters/formal-woman.glb', '/assets/characters/casual-woman.glb', '/assets/characters/worker-man.glb'];
    for (let i = 0; i < 3; i++) {
      try {
        const c = await this.createActor(cashierUrls[i], { height: 1.66, uniformTint: '#1a2f4d' });
        c.root.position.set(6 + i * 4, 0, 18.65);
        c.root.rotation.y = Math.PI;
        if (i === 0 && this.scannerProto) {
          const lHand = c.findBone('Wrist.L', 'LeftHand');
          const gun = this.scannerProto.clone();
          gun.scale.setScalar(1.4);
          if (lHand) {
            gun.position.set(0, 0.04, 0.05);
            lHand.add(gun);
          }
          c.scannerProp = gun;
        }
        this.group.add(c.root);
        this.cashiers.push(c);
      } catch {}
    }

    // Floor 3 Dakshin Food Court Counter Staff & CinePlex Box-Office Attendant
    const staffConfigs = [
      { url: '/assets/characters/worker-man.glb', x: 18.2, y: floorY(3), z: -5.0, ry: -Math.PI / 2, tint: '#8c2d19' },
      { url: '/assets/characters/formal-woman.glb', x: 18.2, y: floorY(3), z: -2.0, ry: -Math.PI / 2, tint: '#8c2d19' },
      { url: '/assets/characters/casual-woman.glb', x: 14.5, y: floorY(3), z: 6.2, ry: Math.PI, tint: '#4a154b' },
    ];
    for (const sc of staffConfigs) {
      try {
        const st = await this.createActor(sc.url, { height: 1.68, uniformTint: sc.tint });
        st.root.position.set(sc.x, sc.y, sc.z);
        st.root.rotation.y = sc.ry;
        this.group.add(st.root);
        this.staff.push(st);
      } catch {}
    }

    // Collision-safe multi-floor Indian shoppers (Floor 1, Floor 2 Fashion, Floor 3 Tech/Food/Cinema)
    const wpByFloor = {
      1: [[-8, -8], [8, -8], [8, 0], [-8, 0], [-8, 8], [8, 8], [0, -14.2], [0, 13.5]],
      2: [[-11.5, -14], [11.5, -14], [11.5, 11], [-11.5, 11], [-11.5, 0], [11.5, 0]],
      3: [[-11.5, -14], [11.5, -14], [11.5, 4], [11.5, -10], [-11.5, 6]],
    };
    const npcPool = [
      { url: '/assets/characters/casual-woman.glb', fl: 1, tint: '#b8324f', hasTrolley: false },
      { url: '/assets/characters/business-man.glb', fl: 1, tint: '#2b4a62', hasTrolley: true },
      { url: '/assets/characters/hoodie.glb', fl: 1, tint: '#d97706', hasTrolley: false },
      { url: '/assets/characters/worker-man.glb', fl: 1, tint: '#1e5b3a', hasTrolley: false },
      { url: '/assets/characters/formal-woman.glb', fl: 2, tint: '#9d174d', hasTrolley: false },
      { url: '/assets/characters/casual-man.glb', fl: 2, tint: '#1d4ed8', hasTrolley: false },
      { url: '/assets/characters/casual-woman.glb', fl: 3, tint: '#7c3aed', hasTrolley: false },
      { url: '/assets/characters/business-man.glb', fl: 3, tint: '#0f766e', hasTrolley: false },
    ];
    for (const [i, cfg] of npcPool.entries()) {
      try {
        const wps = wpByFloor[cfg.fl];
        const s = wps[i % wps.length];
        const t = wps[(i + 1) % wps.length];
        const actor = await this.createActor(cfg.url, { height: 1.72, uniformTint: cfg.tint });
        let trolley = null;
        if (cfg.hasTrolley && this.playerTrolley) {
          trolley = this.playerTrolley.clone();
          trolley.visible = true;
          trolley.position.set(0, 0, -0.95);
          actor.root.add(trolley);
        }
        actor.root.position.set(s[0], floorY(cfg.fl), s[1]);
        this.group.add(actor.root);
        this.npcs.push({
          actor,
          floor: cfg.fl,
          waypoints: wps,
          wpIdx: (i + 1) % wps.length,
          tx: t[0],
          tz: t[1],
          speed: 1.05 + (i % 3) * 0.15,
          hasTrolley: cfg.hasTrolley,
          pauseTimer: 0,
        });
      } catch {}
    }

    this.ready = true;
    return this;
  }

  async syncPeers(peers = []) {
    if (!this.ready) return;
    const activeIds = new Set(peers.map((p) => p.id));
    for (const [id, entry] of this.peerActors) {
      if (!activeIds.has(id)) {
        this.group.remove(entry.actor.root);
        this.peerActors.delete(id);
      }
    }
    const peerPool = ['/assets/characters/casual-woman.glb', '/assets/characters/business-man.glb', '/assets/characters/casual-man.glb', '/assets/characters/hoodie.glb'];
    for (const peer of peers) {
      let entry = this.peerActors.get(peer.id);
      if (!entry) {
        const idx = peer.id.charCodeAt(0) % peerPool.length;
        const actor = await this.createActor(peerPool[idx], { height: 1.72, badgeText: 'Customer • Live', attachBags: true });
        let trolley = null;
        if (this.playerTrolley) {
          trolley = this.playerTrolley.clone();
          trolley.position.set(0, 0, -1.05);
          trolley.visible = false;
          actor.root.add(trolley);
        }
        this.group.add(actor.root);
        entry = { actor, trolley, targetPos: new THREE.Vector3(peer.x, floorY(peer.floor || 1), peer.z), targetYaw: peer.yaw || 0 };
        this.peerActors.set(peer.id, entry);
      }
      entry.targetPos.set(peer.x, floorY(peer.floor || 1), peer.z);
      entry.targetYaw = peer.yaw || 0;
      entry.walking = !!peer.walking;
      entry.hasTrolley = !!peer.trolley;
    }
  }

  update(dt, timeSec, world, detailLevel = 2) {
    if (!this.ready) return;
    const { pos, mode, hasTrolley, bags, isMoving, scan, linearSpeed } = world;
    const fx = -Math.sin(pos.yaw), fz = -Math.cos(pos.yaw);

    if (this.playerTrolley) {
      this.playerTrolley.visible = !!hasTrolley;
      if (hasTrolley) {
        this.playerTrolley.position.set(pos.x + fx * 1.12, pos.y, pos.z + fz * 1.12);
        this.playerTrolley.rotation.y = pos.yaw;
        this.wheelSpin -= ((linearSpeed || 0) * dt) / 0.06;
        for (const w of this.trolleyWheels) w.rotation.x = this.wheelSpin;
      }
    }

    if (this.firstPersonHands) {
      this.firstPersonHands.visible = mode === 'first' && !!hasTrolley;
      if (this.firstPersonHands.visible) {
        this.firstPersonHands.position.set(pos.x + fx * 1.12, pos.y, pos.z + fz * 1.12);
        this.firstPersonHands.rotation.y = pos.yaw;
      }
    }

    if (this.playerActor) {
      this.playerActor.root.visible = mode === 'third';
      this.playerActor.root.position.set(pos.x, pos.y, pos.z);
      this.playerActor.root.rotation.y = pos.yaw + Math.PI;
      this.playerActor.update(dt, {
        walking: !!isMoving,
        pushingTrolley: !!hasTrolley,
        carryingBags: bags || 0,
      });
    }

    // Cashier animation state machine (Lane 1 responds cleanly to active checkout scan!)
    for (let i = 0; i < this.cashiers.length; i++) {
      const c = this.cashiers[i];
      let pose = null;
      if (i === 0 && scan) {
        const t = Math.min(1, (performance.now() - scan.start) / scan.duration);
        if (t < 0.35) {
          const u = t / 0.35;
          pose = { rArm: [-0.95 * u, 0.35 * u, 0.15], rFore: [-0.4 * u, 0, 0], lArm: [-0.55, -0.2, 0], lFore: [-0.5, 0, 0] };
        } else if (t < 0.72) {
          const u = (t - 0.35) / 0.37;
          const bob = Math.sin(u * Math.PI) * 0.15;
          pose = { rArm: [-1.05, 0.15 - u * 0.25, 0.1], rFore: [-0.65 - bob, 0, 0], lArm: [-0.85, -0.25, -0.1], lFore: [-0.75, 0, 0] };
        } else {
          const u = (t - 0.72) / 0.28;
          pose = { rArm: [-0.90, -0.55 * u, -0.15 * u], rFore: [-0.45 * (1 - u * 0.5), 0, 0], lArm: [-0.4, 0, 0], lFore: [-0.3, 0, 0] };
        }
      }
      c.update(dt, { walking: false, pose });
    }

    for (const st of this.staff) st.update(dt, { walking: false });

    const maxNpc = detailLevel === 0 ? 3 : detailLevel === 1 ? 5 : this.npcs.length;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.actor.root.visible = i < maxNpc && (detailLevel > 0 || npc.floor === pos.floor);
      if (!npc.actor.root.visible) continue;

      if (npc.pauseTimer > 0) {
        npc.pauseTimer -= dt;
        npc.actor.update(dt, { walking: false, pushingTrolley: npc.hasTrolley });
        continue;
      }

      const dx = npc.tx - npc.actor.root.position.x;
      const dz = npc.tz - npc.actor.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.65) {
        npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
        const nwp = npc.waypoints[npc.wpIdx];
        npc.tx = nwp[0];
        npc.tz = nwp[1];
        npc.pauseTimer = 0.7;
        continue;
      }

      const vx = (dx / dist) * npc.speed * dt;
      const vz = (dz / dist) * npc.speed * dt;
      const nx = npc.actor.root.position.x + vx;
      const nz = npc.actor.root.position.z + vz;
      if (!this.physics || !this.physics.blocked(nx, nz, 0.36, npc.floor, false)) {
        npc.actor.root.position.x = nx;
        npc.actor.root.position.z = nz;
      } else {
        npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
        const alt = npc.waypoints[npc.wpIdx];
        npc.tx = alt[0];
        npc.tz = alt[1];
      }
      npc.actor.root.rotation.y = Math.atan2(dx, dz);
      npc.actor.update(dt, { walking: true, pushingTrolley: npc.hasTrolley });
    }

    for (const entry of this.peerActors.values()) {
      entry.actor.root.position.lerp(entry.targetPos, Math.min(1, dt * 8));
      entry.actor.root.rotation.y = entry.targetYaw + Math.PI;
      if (entry.trolley) entry.trolley.visible = entry.hasTrolley;
      entry.actor.update(dt, { walking: entry.walking, pushingTrolley: entry.hasTrolley });
    }
  }
}
