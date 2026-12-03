import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { settingsFor } from '../upgrade.js';

/**
 * Creates a production Three.js rendering pipeline.
 * Uses WebGPURenderer when a hardware WebGPU adapter is available (or requested),
 * falling back cleanly to WebGLRenderer + EffectComposer (UnrealBloomPass + OutputPass).
 */
export class RendererPipeline {
  constructor(canvas) {
    this.canvas = canvas;
    this.backend = 'webgl2';
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.renderPass = null;
    this.outputPass = null;
    this.scene = null;
    this.camera = null;
    this.width = 1;
    this.height = 1;
    this.maxAnisotropy = 8;
    this.maxRenderBuffer = 4096;
    this._webgpuReady = false;
  }

  init(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    this.renderer = renderer;
    this.maxAnisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8);
    this.maxRenderBuffer = Math.min(8192, renderer.capabilities.maxTextureSize || 4096);
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = (dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '') + ' ' + String(gl.getParameter(gl.RENDERER) || '');
      this.isSoftwareRenderer = /swiftshader|llvmpipe|software/i.test(rStr);
    } catch {
      this.isSoftwareRenderer = false;
    }

    const composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    composer.addPass(this.renderPass);

    // Subtle HDR bloom restricted to high-luminance emissives (>1.45 HDR).
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.14, 0.26, 1.45);
    composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    composer.addPass(this.outputPass);
    this.composer = composer;

    // Async probe for WebGPU capability reporting (can optionally upgrade on explicit flag)
    this.probeWebGPU();
    return this;
  }

  async probeWebGPU() {
    try {
      if (!navigator.gpu) return;
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        this.webgpuSupported = true;
        // If user explicitly requests WebGPU renderer (?renderer=webgpu)
        if (new URLSearchParams(location.search).get('renderer') === 'webgpu') {
          const { WebGPURenderer } = await import('three/webgpu');
          const gpuRenderer = new WebGPURenderer({ canvas: this.canvas, antialias: true });
          await gpuRenderer.init();
          gpuRenderer.toneMapping = THREE.ACESFilmicToneMapping;
          gpuRenderer.toneMappingExposure = 1.05;
          this.renderer = gpuRenderer;
          this.backend = 'webgpu';
          this._webgpuReady = true;
        }
      }
    } catch {
      this.webgpuSupported = false;
    }
  }

  resize(clientWidth, clientHeight, ratio, billingActive = false) {
    const w = Math.max(1, Math.floor(clientWidth * ratio));
    const h = Math.max(1, Math.floor(clientHeight * ratio));
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(w, h, false);
      if (this.composer) {
        this.composer.setPixelRatio(1);
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.setSize(w, h);
      }
    }
    if (this.bloomPass) {
      // Keep checkout crystal sharp with zero bloom haze, and skip multi-pass bloom on CPU software renderers
      this.bloomPass.enabled = !billingActive && !this.isSoftwareRenderer;
    }
    return { w, h };
  }

  applyQuality(quality, exposure = 0.92) {
    const preset = settingsFor(quality);
    if (this.renderer) {
      this.renderer.toneMappingExposure = exposure;
      this.renderer.shadowMap.enabled = preset.detail >= 1;
    }
    if (this.bloomPass) {
      this.bloomPass.strength = preset.detail >= 3 ? 0.18 : preset.detail >= 2 ? 0.14 : 0.08;
    }
    return preset;
  }

  render() {
    if (this._webgpuReady) {
      this.renderer.render(this.scene, this.camera);
    } else if (this.composer && this.bloomPass?.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
