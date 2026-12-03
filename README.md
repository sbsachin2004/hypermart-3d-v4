# HyperMart 3D — Version 4.0

Photorealistic multiplayer 3D virtual supermarket built on **Three.js (v0.187.0)** with WebGPU probing + WebGL2/EffectComposer PBR fallback, HDRI image-based lighting, GLB/Meshopt/Draco asset streaming, skeletal character animation, real-world retail physics & trolley exit enforcement, Supabase PostgreSQL/Auth/Storage schema & migration, and Razorpay sandbox verification.

## Quick Start

1. **Install dependencies** (requires Node.js >= 20):
   ```bash
   npm install
   ```
2. **Configure environment** (optional for Supabase & Razorpay sandbox; defaults to local JSON demo mode):
   ```bash
   cp .env.example .env
   ```
3. **Start the server**:
   ```bash
   npm start
   ```
   Open `http://127.0.0.1:3000` in Chrome or Edge. Append `?renderer=webgpu` to opt into the experimental `WebGPURenderer` path on WebGPU-capable hardware.

## Scripts & Verification

- `npm test` — Runs all 27 automated Node unit & API integration tests (`tests/*.test.mjs`).
- `npm run test:browser` — Runs full Playwright Chromium E2E test, 2-browser multiplayer check, FPS benchmark, and captures the 14 screenshots in `docs/screenshots-v4/`.
- `npm run fetch-assets` — Re-downloads verified CC0/CC-BY/MIT HDRIs, PBR textures, GLBs, and audio via `scripts/fetch_assets.py`.
- `npm run optimize-assets` — Packs and Meshopt-compresses downloaded GLBs via `scripts/optimize-assets.mjs`.
- `node scripts/build-custom-glbs.mjs` — Rebuilds authored vehicle, fixture, and 11 product packaging GLB templates.
- `node scripts/migrate-store-to-supabase.mjs` — Migrates `data/store.json` and `catalog.mjs` to Supabase PostgreSQL (`supabase/migrations/002_v4_production.sql`).

## Documentation & Deliverables

- Architecture, benchmarks & limitations: `docs/V4-MIGRATION-ARCHITECTURE.md`
- Complete asset attribution & licensing manifest: `docs/ASSET-MANIFEST.md`
- Automated test results: `docs/test-results-v4.txt`
- Browser test & benchmark JSON: `docs/browser-test-v4.json`
- Visual acceptance screenshots (14 views): `docs/screenshots-v4/`
