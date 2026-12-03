import * as THREE from 'three';

function normalizeVehicle(model, targetLength) {
  const wrap = new THREE.Group();
  wrap.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxSpan = Math.max(size.z, size.x, 0.01);
  const s = targetLength / maxSpan;
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(model);
  const c2 = box2.getCenter(new THREE.Vector3());
  model.position.set(-c2.x, -box2.min.y, -c2.z);

  const wheels = [];
  const frontSteers = [];
  const taillights = [];
  model.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (n.startsWith('wheel_') || n === 'wheels' || n === 'wheels.001' || n.includes('wheel_r') || n.includes('wheel_f')) {
      wheels.push(obj);
    }
    if (n.startsWith('steer_fl') || n.startsWith('steer_fr') || n === 'steer_fork') {
      frontSteers.push(obj);
    }
    if (n.includes('taillight') || n.includes('lights_red')) {
      if (obj.isMesh && obj.material) taillights.push(obj.material);
    }
  });
  return { root: wrap, wheels, frontSteers, taillights };
}

function makeRadialGlowTexture(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, `rgba(${rgb}, 0.85)`);
  g.addColorStop(0.45, `rgba(${rgb}, 0.32)`);
  g.addColorStop(1, `rgba(${rgb}, 0.0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TrafficSystem {
  constructor(scene, assetLoader) {
    this.scene = scene;
    this.loader = assetLoader;
    this.moving = [];
    this.parked = [];
    this.group = new THREE.Group();
    this.group.name = 'TrafficSystem';
    this.scene.add(this.group);
    this.ready = false;
    this.headGlowTex = typeof document !== 'undefined' ? makeRadialGlowTexture('255,240,205') : null;
    this.tailGlowTex = typeof document !== 'undefined' ? makeRadialGlowTexture('255,36,24') : null;
  }

  async init(obstacles) {
    // Parked vehicles in exterior parking bays (matching Ref 1: SUV, sedan, motorcycle by curb)
    const parkedSpecs = [
      { url: '/assets/vehicles/suv_modern.glb', len: 4.5, x: -15, z: 31.5, yaw: 0.03, color: '#6b7e91' },
      { url: '/assets/vehicles/hatchback_modern.glb', len: 3.9, x: -11, z: 31.5, yaw: -0.02, color: '#9e2b2f' },
      { url: '/assets/vehicles/car_concept.glb', len: 4.4, x: 11, z: 31.5, yaw: 0.04, color: null },
      { url: '/assets/vehicles/suv_modern.glb', len: 4.5, x: 15, z: 31.5, yaw: -0.02, color: '#a8b0b8' },
      { url: '/assets/vehicles/motorcycle_modern.glb', len: 2.0, x: 7.4, z: 27.2, yaw: -0.55, color: '#1c1f24' },
    ];

    for (const sp of parkedSpecs) {
      try {
        const { scene } = await this.loader.instantiateGLB(sp.url);
        if (sp.color) {
          scene.traverse((o) => {
            if (o.isMesh && o.material?.name === 'CarPaint') {
              o.material = o.material.clone();
              o.material.color.set(sp.color);
            }
          });
        }
        const v = normalizeVehicle(scene, sp.len);
        v.root.position.set(sp.x, 0, sp.z);
        v.root.rotation.y = sp.yaw;
        this.group.add(v.root);
        this.parked.push(v);
        if (sp.len > 2.5) obstacles.push({ x: sp.x, z: sp.z, w: 2.1, d: 4.3 });
        else obstacles.push({ x: sp.x, z: sp.z, w: 1.0, d: 2.1 });
      } catch (e) {
        console.warn('Parked vehicle load error:', sp.url, e);
      }
    }

    // Moving traffic fleet covering all 5 required classes:
    // Sedan (Ref 3), SUV, Hatchback, Motorcycle, Delivery Van
    const laneSpecs = [
      { url: '/assets/vehicles/sedan_modern.glb', len: 4.4, laneZ: 41.2, dir: -1, speed: 5.4, offset: -12, color: '#c4cad0' },
      { url: '/assets/vehicles/hypermart_van.glb', len: 5.1, laneZ: 41.2, dir: -1, speed: 5.4, offset: 16, color: '#f0f3f5' },
      { url: '/assets/vehicles/suv_modern.glb', len: 4.6, laneZ: 45.6, dir: 1, speed: 6.2, offset: -20, color: '#2b3e52' },
      { url: '/assets/vehicles/hatchback_modern.glb', len: 3.9, laneZ: 45.6, dir: 1, speed: 6.2, offset: 4, color: '#b5282c' },
      { url: '/assets/vehicles/motorcycle_modern.glb', len: 2.0, laneZ: 40.3, dir: -1, speed: 7.4, offset: 4, color: '#20242a' },
      { url: '/assets/vehicles/car_concept.glb', len: 4.5, laneZ: 45.6, dir: 1, speed: 6.2, offset: 24, color: null },
    ];

    for (let i = 0; i < laneSpecs.length; i++) {
      const sp = laneSpecs[i];
      try {
        const { scene } = await this.loader.instantiateGLB(sp.url);
        if (sp.color) {
          scene.traverse((o) => {
            if (o.isMesh && o.material?.name === 'CarPaint') {
              o.material = o.material.clone();
              o.material.color.set(sp.color);
            }
          });
        }
        const v = normalizeVehicle(scene, sp.len);
        // Real SpotLight on hero foreground vehicles + additive road headlight beam & taillight wash
        let hlSpot = null;
        if (i < 2) {
          hlSpot = new THREE.SpotLight('#fff4dd', 4.0, 20, Math.PI / 4.8, 0.75, 2.0);
          hlSpot.position.set(0, 0.72, -sp.len * 0.45);
          const target = new THREE.Object3D();
          target.position.set(0, 0.0, -sp.len * 0.45 - 8);
          v.root.add(hlSpot, target);
          hlSpot.target = target;
        }

        // Soft radial headlight spill & taillight red reflection on wet asphalt (Ref 3)
        const beamCone = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 5.2),
          new THREE.MeshBasicMaterial({ map: this.headGlowTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        beamCone.rotation.x = -Math.PI / 2;
        beamCone.position.set(0, 0.02, -sp.len * 0.5 - 2.3);
        v.root.add(beamCone);

        const tailPool = new THREE.Mesh(
          new THREE.PlaneGeometry(2.0, 2.6),
          new THREE.MeshBasicMaterial({ map: this.tailGlowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        tailPool.rotation.x = -Math.PI / 2;
        tailPool.position.set(0, 0.02, sp.len * 0.5 + 1.0);
        v.root.add(tailPool);

        v.root.position.set(sp.offset, 0, sp.laneZ);
        v.root.rotation.y = sp.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.group.add(v.root);
        this.moving.push({ ...v, ...sp, x: sp.offset, wheelAngle: 0, curSpeed: sp.speed, hlSpot, tailPool });
      } catch (e) {
        console.warn('Moving vehicle load error:', sp.url, e);
      }
    }
    this.ready = true;
  }

  update(dt, timeSec, detailLevel = 2) {
    if (!this.ready) return;
    const span = 76; // -38 .. +38 road length
    for (let i = 0; i < this.moving.length; i++) {
      const v = this.moving[i];
      // Periodic gentle braking near crosswalk (x around 0) & acceleration past it
      const nearCrosswalk = Math.abs(v.x) < 7 && Math.sin(timeSec * 0.6 + i) > 0.35;
      const targetSpeed = nearCrosswalk ? v.speed * 0.42 : v.speed;
      const braking = targetSpeed < v.curSpeed - 0.15;
      v.curSpeed += (targetSpeed - v.curSpeed) * Math.min(1, dt * 2.5);

      v.x += v.dir * v.curSpeed * dt;
      if (v.x > 38) v.x = -38;
      if (v.x < -38) v.x = 38;

      // Subtle lane weave & front wheel steering
      const sway = Math.sin(timeSec * 0.8 + i * 2.1) * 0.08;
      const steerAng = Math.cos(timeSec * 0.8 + i * 2.1) * 0.05;
      v.root.position.set(v.x, 0, v.laneZ + sway);
      v.root.rotation.y = (v.dir > 0 ? -Math.PI / 2 : Math.PI / 2) + steerAng * 0.3;

      v.wheelAngle -= (v.curSpeed * dt) / 0.33;
      for (const w of v.wheels) w.rotation.x = v.wheelAngle;
      for (const s of v.frontSteers) s.rotation.y = steerAng;

      // Brake light intensification
      if (v.tailPool) v.tailPool.material.opacity = braking ? 0.42 : 0.20;
      for (const m of v.taillights) {
        if (m.emissiveIntensity !== undefined) m.emissiveIntensity = braking ? 3.2 : 1.5;
      }
      if (v.hlSpot) v.hlSpot.visible = detailLevel >= 1;
    }
  }
}
