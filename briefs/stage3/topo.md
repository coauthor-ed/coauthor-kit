# Stage 3 guide: topographic contours & slope profiles (Component: SimTopo)

Full-bleed `680x520` `SimScene` (`static SETTING = 'lab'`) cartography renderer for analytical contour landforms with a live draggable `A -> B` terrain cross-section profile slicer and a side-by-side steep escarpment vs gentle dip slope gradient lab. Read `canvas.md` first.

## Start from
- `examples/simulations/geo/TopoShowcaseScene.js` (SimScene: 5 analytical contour landforms with hypsometric tinting and draggable `A`/`B` transect pins, plus a linked curved-ridge contour-spacing vs profile-angle gradient lab).

## Rules
- **Cartographic Laws Locked in Spec:**
  - `elevationAt` & `topoSpec`: 5 analytical surfaces (`conical-hill`, `saddle-col`, `v-valley`, `escarpment`, `plateau`) with exact marching-squares contour rings at fixed `contourIntervalM` (default `20 m`, index contours every `100 m`). In `v-valley`, V-shaped contours strictly point upstream toward higher elevation.
  - `sampleProfileAB`: exact `VI = |h(B) - h(A)|`, `HE = dist(A, B)`, and `Gradient = 1 in (HE / VI)`.
  - `slopeGradientSpec`: links steep escarpment contour crowding directly to high profile angle (`1 in N` gradient) vs wide gentle dip contours at identical `VI`.
- **Learner-First UX:** Cache marching-squares contours per landform while updating `sampleProfileAB` live during pin drag; trigger `celebrate()` once after dragging `A`/`B` or reaching extreme scarp-vs-dip contrast. Sync host controls on `pointerUp()`.

## Exports
- `simulations/base/kit/SimTopoSpec.js`: `TOPO_LANDFORMS`, `elevationAt`, `valleyStreamU`, `sampleProfileAB`, `contourMapSpec`, `slopeGradientSpec`, `topoSpec`
- `simulations/base/kit/SimTopoCanvas.js`: `drawTopo(ctx, c, spec, rect, t, o) -> { mapRect?, pinAHandle?, pinBHandle? }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimTopoSpec.js
  TOPO_LANDFORMS
  valleyStreamU(v)  - Centerline u-coordinate of the incised river in the v-valley landform.
  elevationAt(landformId, u, v, params = {})  - Exact analytical elevation in meters for normalized map coords u, v in [0, 1].
  sampleProfileAB(landformId, pinA, pinB, opts = {})  - Sample elevation profile along transect line A(u1,v1) -> B(u2,v2).
  contourMapSpec(params = {})  - Build contour map + live A-B profile spec for Beat 0.
  slopeGradientSpec(params = {})  - Beat 1: Side-by-side Slope Gradient Lab (Steep Escarpment vs Gentle Dip Slope).
  topoSpec(kind, params = {})  - Unified dispatcher.

# simulations/base/kit/SimTopoCanvas.js
  drawTopo(ctx, c, spec, rect, t = 0, o = {})  - Unified dispatcher for SimTopoCanvas.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimTopoSpec + SimTopoCanvas use - <why>`.
