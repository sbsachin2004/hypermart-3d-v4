import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * V5 Flicker-Free Rendering Pipeline:
 * - WebGL2 primary with optional WebGPU (?renderer=webgpu)
 * - Fixed ACESFilmic exposure (1.0), single stable IBL, near=0.28 depth precision
 * - Direct fast path (zero post-processing passes) on Eco/Balanced/High for TN Govt laptops
 * - Subtle high-threshold bloom only on Ultra+ / Cinematic
 */
export class RendererPipeline {
  constructor(canvas, scene, camera, settings) {
    this.canvas = canvas;
    this.scene = scene;
    this.camera = camera;
    this.settings = settings;
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.mode = 'webgl2';
    this.isSoftware = false;
    this.useComposer = false;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
  }

  async init() {
    const params = new URLSearchParams(window.location.search);
    const preferWebGPU = params.get('renderer') === 'webgpu' && 'gpu' in navigator;

    if (preferWebGPU) {
      try {
        const webgpu = await import('three/webgpu');
        const r = new webgpu.WebGPURenderer({
          canvas: this.canvas,
          antialias: this.settings.antialias !== false,
          powerPreference: 'high-performance',
        });
        await r.init();
        this.renderer = r;
        this.mode = 'webgpu';
      } catch {
        this.renderer = null;
      }
    }

    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: this.settings.antialias !== false && this.settings.detail >= 1,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      this.mode = 'webgl2';
    }

    // Detect software rasterizer (SwiftShader / llvmpipe) to avoid heavy shadow/post stalls
    try {
      const gl = this.renderer.getContext?.();
      const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
      const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      this.isSoftware = /swiftshader|llvmpipe|software/i.test(name);
    } catch {
      this.isSoftware = false;
    }

    // Fixed V5 color management & exposure (never oscillates per frame -> zero screen flicker)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    if ('shadowMap' in this.renderer && this.renderer.shadowMap) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = true;
    }

    this.applyQuality(this.settings);
    this.setSize(window.innerWidth, window.innerHeight);
    return this;
  }

  rebuildComposer() {
    if (this.mode !== 'webgl2' || !this.settings.bloom || this.isSoftware) {
      this.composer?.dispose?.();
      this.composer = null;
      this.bloomPass = null;
      this.useComposer = false;
      return;
    }
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Ultra-conservative bloom threshold (1.75) so only emissive LEDs/headlights glow, never white walls/shelves
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.12, 0.25, 1.75);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.useComposer = true;
  }

  applyQuality(settings) {
    this.settings = settings;
    const dpr = Math.min(window.devicePixelRatio || 1, settings.detail >= 4 ? 2 : 1.5);
    const scale = this.isSoftware ? Math.min(0.65, settings.scale || 0.65) : (settings.scale || 1);
    const effectiveRatio = Math.max(0.55, dpr * Math.min(scale, 1.35));

    this.renderer?.setPixelRatio?.(effectiveRatio);

    if (this.renderer?.shadowMap) {
      const enableShadows = !this.isSoftware && settings.shadows !== false && settings.detail >= 1;
      this.renderer.shadowMap.enabled = enableShadows;
    }

    if (this.camera) {
      this.camera.near = 0.28;
      this.camera.far = Math.max(95, settings.far || 135);
      this.camera.updateProjectionMatrix();
    }

    this.rebuildComposer();
    this.setSize(this.width, this.height);
  }

  setSize(w, h) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.renderer?.setSize?.(this.width, this.height, false);
    this.composer?.setSize?.(this.width, this.height);
    if (this.bloomPass) this.bloomPass.resolution.set(this.width, this.height);
  }

  render() {
    if (!this.renderer) return;
    if (this.useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.composer?.dispose?.();
    this.renderer?.dispose?.();
  }
}
