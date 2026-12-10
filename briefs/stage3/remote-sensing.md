# Stage 3 guide: remote sensing, FCC & GIS layer stack (Component: SimRemoteSensing)

Full-bleed `680x520` `SimScene` (`static SETTING = 'lab'`) geospatial renderer for True-Color `RGB` vs Standard False-Color Composite `FCC (NIR-R-G)` band mixing with live spectral reflectance curves & `NDVI`, animated polar-orbiting `Whiskbroom` vs `Pushbroom` scanners, and an isometric 4-layer GIS thematic overlay stack. Read `canvas.md` first.

## Start from
- `examples/simulations/geo/RemoteSensingShowcaseScene.js` (SimScene: organic painted satellite landscape with draggable `RGB | Standard FCC` vertical split-wipe curtain and NDVI mode alongside live spectral reflectance curves, detailed polar-orbiting spacecraft with Whiskbroom mirror vs Pushbroom linear CCD swath scanner & Dwell/SNR telemetry HUD, and an interactive isometric GIS layer stack collapsing smoothly into a composite suitability map).

## Rules
- **Remote Sensing & GIS Principles Locked in Spec:**
  - `SPECTRAL_SIGNATURES` & `bandCompositeSpec`: healthy vegetation absorbs Red (~6%) and reflects high NIR (~74%, `NDVI ~ +0.85`), turning crimson red in Standard FCC `(NIR, R, G)`; clear water absorbs NIR (~1%, `NDVI ~ -0.60`), turning dark black; urban concrete appears cyan-grey.
  - `scannerSpec`: Whiskbroom sweeps one IFOV spot across-track with an oscillating mirror (short dwell), whereas Pushbroom images the full swath width simultaneously with a linear CCD array (no moving scan mirror, high SNR).
  - `gisStackSpec`: tracks 4 raster/vector thematic layers (`dem`, `drainage`, `roads`, `landcover`) and audits composite suitability completion when all 4 layers are combined.
- **Theme Token Discipline:** Transform satellite RGB <-> FCC colors strictly via closed `SimLook` tokens (`c.s3`, `c.s6`, `c.accent`, `c.s2`, `c.s7`, `c.bgDeep`) and `mix`/`darken`/`lighten` -- zero hardcoded hex or rgb literals.
- **Learner-First UX:** Start in True Color `RGB`, `Whiskbroom`, and exploded 2-layer GIS stack so switching to Standard FCC, toggling Pushbroom CCD, and combining all 4 GIS layers trigger crisp `celebrate()` milestones.

## Exports
- `simulations/base/kit/SimRemoteSensingSpec.js`: `SPECTRAL_BANDS`, `SPECTRAL_SIGNATURES`, `SIGNATURE_ORDER`, `computeNdvi`, `bandCompositeSpec`, `scannerSpec`, `gisStackSpec`, `remoteSensingSpec`
- `simulations/base/kit/SimRemoteSensingCanvas.js`: `drawRemoteSensing(ctx, c, spec, rect, t, o) -> { hotspots?, layerHits? }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimRemoteSensingSpec.js
  SPECTRAL_BANDS
  SPECTRAL_SIGNATURES = { vegetation, water, soil, urban }
  SIGNATURE_ORDER
  computeNdvi(nir, red)  - Exact Normalized Difference Vegetation Index: (NIR - R) / (NIR + R).
  bandCompositeSpec(params = {})  - Beat 0: True-Color RGB [R,G,B] vs Standard False-Color Composite FCC [NIR,R,G] + live NDVI & Spectral Reflectance Curves.
  scannerSpec(params = {})  - Beat 1: Whiskbroom (oscillating mirror) vs Pushbroom (linear CCD array) orbital scanner.
  gisStackSpec(params = {})
  remoteSensingSpec(kind, params = {})  - Unified dispatcher.

# simulations/base/kit/SimRemoteSensingCanvas.js
  drawRemoteSensing(ctx, c, spec, rect, t = 0, o = {})  - Unified dispatcher for SimRemoteSensingCanvas.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimRemoteSensingSpec + SimRemoteSensingCanvas use - <why>`.
