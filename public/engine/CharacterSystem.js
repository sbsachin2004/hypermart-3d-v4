import * as THREE from 'three';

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
    // Skip root position track so different character scales stay grounded on Y=0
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

export class CharacterSystem {
  constructor(scene, assetLoader) {
    this.scene = scene;
    this.loader = assetLoader;
    this.group = new THREE.Group();
    this.group.name = 'CharacterSystem';
    this.scene.add(this.group);

    this.playerActor = null;
    this.playerTrolley = null;
    this.firstPersonHands = null;
    this.cashiers = [];
    this.npcs = [];
    this.peerActors = new Map();
    this.mixamoClips = null;
    this.bagProto = null;
    this.scannerProto = null;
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
    // Realistic forearm + cuffs + articulated 5-finger hands extending cleanly from lower viewport to trolley bar (Ref 4)
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#c48d68', roughness: 0.58, metalness: 0.02 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1b222a', roughness: 0.78, metalness: 0.04 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#bfc6cc', roughness: 0.22, metalness: 0.92 });

    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      // Continuous tapered sleeve extending seamlessly off the lower-left / lower-right viewport corners (Ref 4)
      const start = new THREE.Vector3(side * 0.48, 1.50, 1.48);
      const end = new THREE.Vector3(side * 0.24, 1.04, 0.54);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, len, 16), sleeveMat);
      sleeve.position.copy(start).addScaledVector(dir, 0.5);
      sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      arm.add(sleeve);

      // Watch on left wrist (matching Ref 4)
      if (side === -1) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 18), metalMat);
        watch.position.copy(start).addScaledVector(dir, 0.93);
        watch.quaternion.copy(sleeve.quaternion);
        arm.add(watch);
      }

      // Palm & curled fingers gripping the red trolley handle bar (y=1.02, z=+0.50)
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
    // Load Mixamo animation clip source (Soldier.glb) & prop prototypes
    try {
      const soldier = await this.loader.loadGLTF('/assets/characters/Soldier.glb');
      this.mixamoClips = {};
      for (const c of soldier.animations) {
        if (c.name === 'Idle') this.mixamoClips.idle = c;
        if (c.name === 'Walk') this.mixamoClips.walk = c;
        if (c.name === 'Run') this.mixamoClips.run = c;
      }
    } catch (e) {
      console.warn('Soldier clip preload failed:', e);
    }

    try {
      this.bagProto = (await this.loader.instantiateGLB('/assets/models/shopping_bag.glb')).scene;
      this.scannerProto = (await this.loader.instantiateGLB('/assets/models/scanner_gun.glb')).scene;
      this.playerTrolley = (await this.loader.instantiateGLB('/assets/models/trolley.glb')).scene;
      this.playerTrolley.visible = false;
      this.group.add(this.playerTrolley);
    } catch (e) {
      console.warn('Prop preload failed:', e);
    }

    // 1. Local Player rigged human avatar (clean CC0 character rig)
    try {
      this.playerActor = await this.createActor('/assets/characters/casual-man.glb', { height: 1.74, attachBags: true });
      this.playerActor.root.visible = false;
      this.group.add(this.playerActor.root);
    } catch {}

    this.firstPersonHands = this.buildFirstPersonHands();
    this.firstPersonHands.visible = false;
    this.group.add(this.firstPersonHands);

    // 2. Rigged Human Cashiers at Checkout Lanes 1..3 (Ref 5: Counter 01 hero cashier + scanner!)
    const cashierUrls = ['/assets/characters/formal-woman.glb', '/assets/characters/casual-woman.glb', '/assets/characters/worker-man.glb'];
    for (let i = 0; i < 3; i++) {
      try {
        const c = await this.createActor(cashierUrls[i], { height: 1.66, uniformTint: '#1a2f4d' });
        c.root.position.set(6 + i * 4, 0, 18.65);
        c.root.rotation.y = Math.PI; // facing customer side (-Z)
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
      } catch (e) {
        console.warn('Cashier load failed:', e);
      }
    }

    // 3. Ambient AI NPC Shoppers browsing aisles (Ref 2 & 4)
    const npcConfigs = [
      { url: '/assets/characters/casual-woman.glb', x: -12, z: -2, axis: 'z', range: 11, speed: 0.9, tint: '#2b4a62', hasTrolley: false },
      { url: '/assets/characters/business-man.glb', x: -4, z: 4, axis: 'z', range: 10, speed: 1.05, tint: '#2e3842', hasTrolley: true },
      { url: '/assets/characters/hoodie.glb', x: 4, z: -6, axis: 'z', range: 9, speed: 0.95, tint: '#8b4e24', hasTrolley: false },
      { url: '/assets/characters/worker-man.glb', x: 12, z: 2, axis: 'z', range: 8, speed: 0.85, tint: '#1e5b3a', hasTrolley: false },
    ];
    for (const cfg of npcConfigs) {
      try {
        const actor = await this.createActor(cfg.url, { height: 1.72, uniformTint: cfg.tint });
        let trolley = null;
        if (cfg.hasTrolley && this.playerTrolley) {
          trolley = this.playerTrolley.clone();
          trolley.visible = true;
          trolley.position.set(0, 0, -0.95);
          actor.root.add(trolley);
        }
        this.group.add(actor.root);
        this.npcs.push({ actor, ...cfg, phase: Math.random() * 6.28 });
      } catch {}
    }

    this.ready = true;
  }

  async syncPeers(peers) {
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
        entry = { actor, trolley, targetPos: new THREE.Vector3(peer.x, 0, peer.z), targetYaw: peer.yaw };
        this.peerActors.set(peer.id, entry);
      }
      entry.targetPos.set(peer.x, 0, peer.z);
      entry.targetYaw = peer.yaw;
      entry.walking = !!peer.walking;
      entry.hasTrolley = !!peer.trolley;
    }
  }

  update(dt, timeSec, world, detailLevel = 2) {
    if (!this.ready) return;
    const { pos, mode, trolley, bags, keys, auto, scan } = world;
    const isMoving = Object.values(keys).some(Boolean) || auto || world.joy.some((v) => Math.abs(v) > 0.15);

    // Local Player (Third-person rigged human + trolley / First-person trolley + hands)
    const fx = -Math.sin(pos.yaw), fz = -Math.cos(pos.yaw);
    if (this.playerTrolley) {
      this.playerTrolley.visible = trolley;
      if (trolley) {
        this.playerTrolley.position.set(pos.x + fx * 1.12, 0, pos.z + fz * 1.12);
        this.playerTrolley.rotation.y = pos.yaw;
      }
    }

    if (this.firstPersonHands) {
      this.firstPersonHands.visible = mode === 'first' && trolley;
      if (this.firstPersonHands.visible) {
        this.firstPersonHands.position.set(pos.x + fx * 1.12, 0, pos.z + fz * 1.12);
        this.firstPersonHands.rotation.y = pos.yaw;
      }
    }

    if (this.playerActor) {
      this.playerActor.root.visible = mode === 'third';
      this.playerActor.root.position.set(pos.x, 0, pos.z);
      this.playerActor.root.rotation.y = pos.yaw + Math.PI;
      this.playerActor.update(dt, {
        walking: isMoving,
        pushingTrolley: trolley,
        carryingBags: bags || 0,
      });
    }

    // Cashier animation state machine (Lane 1 responds to active scan!)
    for (let i = 0; i < this.cashiers.length; i++) {
      const c = this.cashiers[i];
      let pose = null;
      if (i === 0 && scan) {
        const t = Math.min(1, (performance.now() - scan.start) / scan.duration);
        if (t < 0.35) {
          // Reach right hand toward conveyor belt
          const u = t / 0.35;
          pose = { rArm: [-0.95 * u, 0.35 * u, 0.15], rFore: [-0.4 * u, 0, 0], lArm: [-0.55, -0.2, 0], lFore: [-0.5, 0, 0] };
        } else if (t < 0.72) {
          // Hold item up in front of scanner gun in left hand
          const u = (t - 0.35) / 0.37;
          const bob = Math.sin(u * Math.PI) * 0.15;
          pose = { rArm: [-1.05, 0.15 - u * 0.25, 0.1], rFore: [-0.65 - bob, 0, 0], lArm: [-0.85, -0.25, -0.1], lFore: [-0.75, 0, 0] };
        } else {
          // Move product over to HyperMart shopping bag and drop inside
          const u = (t - 0.72) / 0.28;
          pose = { rArm: [-0.90, -0.55 * u, -0.15 * u], rFore: [-0.45 * (1 - u * 0.5), 0, 0], lArm: [-0.4, 0, 0], lFore: [-0.3, 0, 0] };
        }
      }
      c.update(dt, { walking: false, pose });
    }

    // NPC Shoppers
    const activeNpcs = Math.min(this.npcs.length, detailLevel + 1);
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.actor.root.visible = i < activeNpcs;
      if (!npc.actor.root.visible) continue;
      const w = timeSec * npc.speed * 0.28 + npc.phase;
      const offset = Math.sin(w) * npc.range;
      const dir = Math.cos(w) >= 0 ? 1 : -1;
      npc.actor.root.position.set(npc.x, 0, npc.z + offset);
      npc.actor.root.rotation.y = dir > 0 ? 0 : Math.PI;
      npc.actor.update(dt, { walking: true, pushingTrolley: npc.hasTrolley });
    }

    // Connected Multiplayer Peers (smooth interpolation)
    for (const entry of this.peerActors.values()) {
      entry.actor.root.position.lerp(entry.targetPos, Math.min(1, dt * 8));
      entry.actor.root.rotation.y = entry.targetYaw + Math.PI;
      if (entry.trolley) entry.trolley.visible = entry.hasTrolley;
      entry.actor.update(dt, { walking: entry.walking, pushingTrolley: entry.hasTrolley });
    }
  }
}
