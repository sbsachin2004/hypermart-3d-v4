#!/usr/bin/env python3
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
raw = json.loads((ROOT / "raw_assets" / "downloaded_manifest.json").read_text(encoding="utf-8"))

lines = [
    "# HyperMart 3D v4.0 — Asset Attribution & Licensing Manifest",
    "",
    "All assets integrated in HyperMart 3D v4.0 are verified **CC0 1.0 Universal**, **CC-BY-4.0**, **Public Domain**, **CC-BY-SA**, **MIT**, or **original project-authored** assets.",
    "",
    "## 1. Acquired External Assets (HDRIs, PBR Textures, GLB Models, Characters, Audio)",
    "",
    "| Asset ID | Category | Source | License | Author / Credit | Local Path | SHA-256 (prefix) | Source URL |",
    "|---|---|---|---|---|---|---|---|",
]

seen = set()
for item in raw:
    if item["category"] == "model_dep":
        continue
    key = (item["id"], item["local_path"])
    if key in seen:
        continue
    seen.add(key)
    sha = item.get("sha256", "")[:12]
    lines.append(
        f"| `{item['id']}` | {item['category']} | {item['source']} | {item['license']} | {item['author']} | `{item['local_path']}` | `{sha}` | {item['source_url']} |"
    )

lines.extend([
    "",
    "## 2. Project-Authored PBR GLB Models (`scripts/build-custom-glbs.mjs`)",
    "",
    "Authored using `@gltf-transform/core` + Meshoptimizer (`EXT_meshopt_compression` + clearcoat/IOR/PBR materials):",
    "- `public/assets/vehicles/sedan_modern.glb` — Multi-part Sedan with steerable/spinning wheels, alloy rims, brake discs, mirrors, glass, LED lights",
    "- `public/assets/vehicles/suv_modern.glb` — Crossover SUV with wheel assemblies, glass cabin, mirrors, LED lights",
    "- `public/assets/vehicles/hatchback_modern.glb` — 5-door Hatchback with wheel assemblies, glass cabin, mirrors, LED lights",
    "- `public/assets/vehicles/hypermart_van.glb` — HyperMart Express Delivery Van",
    "- `public/assets/vehicles/motorcycle_modern.glb` — Sculpted commuter/delivery motorcycle with top-box, steerable fork, exhaust, LED lights",
    "- `public/assets/models/trolley.glb` — Stainless steel wire supermarket shopping trolley with caster wheels & red push handle",
    "- `public/assets/models/shopping_basket.glb` — Retail hand shopping basket",
    "- `public/assets/models/shopping_bag.glb` — HyperMart kraft paper shopping bag with twisted cord handles",
    "- `public/assets/models/scanner_gun.glb` — Handheld barcode laser scanner",
    "- `public/assets/products/tpl_*.glb` (11 templates) — `tpl_biscuit`, `tpl_chips`, `tpl_chocolate`, `tpl_plastic_bottle`, `tpl_glass_bottle`, `tpl_milk_carton`, `tpl_cardboard_box`, `tpl_rice_bag`, `tpl_detergent`, `tpl_shampoo`, `tpl_cup`",
    "",
    "## 3. Project-Authored Audio Assets (`scripts/generate_audio.py`)",
    "",
    "Physically modeled 22.05 kHz 16-bit PCM WAV assets generated in `public/assets/audio/`:",
    "- `night-ambience.wav`, `traffic-pass.wav`, `engine-idle.wav`, `footstep-tile.wav`, `footstep-asphalt.wav`, `trolley-wheels.wav`, `fridge-hum.wav`, `wrapper-rustle.wav`, `barcode-scanner.wav`, `conveyor-belt.wav`, `receipt-printer.wav`, `shopping-bag.wav`, `announcement-chime.wav`, `store-bgm.wav`",
])

(ROOT / "docs" / "ASSET-MANIFEST.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"Wrote docs/ASSET-MANIFEST.md ({len(seen)} external entries)")
