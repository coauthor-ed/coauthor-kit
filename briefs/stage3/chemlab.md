# Stage 3 guide: chemistry and biotech lab bench (Component: ChemLab)

High-school laboratory apparatus on Canvas2D, composed on `SimGlass.js` with the same Quill material grammar (chunky rounded silhouette, flat fill, one cushion shade, top-left highlight, darker rim). Read `canvas.md` first.

## Start from
- `examples/simulations/science/ChemLabShowcaseScene.js` (SimScene: titration, distillation, TLC & osmometer, Petri disc-diffusion + 96-well ELISA + centrifuge).

## Rules
- Draw on the kit's `lab` backdrop; never invent raw hex colours (pass resolved `c` colours from `readSimColors()`).
- Always pair glassware (`glassBox` / `drawGlass`) with `drawReactionState` inside `g.inner` before `drawGlassFront` so bubbles, precipitates, and fumes sit cleanly behind the glass specular highlight.
- Pass deterministic seeds (integer) to `drawPetriDish` so colony positions are resume-safe and reproducible.
- Keep glow strictly on active flames or highlighted focus beats.

## Exports (`simulations/base/kit/SimChemLab.js`)
- Heating and mounting: `drawBurner(ctx, c, x, y, o)`, `drawRetortStand(ctx, c, x, y, h, o)`, `drawWireGauzeTripod(ctx, c, x, y, w)`
- Glassware and measurement: `drawCorkTube(ctx, c, g, o)`, `drawLiebigCondenser(ctx, c, x0, y0, x1, y1, o)`, `drawBurette(ctx, c, x, y, h, o)`, `drawThermometer(ctx, c, x, y, h, o)`, `drawManometer(ctx, c, x, y, o)`, `drawCalorimeter(ctx, c, x, y, w, h, o)`, `drawOsmometer(ctx, c, x, y, w, h, o)`
- Analytical and biotech bench: `drawTlcPlate(ctx, c, x, y, w, h, o)`, `drawPetriDish(ctx, c, x, y, r, o)`, `drawMicroplate96(ctx, c, x, y, w, h, o)`, `drawCentrifuge(ctx, c, x, y, r, o)`, `drawPressureFilter(ctx, c, x, y, w, h, o)`
- Inside-vessel states: `drawReactionState(ctx, c, g, o)` (bubbles, precipitate, fumes, indicator tint)

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimChemLab.js
  drawBurner(ctx, c, x, y, o = {})  - Bunsen burner resting on bench at (x, y) bottom centre. o: { flame = 0.75 (0..1), airHole = 'open' (blue) | 'closed' (yellow), t = 0, h =...
  drawRetortStand(ctx, c, x, y, h, o = {})  - Retort stand with weighted base, vertical rod, bossheads, clamps and optional ring. (x, y) is the rod foot on the bench;
  drawWireGauzeTripod(ctx, c, x, y, w, o = {})  - Tripod stand with wire gauze mat and ceramic heat diffuser centre. (x, y) is the top-centre supporting surface; w is top ring width.
  drawCorkTube(ctx, c, g, o = {})  - Rubber or cork stopper fitted snugly into a SimGlass vessel neck + 1 or 2 bent delivery tubes + optional gas collector jar.
  drawLiebigCondenser(ctx, c, x0, y0, x1, y1, o = {})  - Liebig condenser from (x0, y0) (vapour inlet) to (x1, y1) (distillate outlet).
  drawBurette(ctx, c, x, y, h, o = {})  - Graduated titration burette: top-centre (x, y), total height h. Real burette scale: 0 mL at top, maxMl (50) at bottom;
  drawThermometer(ctx, c, x, y, h, o = {})  - Laboratory glass thermometer: top-centre (x, y), total height h.
  drawManometer(ctx, c, x, y, o = {})  - U-tube open-end manometer with pressure height shift deltaH and optional gas bulb. (x, y) is top-centre of the U-tube.
  drawCalorimeter(ctx, c, x, y, w, h, o = {})  - Cutaway insulated calorimeter vessel with inner copper cup, stirrer, thermometer & optional heating coil.
  drawOsmometer(ctx, c, x, y, w, h, o = {})  - Thistle-funnel osmometer standing inside a solvent beaker with semi-permeable membrane (SPM). (x, y, w, h) is the outer beaker box;
  drawTlcPlate(ctx, c, x, y, w, h, o = {})  - Thin-Layer Chromatography (TLC) plate with solvent front, baseline, coloured spots and live Rf caliper bracket.
  drawPetriDish(ctx, c, x, y, r, o = {})  - Top-down glass Petri dish: 'disc-diffusion' (antibiotic zones of inhibition), 'streak' (4-quadrant isolation), 'pour', or 'spread'.
  microplateHit(x, y, w, h, px, py)  - Pure hit-test for drawMicroplate96(x, y, w, h) at point (px, py). Returns { r: 0..7, c: 0..11, well: 'A1'..'H12' } or null.
  drawMicroplate96(ctx, c, x, y, w, h, o = {})  - 96-well ELISA / MTT microplate (8 rows A-H x 12 columns 1-12) with absorbance intensity and click/hover hit testing.
  paintSpunTube(ctx, c, x, y, w, h, o = {})  - Stratified spun sample tube (promoted from CentrifugeBenchKit.js): glass tube + concave meniscus + two-ended settling strata (light super...
  drawCentrifuge(ctx, c, x, y, r, o = {})  - Benchtop centrifuge (upgraded with CentrifugeBenchKit.js Quill chassis + paintSpunTube). (x, y) is centre, r is housing radius.
  drawPressureFilter(ctx, c, x, y, w, h, o = {})  - Membrane pressure filtration cross-section (MF / UF / NF / RO pores vs solute sizes).
  drawReactionState(ctx, c, g, o = {})  - Reaction state overlays inside any SimGlass glassBox() g: effervescence bubbles, settling precipitate, vapour/fumes, and optional pH tint.
  drawChromatoColumn(ctx, c, x, y, w, h, o = {})  - Gravity-fed Column Chromatography apparatus (promoted from ChromatoColumn.js): upright glass column with silica/alumina packing, fibrous ...
  CANAL_GASES  - Gas presets for drawDischargeTube (relative e/m deflection bendFactor).
  drawDischargeTube(ctx, c, x, y, w, h, o = {})  - Cathode / Canal-Ray Glass Discharge Tube (promoted from DischargeTube.js): left-to-right glass tube with solid anode (+), perforated cath...
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimGlass + SimChemLab use - <why>`.
