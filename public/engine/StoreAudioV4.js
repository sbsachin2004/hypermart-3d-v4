// V5 Multi-Floor WebAudio + Spatial Ambience Engine (preserving StoreAudioV4 export name).
export class StoreAudioV4 {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.musicTimer = null;
    this.currentFloor = 1;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.045;
      this.ambientGain.connect(this.ctx.destination);
      this.initialized = true;
      this.startSoftMallChimeLoop();
    } catch {
      this.initialized = false;
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.08);
    }
  }

  setFloor(floor) {
    this.currentFloor = floor || 1;
  }

  tone(freq, dur = 0.14, type = 'sine', vol = 0.08) {
    if (this.muted || !this.ctx) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch {}
  }

  playBeep() {
    this.tone(1840, 0.09, 'triangle', 0.11);
  }

  playLiftChime(floor = 1) {
    this.tone(587.33, 0.18, 'sine', 0.12);
    setTimeout(() => this.tone(floor === 3 ? 880 : floor === 2 ? 784 : 659.25, 0.28, 'sine', 0.12), 140);
  }

  playError() {
    this.tone(240, 0.18, 'sawtooth', 0.08);
  }

  startSoftMallChimeLoop() {
    if (this.musicTimer) return;
    const notesByFloor = {
      1: [523.25, 659.25, 783.99, 659.25],
      2: [587.33, 739.99, 880.0, 739.99],
      3: [440.0, 554.37, 659.25, 880.0],
    };
    let step = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const scale = notesByFloor[this.currentFloor] || notesByFloor[1];
      const f = scale[step % scale.length];
      step++;
      try {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.014, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + 0.65);
        o.connect(g);
        g.connect(this.ambientGain);
        o.start();
        o.stop(this.ctx.currentTime + 0.65);
      } catch {}
    }, 950);
  }

  dispose() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.ctx?.close?.().catch?.(() => {});
  }
}
