/**
 * Spatialized Web Audio engine using real recorded & physically modeled WAV/OGG assets.
 * Provides smooth interior/exterior acoustic crossfades, HRTF panning, and animation-synced cues.
 */
export class StoreAudioV4 {
  constructor() {
    this.master = 0.38;
    this.effects = 0.55;
    this.ambient = 0.28;
    this.music = 0.16;
    this.enabled = true;
    this.ctx = null;
    this.out = null;
    this.buffers = new Map();
    this.loops = {};
    this.lastStep = 0;
    this.lastTraffic = 0;
    this.lastChime = 0;
    this.loadingStarted = false;
  }

  async start() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.master;
        this.out.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      if (!this.loadingStarted) {
        this.loadingStarted = true;
        this.preloadAll();
      }
    } catch {}
  }

  async preloadAll() {
    const files = {
      night: '/assets/audio/night-ambience.wav',
      traffic: '/assets/audio/traffic-pass.wav',
      engine: '/assets/audio/engine-idle.wav',
      stepTile: '/assets/audio/footstep-tile.wav',
      stepAsphalt: '/assets/audio/footstep-asphalt.wav',
      trolley: '/assets/audio/trolley-wheels.wav',
      door: '/assets/audio/sliding-door.ogg',
      fridge: '/assets/audio/fridge-hum.wav',
      wrapper: '/assets/audio/wrapper-rustle.wav',
      scan: '/assets/audio/barcode-scanner.wav',
      conveyor: '/assets/audio/conveyor-belt.wav',
      receipt: '/assets/audio/receipt-printer.wav',
      pack: '/assets/audio/shopping-bag.wav',
      register: '/assets/audio/cash-register.ogg',
      chime: '/assets/audio/announcement-chime.wav',
      bgm: '/assets/audio/store-bgm.wav',
    };
    await Promise.all(
      Object.entries(files).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {}
      })
    );
    this.startLoops();
  }

  startLoops() {
    if (!this.ctx || !this.enabled) return;
    const mkLoop = (key, initialGain, pos = null) => {
      const buf = this.buffers.get(key);
      if (!buf || this.loops[key]) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = initialGain;
      src.connect(gain);
      if (pos && this.ctx.createPanner) {
        const pan = this.ctx.createPanner();
        pan.panningModel = 'HRTF';
        pan.distanceModel = 'inverse';
        pan.refDistance = 3;
        pan.rolloffFactor = 1.1;
        pan.positionX.value = pos[0];
        pan.positionY.value = pos[1];
        pan.positionZ.value = pos[2];
        gain.connect(pan);
        pan.connect(this.out);
      } else {
        gain.connect(this.out);
      }
      src.start();
      this.loops[key] = { src, gain };
    };
    mkLoop('night', 0.0);
    mkLoop('bgm', 0.0);
    mkLoop('fridge', 0.0, [-12, 1.2, -12]);
    mkLoop('trolley', 0.0);
  }

  playBuffer(key, volume = 0.25, pos = null, rate = 1.0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const buf = this.buffers.get(key);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0.0001, volume);
    src.connect(gain);
    if (pos && this.ctx.createPanner) {
      const p = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = 2;
      p.rolloffFactor = 1;
      p.positionX.value = pos[0];
      p.positionY.value = pos[1];
      p.positionZ.value = pos[2];
      gain.connect(p);
      p.connect(this.out);
      src.onended = () => { src.disconnect(); gain.disconnect(); p.disconnect(); };
    } else {
      gain.connect(this.out);
      src.onended = () => { src.disconnect(); gain.disconnect(); };
    }
    src.start();
  }

  cue(name, pos = null) {
    const map = {
      scan: ['scan', 0.32],
      pick: ['wrapper', 0.28],
      door: ['door', 0.25],
      receipt: ['receipt', 0.30],
      pack: ['pack', 0.28],
      conveyor: ['conveyor', 0.22],
      register: ['register', 0.24],
      chime: ['chime', 0.22],
    };
    const [key, vol] = map[name] || ['wrapper', 0.2];
    this.playBuffer(key, this.effects * vol, pos);
  }

  tick(world, now) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    this.out.gain.value = this.master;
    const p = world.pos;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x;
      l.positionY.value = world.cameraHeight || 1.75;
      l.positionZ.value = p.z;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      if (l.forwardX) {
        l.forwardX.value = fx;
        l.forwardY.value = 0;
        l.forwardZ.value = fz;
        l.upX.value = 0;
        l.upY.value = 1;
        l.upZ.value = 0;
      }
    }

    const insideBlend = Math.max(0, Math.min(1, (22.5 - p.z) / 3.0));
    const walking = (Object.values(world.keys).some(Boolean) || world.auto || world.joy.some((x) => Math.abs(x) > 0.15)) && !world.paused;

    if (this.loops.night) this.loops.night.gain.gain.value = this.ambient * 0.42 * (1 - insideBlend * 0.85);
    if (this.loops.bgm) this.loops.bgm.gain.gain.value = this.music * 0.45 * insideBlend;
    if (this.loops.fridge) this.loops.fridge.gain.gain.value = this.ambient * 0.35 * insideBlend;
    if (this.loops.trolley) this.loops.trolley.gain.gain.value = walking && world.trolley ? this.effects * 0.18 : 0.0;

    if (walking && now - this.lastStep > 420) {
      this.lastStep = now;
      this.playBuffer(p.z > 21 ? 'stepAsphalt' : 'stepTile', this.effects * 0.18, [p.x, 0, p.z], 0.94 + Math.random() * 0.12);
    }
    if (p.z > 19 && now - this.lastTraffic > 5500) {
      this.lastTraffic = now;
      this.playBuffer('traffic', this.ambient * 0.25, [0, 0.5, 43]);
    }
    if (insideBlend > 0.8 && now - this.lastChime > 28000) {
      this.lastChime = now;
      this.playBuffer('chime', this.ambient * 0.22);
    }
  }
}
