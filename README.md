# HyperMart 3D v5.0 — Three-Floor Indian Shopping Mall & Multiplex

Interactive Three.js WebGL2 (with optional `?renderer=webgpu`) 3D shopping experience modeled after a modern multi-floor Indian hypermarket, fashion atrium, electronics destination, food court, and multiplex, featuring bilingual English / Tamil (`தமிழ்`) / Hindi (`हिन्दी`) signage and low-end laptop optimization (`Eco` preset + Auto Performance).

## Key Features (v5.0)
- **Floor 1 — Indian Hypermarket & Groceries**: 16 aisles (`s1..s16`), 64 authentic Indian products (Britannia, Parle, Aavin, Amul, Tata Sampann, Aashirvaad, Idhayam, Gold Winner, Maggi, Medimix, Himalaya, Haldiram's), checkouts, and Trolley Bay.
- **Floor 2 — Fashion, Silks & Lifestyle**: Vasthra Silks, Metro Menswear, Kaveri Women & Kids, Aura Footwear/Watches/Perfumes, clothing racks, mannequins, trial rooms with mirrors, and interactive Size/Color variant selection.
- **Floor 3 — TechZone, Appliances, Dakshin Food Court & CinePlex**: Interactive electronics spec sheets, appliance displays, Food Court ordering demo, and CinePlex Multiplex demo pass booking.
- **Three Vertical Transport Modes**:
  - **2 Glass Passenger Elevators** (`[E]` call & interior floor buttons `F1/F2/F3`, full trolley access).
  - **4 Animated Moving Escalators** (trolleys blocked with safety prompt to use lifts).
  - **Switchback Staircases** with landings and handrails (trolleys blocked).
- **320m Nighttime Indian Commercial Street**: Left-hand traffic (hatchbacks, SUVs, sedans, auto-rickshaws, scooters & motorcycles with helmeted riders, city buses, delivery vans), working 3-phase traffic signals, MTC bus stop, Auto stand, ATM kiosk, security booth, and potted palms.

## Running Locally & Testing
```bash
npm install
npm start         # Launches http://localhost:3000
npm test          # Runs all 32 automated tests (V3 + V4 + V5)
node tests/browser_v5.mjs  # Runs Playwright headless Chromium 24-shot & FPS suite
```

## Documentation & Verification Artifacts
- Architecture & Benchmarks: `docs/V5-ARCHITECTURE-AND-BENCHMARKS.md`
- Asset Manifest: `docs/ASSET-MANIFEST.md`
- Browser Benchmark JSON: `docs/browser-test-v5.json`
- Acceptance Screenshots: `docs/screenshots-v5/` (`01`..`24`)
- Backups preserved in parent workspace: `hypermart-3d-v3.zip`, `hypermart-3d-v4.zip`
