# HyperMart 3D v6.0 — Regression Audit, Restoration & Verification Report

## 1. Executive Summary
HyperMart 3D Version 6.0 restores the graphical fidelity, Mixamo skeletal animations, physical 3D trolley basket contents, and animated conveyor/scanner/shopping-bag checkout from Version 4 while preserving and visually upgrading Version 5's three-floor Indian shopping mall, vertical transport (2 Glass Lifts, 4 Escalators, Switchback Staircases), 320m commercial street, multiplayer sync, and low-end laptop `Eco` performance mode.

## 2. Version 4 vs Version 5 Source & Visual Regression Audit

Inspection of all 14 Version 4 screenshots (`docs/screenshots-v4/`), the extracted Version 4 archive (`hypermart-3d-v4.zip`), Version 5 screenshots (`docs/screenshots-v5/`), and the live Version 5 codebase identified these concrete regressions in V5 that V6 fixed:

| System | Version 4 Benchmark | Version 5 Regression | Version 6 Resolution |
| :--- | :--- | :--- | :--- |
| **Trolley Basket Contents** | Added SKUs physically spawned inside `trolleyItemsGrp` (`syncTrolleyBasketContents`) | Removed physical basket sync; trolley looked empty | Restored `syncTrolleyBasketContents()`, synced on `[F]` pick, UI `+`/`-`, remove, and preserved across Floor 1–3 Glass Lifts |
| **Checkout Flow** | Manual item-by-item conveyor belt -> cashier scan under red laser -> POS canvas update -> kraft `shopping_bag.glb` packing (`ITEM_STATES`) | Replaced with static modal checkout dialog; 3D belt/laser/bag sequence unused | Restored physical `CHECKOUT_STATES` & `ITEM_STATES` (`IN_TROLLEY -> UNLOADING -> ON_CONVEYOR -> WITH_CASHIER -> SCANNED -> PACKED`) with non-blurry right-docked `Counter 01 · Manual billing` drawer |
| **First-Person Sleeves** | Dark matte sleeves extending behind camera (`z = 2.15`) + wristwatch + 5-finger hands gripping trolley | Detached/shortened arm stubs visible at bottom edges of viewport | Restored full `z = 2.15` sleeve depth & grip (`09-first-person-trolley.png`) plus `1P/3P` (`[V]`) toggle |
| **Packaging & Produce** | 11 sculpted `tpl_*.glb` meshes + high-res 3D `food_apple_01.glb`, `bananas.glb`, `avocado.glb` | Simplified low-detail primitives in Floor 1 aisles | Restored all 11 sculpted packaging templates + 3D produce on Walnut pergola island + Indian brand packaging (`InstancedMesh` LOD: 6/12/18 per SKU) |
| **Nighttime Plaza & Entrance** | Wet-puddle reflective asphalt (`asphalt_02` + puddle roughness mask), steel LED bollards, `<<< Automatic Door >>>`, cantilevered awning | Flatter wet gloss & simplified props | Restored full V4 HDRI (`hansaplatz_1k.hdr`), 5-light balanced rig, wet-puddle road, illuminated entrance, and integrated V5 320m Indian commercial street |
| **F2 / F3 Showrooms** | N/A (single-floor in V4) | Basic box props on Floor 2 & Floor 3 | Built 6 detailed V6 GLBs (`clothing_rack_detailed.glb`, `saree_folded_table.glb`, `footwear_rack.glb`, `electronics_table.glb`, `foodcourt_dining.glb`, `cinema_lounge.glb`) |
| **Shadow Deprecation** | `THREE.PCFSoftShadowMap` warning on Three.js r187 | Unfixed deprecation warning | Switched to `THREE.PCFShadowMap` (`0` console warnings) |
| **Presence `409 Conflict` Loop** | — | Shared `localStorage` `hm_pid` + dropped priority pings + Render cold restart eviction caused continuous `409` retries | Per-tab `sessionStorage` PID, monotonic `seq`, HMAC-SHA256 `trolleyPermit` recovery, serialized ping queue, authoritative `409` reconciliation & exponential backoff |
| **Elevator Safety** | — | Risk of trapping player inside cabin or clipping on arrival | Added doorway safety sensor keeping doors open while player is inside & non-trapping `Arrived at Floor X` + `Exit Lift` button |

---

## 3. Architectural Strategy
We selected **Approach B with Selective V4 Module Restoration**: keeping V5's 3-floor collision/elevator/escalator `PhysicsWorld.js`, Express/Node+Supabase backend (`server.mjs`), and adaptive `QualityEngine` preset architecture while restoring V4's `ProductPipeline.js`, `CharacterSystem.js`, `EnvironmentBuilder.js` Floor 1/exterior craft, and `world.js` physical trolley/checkout state machines.

Key backend & client reliability upgrades verified by unit tests (`tests/v6.test.mjs`) and Playwright E2E (`tests/browser_v6.mjs`):
- `GET /api/version` & `X-HyperMart-Version: 6.0` header (`BUILD_VERSION = '6.0.0'`).
- Server issues signed `trolleyPermit` when a client takes a trolley in valid Floor 1 exit/bay coordinates; after an in-memory Render cold restart, re-presenting the valid permit restores session cleanly.
- Authoritative state returned inside HTTP `409` payloads so the client immediately converges without repeating conflicting mutations.

---

## 4. Measured Automated Verification Results

### Unit & Integration Test Suite (`npm test`)
- Executed `tests/world.test.mjs`, `tests/upgrade.test.mjs`, `tests/v3.test.mjs`, `tests/v4.test.mjs`, `tests/v5.test.mjs`, and `tests/v6.test.mjs`:
  - **36 / 36 passing** (`0` failures, `0` skipped).

### Playwright Headless Chromium E2E Verification (`tests/browser_v6.mjs`, `docs/browser-test-v6.json`)
- **Environment**: Headless Chromium 1366×768 (`--enable-unsafe-swiftshader --ignore-gpu-blocklist`, CPU software WebGL2 rasterization).
- **Startup Time**: `18,565 ms` (includes HDRI + all V4/V5/V6 GLB & PBR loads).
- **Console Errors**: `0`
- **Console Warnings**: `0` (verified `PCFSoftShadowMap` deprecation eliminated)
- **HTTP Failures (`>= 400`)**: `0` (verified zero `409` or `4xx/5xx` loops across login, two-tab peer sync, Floor 1 -> 2 -> 3 navigation, checkout, order placement, and trolley return)
- **Page Errors**: `0`
- **Multiplayer Peer Sync**: `peerCountObserved: 1` (two independent authenticated browser tabs seeing each other live).
- **Physical Trolley Basket Verification**: `afterAdd: 3` -> `afterRemove: 2` -> `floor2Preserved: 3`.
- **Visual Screenshots Captured & Audited**: 22 screenshots in `docs/screenshots-v6/` (`01`..`22`).

### Measured Performance Benchmarks (`docs/browser-test-v6.json`)
Measured on Floor 1 inside Headless Chromium 1366×768 (SwiftShader software rasterizer; hardware WebGL2 GPUs and Apple/Intel/AMD iGPUs achieve substantially higher frame rates than CPU SwiftShader):

| Preset | Renderer Mode | FPS | 1% Low FPS | Frame Time | Draw Calls | Triangles | Auto-Downgraded |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Eco (`performance`)** | `webgl2` | `10` | `2` | `103.5 ms` | `445` | `616,898` | `false` |
| **Balanced** | `webgl2` | `13` | `2` | `75.6 ms` | `746` | `889,352` | `false` |
| **High** | `webgl2` | `13` | `2` | `74.4 ms` | `1,282` | `1,724,640` | `false` |

`Eco` mode cuts draw calls by **65.3%** (`1,282 -> 445`) and rendered triangles by **64.2%** (`1.72M -> 617K`) relative to `High` by reducing instanced shelf density (`18 -> 6` per SKU), simplifying produce island meshes, and culling decorative interior/exterior clutter (`HeavyDecorF1`, `HeavyDecorExt`).

---

## 5. Deployment Status & Render Instructions
- Existing live deployment observed during audit (`https://hypermart-3d-v4.onrender.com`) was still serving `version: "5.0.0"` (`mode: "supabase"`). Version 6.0 has **not yet been pushed/redeployed** to Render.
- `render.yaml` is configured for Singapore free-tier deployment (`buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/catalog`) with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`.
- **To Deploy V6.0**:
  1. Commit & push the `virtual-supermarket/` V6 changes to the connected GitHub repository.
  2. Trigger a manual deploy (or auto-deploy on push) in Render Dashboard for service `hypermart-3d-v4`.
  3. Verify `GET https://hypermart-3d-v4.onrender.com/api/version` returns `{"version":"6.0.0","api":"6.0",...}`.

---

## 6. Honest Remaining Limitations
1. **Live Production Deployment Pending**: `https://hypermart-3d-v4.onrender.com` remains on `v5.0.0` until Git push & Render redeploy are executed by the user.
2. **Software Rasterizer FPS vs Physical Low-End Laptop**: Headless Chromium benchmarks used CPU SwiftShader (`10–13 FPS`). Actual FPS on physical TN Govt / Celeron / Intel UHD laptops depends on client hardware drivers and was not directly benchmarked on physical TN Govt hardware during this session.
3. **Simulated Checkout Payment Demo**: Cash on Delivery (`COD`), Razorpay test/demo flows, Food Court orders, and CinePlex passes use sandbox/demo billing states rather than live payment settlement unless live Razorpay keys are supplied.
4. **Procedural Multi-Floor GLBs**: While Floor 1 produce/props use photogrammetry-grade external assets (`polyhaven`/`ambientCG`), the 6 V6 Floor 2/3 assets and 8 Indian vehicles are procedural GLB models generated cleanly in-repo to keep bundle sizes (`12–47 KB`) fast on low-bandwidth connections.
