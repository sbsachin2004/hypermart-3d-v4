# V2 change record

- `public/upgrade.js`: procedural environment, cars, door panels, stylized character geometry, graphics presets, manual billing state.
- `public/world.js`: night spawn, exterior boundary and portal, 4096×4096 combined Canvas atlas, material swatches, revised lighting shader, adaptive resolution, product shapes, aspect-aware trolley camera, peer/NPC rendering, scan animation, 8K capture request.
- `public/audio.js`: opt-in Web Audio synthesis with positional cues and volumes.
- `public/app.js`: checkout guidance and manual/assisted/skip scanning, graphics and camera controls, capture, session-position polling, audio hooks; original cart/auth/checkout preserved.
- `server.mjs`: additive in-memory presence API with bounds, expiry and cap; no change to order/price validation.
- `tests/upgrade.test.mjs`, `tests/api.test.mjs`: additional logic and API checks.
- `tests/browser_v2.py`: local browser verification script, blocked by managed Chromium here.

Original archive `marketwalk-3d-source.zip` is unchanged. No original customer database was supplied in the archive. Branding uses the requested HyperMart name; identifiers retained for compatibility. See README for incomplete features.
