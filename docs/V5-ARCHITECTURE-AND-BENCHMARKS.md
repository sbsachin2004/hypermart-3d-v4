# HyperMart 3D — Version 5.0 Architecture, Bug Fixes & Benchmarks

## 1. Critical Lighting & Flickering Fix
- **Root causes identified in V4**:
  1. Dynamic `scene.environment` swapping at `z = 21` (`envNight` vs `envIndoor`), causing frame luminance spikes and shader recompiles.
  2. Per-frame `toneMappingExposure` oscillation in `World.frame`.
  3. Aggressive `UnrealBloomPass` threshold blooming white surfaces and HUD reflections.
  4. Shadow map updates and overlapping hardware point lights causing depth shimmer.
- **V5 fixes implemented**:
  - `RendererPipeline.js`: Fixed `ACESFilmicToneMapping` with constant `toneMappingExposure = 1.0`, crisp camera frustum (`near = 0.28`) to prevent z-fighting, and zero post-processing overhead on `Eco`, `Balanced`, and `High` presets (`UnrealBloomPass` restricted cleanly to `Ultra`+ with `threshold: 1.75`, `strength: 0.12`).
  - `EnvironmentBuilder.js`: Single stable PMREM IBL (`environmentIntensity = 0.62`), 5 total hardware lights (`HemisphereLight`, key `DirectionalLight`, floor-tracking interior `PointLight`, entrance marquee `PointLight`, atrium skylight `PointLight`), and non-coplanar slab Y offsets (`-0.12` / `-0.08` / `-0.04` / `-0.008`).

## 2. Three-Floor Indian Mall Layout & Vertical Transport
- **Floor 1 (`y = 0.0`)**: Indian Hypermarket & Groceries — 16 aisles (`s1..s16`), 64 Indian-branded items (`products` with English, Tamil `nameTa`, and Hindi `nameHi`), 3 checkout lanes, and Trolley Bay (`(-5.7, 17)`).
- **Floor 2 (`y = 5.5`)**: Fashion & Lifestyle (`Vasthra Silks`, `Kaveri Women & Kids`, `Metro Menswear`, `Aura Footwear & Perfumes`, clothing racks, mannequins, trial rooms with mirrors, size/color selection).
- **Floor 3 (`y = 11.0`)**: `TechZone Electronics`, `HomePlus Appliances`, `Dakshin Food Court` (interactive demo), and `CinePlex Multiplex & Arcade` (interactive demo).
- **Three Vertical Transport Systems (`PhysicsWorld.js` & `zones.js`)**:
  - **2 Panoramic Glass Elevators** (`lift-west` at `(-10.5, -15.2)`, `lift-east` at `(10.5, -15.2)`): Animated cab elevation, synchronized sliding doors, closed-door shaft barriers, and full shopping trolley support.
  - **4 Animated Moving Escalators** (`F1 <-> F2` and `F2 <-> F3`): Smooth carrier physics and moving instanced steps. Shopping trolleys blocked with *"For your safety, please use the lift when travelling with a shopping trolley."*
  - **Grand Switchback Staircases**: Multi-flight landings (`y = 2.75`, `y = 8.25`), handrails, and trolley restriction.

## 3. Watertight Indian Traffic & Grounded Greenery
- **Vehicles (`TrafficSystem.js`)**: Uses watertight `-Z`-forward `indian_hatchback.glb`, `indian_suv.glb`, `indian_sedan.glb`, `indian_autorickshaw.glb`, `indian_scooter.glb`, `indian_motorcycle.glb`, `hypermart_delivery_van.glb`, and `indian_city_bus.glb` on Indian left-hand traffic lanes (`z = 32.8..43.2`, cross avenue `x = 46.8..53.2`) with 3-phase traffic signals, brake lights, indicators, wheel spin, active drivers in moving vehicles, and helmeted riders on every moving two-wheeler.
- **Greenery (`EnvironmentBuilder.js`)**: Indoor plants (`anthurium_botany_01`, `calathea_orbifolia_01`, `fern_02`) are seated into ceramic pots (`pot_ceramic.glb`), and exterior palm trees (`palm_tree.glb`) sit inside raised granite tree pits via `Box3` grounding (`groundToY`).

## 4. Measured Automated & Browser Performance Benchmarks

> **Environment Disclosure**: Browser metrics below were measured in **Headless Chromium (1366×768)** using Chromium's **SwiftShader software rasterizer** via Playwright (`docs/browser-test-v5.json`), not on a physical Tamil Nadu Government low-power laptop. Real hardware GPUs/iGPUs will exhibit different thermal/driver profiles; `Eco` preset + Auto Performance mode (< 22 FPS automatic fallback) is designed specifically for low-RAM / integrated GPU laptops.

- **Startup to interactive 3D world**: `10,895 ms`
- **Glass Lift floor transition (`F1 -> F2`)**: `2,637 ms`
- **Console errors / HTTP failures / Page errors**: `0 / 0 / 0` across all 24 captured acceptance views

| Preset | Avg FPS | 1% Low FPS | Frame Time (ms) | Draw Calls | Triangles | Shadows | Bloom |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Eco (`performance`) | **89 FPS** | **60 FPS** | 11.2 ms | 386 | 84,638 | Off | Off |
| Balanced | **59 FPS** | 28 FPS | 17.1 ms | 848 | 694,840 | On | Off |
| High | **49 FPS** | 28 FPS | 20.4 ms | 829 | 691,446 | On | Off |

- **Texture Optimization (`scripts/optimize_v5_textures.py`)**: Downsampled 19 oversized 2K textures to progressive <=1024px JPGs, saving **16.26 MB** across `public/assets/textures` while preserving path compatibility.
- **Floor-Scoped Culling**: `Eco` preset culls inactive floor prop groups (`Floor1Group`, `Floor2Group`, `Floor3Group`, `Exterior320mGroup`) to cut draw calls from `848` down to `386` and triangles from `694,840` down to `84,638`.
