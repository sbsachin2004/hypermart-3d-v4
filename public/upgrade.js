// Graphics quality presets & billing machine helper (V5: Eco -> Cinematic 8K +TN Govt laptop tuning).
export const PRESETS = {
  performance: { label: 'Eco', scale: 0.65, detail: 0, far: 65, shadows: false, bloom: false, antialias: false, trafficCount: 6, npcCount: 4, maxAnisotropy: 2 },
  balanced: { label: 'Balanced', scale: 0.90, detail: 1, far: 95, shadows: true, bloom: false, antialias: true, trafficCount: 10, npcCount: 7, maxAnisotropy: 4 },
  high: { label: 'High', scale: 1.15, detail: 2, far: 135, shadows: true, bloom: false, antialias: true, trafficCount: 14, npcCount: 10, maxAnisotropy: 8 },
  ultra: { label: 'Ultra', scale: 1.40, detail: 3, far: 175, shadows: true, bloom: true, antialias: true, trafficCount: 16, npcCount: 12, maxAnisotropy: 12 },
  extreme: { label: 'Ultra+', scale: 1.70, detail: 4, far: 215, shadows: true, bloom: true, antialias: true, trafficCount: 18, npcCount: 13, maxAnisotropy: 16 },
  cinematic: { label: 'Cinematic 8K', scale: 2.00, detail: 5, far: 260, shadows: true, bloom: true, antialias: true, trafficCount: 20, npcCount: 14, maxAnisotropy: 16 },
};

const ALIAS = { low: 'performance', eco: 'performance', medium: 'balanced', ultra8k: 'cinematic' };

export const settingsFor = (q) => PRESETS[q] || PRESETS[ALIAS[q]] || PRESETS.high;

export function detectRecommendedPreset() {
  if (typeof navigator === 'undefined') return 'balanced';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
  let gpuName = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    if (dbg) gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
  } catch {}
  const lowEndGpu = /swiftshader|llvmpipe|uhd graphics|hd graphics|celeron|pentium|mali|adreno 5|intel\(r\) hd/i.test(gpuName);
  if (mem <= 4 || cores <= 2 || (lowEndGpu && cores <= 4)) return 'performance';
  if (/rtx|radeon rx|apple m[234]/i.test(gpuName) && mem >= 8 && dpr >= 1) return 'high';
  return 'balanced';
}

export class Billing {
  constructor(lines) {
    this.lines = lines.map((l) => ({ ...l, scanned: 0 }));
    this.total = 0;
    this.count = 0;
    this.expected = lines.reduce((a, l) => a + l.quantity, 0);
    this.busy = false;
  }
  next(id) {
    if (this.busy) return null;
    const l = this.lines.find((x) => x.id === id && x.scanned < x.quantity);
    if (!l) return null;
    this.busy = true;
    return l;
  }
  finish(l) {
    if (!this.busy || !this.lines.includes(l) || l.scanned >= l.quantity) return false;
    l.scanned++;
    this.count++;
    this.total += l.price;
    this.busy = false;
    return true;
  }
  get done() {
    return this.count === this.expected && !this.busy;
  }
}
