# HyperMart 3D v6.0 — V4 Graphics & Shopping Restoration + Three-Floor Indian Mall

Interactive Three.js WebGL2 (with optional `?renderer=webgpu`) 3D shopping experience combining **Version 4's PBR street, wet-puddle road, illuminated entrance, Mixamo skeletal shoppers, physical 3D trolley basket contents, and manual conveyor/bag checkout** with **Version 5's three-floor Indian shopping mall, Glass Lifts, escalators, staircases, 320m commercial avenue, and low-end laptop `Eco` preset**.

## Key Features (v6.0)
- **Restored V4 Visuals & Physical Shopping (Floor 1)**:
  - Wet-puddle reflective asphalt (`asphalt_02` + puddle roughness mask), concrete pavers plaza, illuminated `HyperMart` awning, promo ad lightboxes, sliding `<<< Automatic Door >>>` curtain wall, and steel bollards.
  - Mixamo `Soldier.glb` skeletal animation retargeting onto diverse AI shoppers & cashiers, realistic V4 first-person extended sleeves with wristwatch gripping the trolley handle, and optional `1P/3P` camera toggle (`[V]`).
  - **Physical 3D Trolley Basket**: Added products physically appear inside your rolling trolley (`[F]` pick arc / UI add) and remain inside across Floor 1, 2, and 3 via the Glass Lifts.
  - **Physical 3D Manual Checkout**: Right-docked `Counter 01 · Manual billing` drawer keeping the 3D scene visible while items travel down the conveyor belt, scan under the cashier's red flatbed laser (`HyperMart POS • Lane 01`), and pack into a kraft `shopping_bag.glb`.
- **Upgraded 3-Floor Indian Mall Showrooms (F1–F3)**:
  - **Floor 1 (Hypermarket)**: 16 aisles, 11 sculpted GLB packaging templates, 64 Indian grocery SKUs, walnut fresh produce pergola w/ 3D apples, bananas & avocados.
  - **Floor 2 (Fashion & Silks)**: Detailed `clothing_rack_detailed.glb` hanging shirts, `saree_folded_table.glb` silk stacks, `footwear_rack.glb`, mannequins, and trial mirrors.
  - **Floor 3 (TechZone, Food Court & CinePlex)**: `electronics_table.glb` open laptops & smartphones, 4K OLED TVs, washers/refrigerators, `foodcourt_dining.glb` dining tables with trays/cups & staff, and `cinema_lounge.glb` velvet lounge with gold stanchions & arcade units.
- **Presence & Stability Fixes**:
  - Per-tab `sessionStorage` presence IDs, HMAC `trolleyPermit` restart recovery, serialized priority pings, and authoritative `409 PRESENCE_CONFLICT` reconciliation (eliminating `409` retry loops).
  - Replaced deprecated `THREE.PCFSoftShadowMap` with `THREE.PCFShadowMap` (0 Three.js console warnings).
  - Glass Lift arrival safety sensor preventing door entrapment, plus `Exit Lift` button.
  - Distance/preset LOD (`Eco` cuts draw calls & triangle counts by ~64–65% vs `High`).

## Running Locally & Testing
```bash
npm install
npm start                # Launches http://localhost:3000
npm test                 # Runs all 36 automated tests (V3 + V4 + V5 + V6)
npm run test:browser     # Runs Playwright headless Chromium 22-shot V6 suite
```

## Documentation & Verification Artifacts
- V6 Full Regression, Audit & Benchmark Report: `docs/V6-REPORT.md`
- V5 Architecture & Benchmarks: `docs/V5-ARCHITECTURE-AND-BENCHMARKS.md`
- Asset & Licensing Manifest: `docs/ASSET-MANIFEST.md`
- Browser Benchmark JSON: `docs/browser-test-v6.json`
- Acceptance Screenshots: `docs/screenshots-v6/` (`01`..`22`)
- Preserved Historical Backups in parent workspace: `hypermart-3d-v3.zip`, `hypermart-3d-v4.zip`, `hypermart-3d-v5.zip`
