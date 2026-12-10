# Stage 3 guide: ray optics, dispersion and human eye (Component: Optics)

Parametric optical bench adhering strictly to the New Cartesian Sign Convention: spherical concave/convex mirrors, convex/concave thin lenses, 2-lens instruments (microscope/telescope), glass slab lateral shift, prism Snell deviation & VIBGYOR dispersion, optical fibre TIR, and Human Eye refractive defects + corrective lenses. Read `canvas.md` first.

## Start from
- `examples/simulations/science/OpticsBenchShowcaseScene.js` (SimScene: direct-drag object arrow on Mirror/Lens optical bench with New Cartesian sign ruler, Prism Snell dispersion + spectrum strip, Human Eye myopia/hypermetropia correction).

## Rules
- **New Cartesian Sign Convention Lock:** Light travels left -> right; pole `P` / optical centre `O` is at `(0, 0)`; left is `(-)`, right is `(+)`; above axis is `(+)`, below is `(-)`.
- Mirror formula: `1/v + 1/u = 1/f`, `m = -v/u`. Lens formula: `1/v - 1/u = 1/f`, `m = +v/u`.
- Always draw real light rays solid with directional chevrons and virtual back-extensions dashed.
- Support direct pointer dragging of the object arrow (`static DRAGGABLE = true` + `SimDrag`) and prism incident ray alongside sliders; always call `this.requestUiUpdate?.()` on `pointerUp()` so host sliders stay synced. Start Eye defect beats UNCORRECTED so snapping the spectacle lens onto the retina earns `celebrate()`.

- **Pre-formula / qualitative ray-diagram lessons (DEFAULT = `opticsBenchSpec` + `drawOpticsBench`):** `opticsBenchSpec` works in **design pixels** (e.g. `f: 90` px, `u` from `object.x - elem.x`), NOT centimetres! Use `opticsBenchSpec` + `drawOpticsBench` for ALL standard mirror/lens zone benches (including pre-formula lessons and `mini-game@1` optics challenges):
  ```js
  const spec = opticsBenchSpec({ elements: [{ kind: 'convex-lens', x: 340, f: 85 }], object: { x: 140, h: 56 }, axisY: 205 });
  const { objectHandle } = drawOpticsBench(ctx, c, spec, { showFormula: false, showSignRuler: false, units: 'f', showScreen: true, zoneLabel: 'Beyond 2F1', t });
  ```
- **Geometry invariant (mandatory when composing primitives manually):** Only drop down from `drawOpticsBench` for phenomena it cannot draw (half-covered aperture occlusion, parallel sunlight burning paper, flat-to-curved morphing). Always set `static SETTING = 'lab'`, place `axisY` at `205-230`, and place `railY` at `378-390` (at least `140 px` below `axisY` so 176 px lenses and inverted images NEVER punch through the rail).

## Exports
- `simulations/base/kit/SimOpticsSpec.js`:
  - `opticsBenchSpec(cfg)` - unified spec for mirrors, thin lenses, 2-lens chains, prism, slab, fibre, and human eye
  - `solveParaxialElement(kind, u, f, hObj)` - exact `{ u, v, f, R, m, hImg, isReal, nature, size }`
  - `solvePrism({ apexDeg, n, incidentDeg })` - Snell `{ r1, r2, e, delta, deltaMin, isMinDeviation, dispersionSpectrum }`
  - `solveSlab({ thickness, n, incidentDeg })`, `solveOpticalFibre({ nCore, nClad, launchDeg })`, `solveHumanEye({ defect, corrected })`
- `simulations/base/kit/SimOpticsCanvas.js`:
  - `drawOpticsBench(ctx, c, spec, o)` - full bench; options: `{ railY, height, draggable, showHeader, title, showSignRuler, showFormula, showChips, units: 'cm'|'f'|'zones', zoneLabel, showScreen, objectLabel }`
  - `drawPrismBench(ctx, c, prismSol, rect)`, `drawHumanEye(ctx, c, eyeSol, rect)`
  - Composable primitives (use whenever a scene needs custom geometry): `drawOpticalBackdrop`, `drawThinLens`, `drawMirror`, `drawRaySegment`, `drawArrowObj`, `drawSignRuler`, `drawSpectrumStrip`, `wavelengthColor`, `SPECTRA`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimOpticsSpec.js
  DISPERSION_BANDS
  solveParaxialElement(kind, u, fRaw, hObj = 40)  - Exact New Cartesian single-element solver (mirrors & thin lenses).
  solvePrism({ apexDeg = 60, n = 1.5, incidentDeg = 48 } = {})  - Exact Snell prism refraction + deviation + minimum deviation + VIBGYOR dispersion.
  solveSlab({ thickness = 60, n = 1.5, incidentDeg = 45 } = {})  - Exact rectangular glass slab Snell refraction & lateral shift.
  solveOpticalFibre({ nCore = 1.52, nClad = 1.4, launchDeg = 22 } = {})  - Exact optical fibre critical angle & Total Internal Reflection (TIR) bounce solver.
  solveHumanEye({ defect = 'normal', corrected = false } = {})  - Human Eye accommodation & refractive defect solver (normal, myopia, hypermetropia, presbyopia).
  opticsBenchSpec(cfg = {})  - Unified parametric optical bench specification factory.

# simulations/base/kit/SimOpticsCanvas.js
  LAMBDA_MIN = 380
  LAMBDA_MAX = 700
  SPECTRA
  lambdaToFrac(nm)
  wavelengthColor(c, nm)
  drawSpectrumStrip(ctx, rect, c, opts = {})  - Framed dark spectroscope screen with bloom emission lines & nm wavelength ruler.
  drawOpticalBackdrop(ctx, c, w = 680, h = 520, opts = {})  - Quiet dot-grid optics world + grounded metallic optical rail with millimetre ticks.
  drawThinLens(ctx, c, x, y, h = 176, opts = {})
  drawMirror(ctx, c, x, y, h = 176, opts = {})
  drawRaySegment(ctx, c, pts, opts = {})
  drawArrowObj(ctx, c, x, yBase, height, opts = {})
  drawSignRuler(ctx, c, originX, y, xMin, xMax)  - New Cartesian Sign Ruler integrated into the grounded optical bench.
  drawOpticsBench(ctx, c, spec, o = {})  - Full 680x520 (or custom o.height) Quill Optical Bench for spherical mirrors & thin lenses.
  drawPrismBench(ctx, c, prismSol, rect, opts = {})  - Full promoted SpectrumApparatus.js Quill prism bench: Lamp Housing -> Collimating Slit -> 4-Layer Upright Glass Prism on Brass Stand -> 1...
  drawHumanEye(ctx, c, eyeSol, rect)  - Rich anatomical Quill Human Eye cross-section with cornea, iris, ciliary muscles, retina & spectacle correction.
```
Key option shapes (no need to read raw `SimOptics*.js`):
- `opticsBenchSpec({ elements: [{ kind: 'convex-lens'|'concave-lens'|'concave-mirror'|'convex-mirror', x: 340, f: 90, h?: 186 }], object: { x: 140, h: 64 }, axisY?: 205, bounds?: { xMin: 36, xMax: 644 } })` -> `{ elements, axisY, bounds, object, image, solution, rays }`
- `drawThinLens(ctx, c, x, axisY, h, { kind: 'convex-lens'|'concave-lens', railY, glow })`; `drawMirror(ctx, c, x, axisY, h, { kind: 'concave-mirror'|'convex-mirror', railY })`
- `drawRaySegment(ctx, c, pts, { tone, style: 'solid'|'dashed', width, glow, arrows })`; `drawArrowObj(ctx, c, x, axisY, h, { tone, draggable, railY, t, glow, dashed, label }) -> { x, y, r }`

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimOpticsSpec + SimOpticsCanvas use - <why>`.
