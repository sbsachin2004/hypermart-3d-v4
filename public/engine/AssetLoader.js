import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'meshoptimizer';

/**
 * Manages cached GLTF/GLB (Draco + Meshopt), HDRI environment maps (PMREM),
 * and PBR texture sets with anisotropic filtering and correct color spaces.
 */
export class AssetLoader {
  constructor(renderer, maxAnisotropy = 8) {
    this.renderer = renderer;
    this.maxAnisotropy = maxAnisotropy;
    this.cache = new Map();
    this.texCache = new Map();
    this.hdrCache = new Map();

    const draco = new DRACOLoader();
    draco.setDecoderPath('/vendor/three/examples/jsm/libs/draco/gltf/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(draco);
    if (MeshoptDecoder) {
      this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }

    this.texLoader = new THREE.TextureLoader();
    this.rgbeLoader = new HDRLoader();
    this.pmrem = renderer ? new THREE.PMREMGenerator(renderer) : null;
    if (this.pmrem) this.pmrem.compileEquirectangularShader();
  }

  async loadGLTF(url) {
    if (!this.cache.has(url)) {
      this.cache.set(url, (async () => {
        if (MeshoptDecoder?.ready) await MeshoptDecoder.ready;
        return new Promise((resolve, reject) => {
          this.gltfLoader.load(url, resolve, undefined, reject);
        });
      })());
    }
    return this.cache.get(url);
  }

  async instantiateGLB(url, { skinned = false, castShadow = true, receiveShadow = true } = {}) {
    const gltf = await this.loadGLTF(url);
    const root = skinned ? cloneSkinned(gltf.scene) : gltf.scene.clone(true);
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map) m.map.anisotropy = this.maxAnisotropy;
            if (m.normalMap) m.normalMap.anisotropy = this.maxAnisotropy;
            if (m.roughnessMap) m.roughnessMap.anisotropy = this.maxAnisotropy;
          }
        }
      }
    });
    return { scene: root, animations: gltf.animations || [] };
  }

  loadTexture(url, { colorSpace = THREE.NoColorSpace, repeat = [1, 1] } = {}) {
    const key = `${url}|${colorSpace}|${repeat.join(',')}`;
    if (this.texCache.has(key)) return this.texCache.get(key);
    const tex = this.texLoader.load(url);
    tex.colorSpace = colorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = this.maxAnisotropy;
    this.texCache.set(key, tex);
    return tex;
  }

  loadPBRSet(baseDir, repeat = [1, 1], ext = 'jpg') {
    const map = this.loadTexture(`${baseDir}/albedo.${ext}`, { colorSpace: THREE.SRGBColorSpace, repeat });
    const normalMap = this.loadTexture(`${baseDir}/normal.${ext}`, { colorSpace: THREE.NoColorSpace, repeat });
    const armMap = this.loadTexture(`${baseDir}/arm.${ext}`, { colorSpace: THREE.NoColorSpace, repeat });
    return { map, normalMap, roughnessMap: armMap, metalnessMap: armMap, aoMap: armMap };
  }

  async loadHDR(url) {
    if (this.hdrCache.has(url)) return this.hdrCache.get(url);
    const p = new Promise((resolve, reject) => {
      this.rgbeLoader.load(
        url,
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          const envRT = this.pmrem ? this.pmrem.fromEquirectangular(tex) : null;
          resolve({ equirect: tex, envMap: envRT ? envRT.texture : tex });
        },
        undefined,
        reject
      );
    });
    this.hdrCache.set(url, p);
    return p;
  }
}
