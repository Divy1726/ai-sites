# CHROME & THUNDER — 3D car model credit

## Model used

| Field | Value |
|---|---|
| Model | "Streamline Coupe" — late-1930s silver fastback coupe (rounded nose, faired lamps, pontoon wings, rear wheel skirts, sloping tail) |
| Author | vinish.dev |
| Source page | https://vinish.dev/free-3d-models/classic-cars |
| Direct file | https://vinish-models.pages.dev/classic-cars/streamline-coupe.glb |
| Licence | Creative Commons Attribution 4.0 International (CC BY 4.0) — https://creativecommons.org/licenses/by/4.0/ |
| Licence allows | Commercial use, modification and redistribution, with attribution |
| Embedded in repo | `src/chrome/three/carModel.js` (base64 GLB — the GitHub snapshot push rejects binary files, so the GLB is embedded as text, same pattern as `src/regnant/regnant-images.js`) |
| SHA-256 of source GLB | `0e5704e54dbdccd8b6991d9ffd175d0e1464bdb12135c36613aadb4c7f3b37d0` |
| Copyright (from glTF `asset.copyright`) | `"Streamline Coupe" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0` |

## Attribution text (add to the site footer)

> 3D car model: "Streamline Coupe" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0

## Verified stats (inspected 2026-12-02 with `@gltf-transform/cli inspect` + `validate`, and a GLB JSON parser)

| Field | Value |
|---|---|
| Format | glTF 2.0 binary (`.glb`), single self-contained file |
| Size before compression | 1,113,884 bytes (1.06 MB) |
| Size after compression | n/a — no compression applied; 1.11 MB was already well under target, so the original file is embedded as-is |
| Embedded JS size | `carModel.js` is 1,488,156 bytes total (base64 string 1,485,180 chars) — under the ~5 MB target |
| Triangles | 50,933 rendered (39,861 body + 4 × 2,768 wheel); 42,629 unique-mesh tris |
| Meshes | 2 (`Streamline_Coupe`, `Wheel_FL` instanced 4×) |
| Materials | 21 PBR materials, incl. `Paint_Silver`, `Chrome`, `Glass`, `Leather_Red`, `Dash_Wood`, `Tyre`, `Whitewall`, `Wheel_Rim`; uses `KHR_materials_clearcoat` (supported by three.js r170 stock) |
| Textures | 4, all embedded (JPEG, ≤ 512×512): `rubber`, `rubber_normal`, `dashWood`, `dashWood_normal` |
| Scale / orientation | Real-world metres, +Y up, facing +Z, wheels on y = 0; bounding box 1.74 m wide × 1.69 m high × ~4.8 m long |
| Validation | `gltf-transform validate`: no errors, no warnings, no hints |
| Runtime decoder | None — plain GLB, loads with stock `GLTFLoader` (`parseAsync` on the decoded base64). No Draco, no meshopt, no CDN decoder needed |

## Separable parts

- **Separate nodes (yes):** the 4 wheels only —
  `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` (each pivots at its hub, so they can spin and the fronts can steer).
- **Merged single body mesh:** everything else — body, doors, hood, grille, wings, running boards, lamps, bumpers, glass, seats, steering wheel, dashboard — is ONE mesh (`Streamline_Coupe`) split into 18 material groups (primitives), not separate nodes.
- **Consequence for the site:** the existing 14-part "anatomy explode" cannot be driven from this model's nodes as-is — only the wheels can explode off. Options: (a) keep the explode on the procedural car for that section and use the real model for the hero/garage orbit views; (b) explode by material group (split the body mesh's 18 primitives into separate meshes at load time); (c) recolour/repaint via the named `Paint_Silver` material (easy — change `baseColorFactor`).

## Honest notes

- The model is a **generic period-style design, not a real Bugatti** — no badges, logos, number plates or real make. The author states the 12 classic cars are "generic designs of our own in the style of the period … made in code by vinish.dev". It is a real, self-contained GLB asset (not runtime procedural geometry), but it was authored in code rather than hand-modelled in Blender or scanned from a real car.
- No changes were made to the model (no recolour, no decimation). If it is recoloured or edited later, the CC BY credit must note the change, e.g. `"Streamline Coupe" by vinish.dev, CC BY 4.0 — recoloured`.

## Alternate (same licence, same source — one-command swap)

**"Vintage Coupe"** (early-1930s blue two-door, black roof, vee grille, wire wheels with whitewalls, deep wings, long deck, spare on the tail) — arguably the more literal "1930s coupe", with a cloth interior and 6 embedded textures.

- Direct file: https://vinish-models.pages.dev/classic-cars/vintage-coupe.glb
- 1,310,008 bytes; 53,967 tris rendered (42,383 body + 4 × 2,896 wheel); 22 materials; 6 embedded textures; same node layout (merged body + 4 wheel nodes); validates clean; SHA-256 `bd3ec6372a012e1814f55d918972e235799e8420d47244d1d56336b641ab88d7`.
- Swap = download that file and regenerate `carModel.js` the same way (base64 + update `CAR_MODEL_INFO` + this file).

## Sources tried (search log, 2026-12-02)

| # | Source | Outcome |
|---|---|---|
| 1 | **vinish.dev — Free Classic Car 3D Models 1920s–40s** (https://vinish.dev/free-3d-models/classic-cars) | ✅ USED. 12 models, CC BY 4.0, no login, direct GLB links on a public CDN. Streamline Coupe + Vintage Coupe downloaded and fully inspected (see above). |
| 2 | **Sketchfab** (CC-licensed vintage cars, e.g. "Bugatti Old Wrecked" by abhayexe, CC-BY, 368k tris) | ❌ SKIPPED — download requires a logged-in account. Verified: `GET https://api.sketchfab.com/v3/models/<uid>/download` with no credentials returns `401 {"detail":"Authentication credentials were not provided."}`. No credentials were requested or used, per task instructions. |
| 3 | **Poly Pizza / Quaternius** (Cars Bundle, https://poly.pizza/bundle/Cars-Bundle-FE5IWe6OMk; https://quaternius.com/packs/cars.html) | ❌ Not used. CC0 licence is clean, but: the search API requires an API key (`{"error":"You need an API key to do that dingus"}`); quaternius.com itself ships only FBX/OBJ/.blend (no GLB); and the cars are stylised low-poly toy-like models — wrong look for an elegant classic showcase. |
| 4 | **KhronosGroup glTF Sample Assets** (https://github.com/KhronosGroup/glTF-Sample-Assets) | ❌ Not used. `CarConcept.glb` is 11,778,688 bytes, CC BY 4.0, but a futuristic concept car with Khronos logos — wrong era/style. `ToyCar.glb` is CC0, 5,422,412 bytes, 108.9k tris — a toy car, wrong style. |
| 5 | **3DAssets.dev** — "1970s long-tail prototype" (https://3dassets.dev/assets/endurance-and-gt-paddock-classic-long-tail-prototype-8f18a59a, direct GLB https://cdn.3dassets.dev/assets/14840/v1/model.glb) | ⚠️ FALLBACK ONLY. CC0, downloaded + inspected: 331,220 bytes, 8,844 tris, fully separable nodes (doors, bonnet, 4 wheels with pivots) — but a 1970s race prototype, not a 1930s–60s elegant coupe, and only 8 flat-colour materials with **zero textures**. Kept as a spare; not used. |
| 6 | **GitHub / itch.io — Scitizia Rally Fleet 64** (89 low-poly rally cars, CC0, https://github.com/kayquer/scitizia-frota-64) | ❌ Not used. Cars are 1974–2010 fictional rally cars, 2,844–4,506 tris each, toy/retro look — wrong era and wrong fidelity. |
| 7 | **CGTrader** — free "Bugatti Atlantic" (https://www.cgtrader.com/free-3d-models/car/concept-car/bugatti-atlantic-1475be4b-45ec-4296-b5ac-9572597ecfda) | ❌ Not used. Listed as FBX only (would need Blender to convert; Blender is not installed here), the page sits behind a bot-check (HTTP 202) and downloads require a CGTrader account; free-licence redistribution terms not verifiable from the listing. |
| 8 | **1DesignTool "Vintage car"** (wedding-venue kit, free commercial use) | ❌ Not used. A 1930s open-tourer, but an AI-generated low-poly wedding prop (4,028 tris, flat palette) — wrong fidelity for the hero car. |

No Blender is installed on this machine (`which blender` → not found), so no conversion/decimation was needed or performed. No `npm install` of dev dependencies was needed (`npx -y @gltf-transform/cli` ran without installing into the repo; `package.json` untouched).

## What is still NOT done (for the parent agent / next step)

- ROUND 5 (2026-12-02, local only, not pushed): the model IS now wired in —
  `src/chrome/three/realCar.js` loads it (one shared template, one clone
  per canvas) and all five canvases (Hero, Garage, Anatomy, Speed, Outro)
  render the real GLB; the procedural `carBuilder.js` was deleted (its
  studio helpers moved to `three/studio.js`). Anatomy explodes the body
  by material group + the 4 wheel nodes. The Garage is scroll-driven
  (pinned stage, scroll steps through the 12 cars). Attribution is in
  the Chrome footer. Verified in headless Chromium (SwiftShader) 2026-12-02:
  hero/garage/speed/outro render the real car, garage scroll steps all 12
  cars (12 distinct paints), ring at rest has zero visible neighbour pixels,
  anatomy explode measures exact (glass 2.8, body 2.0, wheels 2.317, flash
  peak 7.61, reassembles to 0), mobile 390px no overflow. Two round-5 bugs
  found by the probe and FIXED in-session: (1) anatomy split crashed —
  `Streamline_Coupe` is a Group in the three.js scene (mesh + wheel
  children), not the mesh; the split now finds the mesh by its Paint_Silver
  material; (2) the ring's active card blew up to 1204px through the 1400px
  perspective at radius 900 — card width cut 430→280px desktop, 300→240px
  mobile (renders 784px, fits the 920px stage). Also fixed: anatomy camera
  path (was farthest when assembled — car at ~30% of stage; now close on
  assembled, pulls back as parts explode). See the round-5 report for the
  full numbers and the honest visual verdict.
- The anatomy-explode limitation above (wheels only) is a product decision, not a blocker for hero/garage views.
- Not pushed (per task — local only).
