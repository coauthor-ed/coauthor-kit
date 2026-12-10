# Stage 3 guide: cell division, crossing-over & ploidy (Component: CellDiv)

Living 4-layer Quill `SimScene` microscopic cell-division renderer with smooth `animT` phase kinematics, banded X-shaped chromosomes, pinching cell contours, twin centrosome asters, kinetochore fibers attached directly to centromeres, draggable physical X-chiasma crossing-over, plant cell-plate vs animal furrow cytokinesis, interactive nondisjunction spindle-jamming, and locked `2n->n` & `2C->4C->2C->C` accounting. Read `canvas.md` first.

## Start from
- `examples/simulations/science/CellDivShowcaseScene.js` (SimScene: Meiosis starting in Prophase I Pachytene with draggable golden X-chiasma handle, Animal vs Plant Mitosis cytokinesis, and interactive Nondisjunction Lab where tapping a homologue jams its kinetochore spindle to pull both copies to one pole).

## Rules
- **Ploidy & DNA Sync Invariant:** Always read `spec.ploidyLabel`, `spec.dnaLabel`, `spec.chromosomesPerCell`, and `spec.chromatidsPerCell` directly from `cellDivSpec()` so text counters can never contradict the drawn chromatids (`S` doubles DNA `2C->4C` without changing `2n`; `A1` separates homologues keeping centromeres intact; `T1` is haploid `n` yet still `2C`).
- **Plant vs Animal Cytokinesis:** Use `cellType: 'plant'` for rigid cellulose cell wall + outward centrifugal phragmoplast cell plate; `cellType: 'animal'` for inward centripetal cleavage furrow.
- **Learner-First UX:** Start Meiosis in Prophase I before crossover so dragging the golden X-chiasma ring (`requestUiUpdate()` on `pointerUp()`) and stepping through to `T2` lets learners discover 2 parental + 2 recombinant gametes (`celebrate()` once). Never build static life-cycle pie figures as simulation beats.

## Exports
- `simulations/base/kit/SimCellDivSpec.js`: `MITOSIS_PHASES`, `MEIOSIS_PHASES`, `cellDivSpec(cfg)`, `lifeCycleSpec(kind)`
- `simulations/base/kit/SimCellDiv.js`: `pairColor`, `drawLivingCell`, `drawCellDivStage(ctx, c, spec, rect, o) -> { chiasmaHandle, jamTarget }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimCellDivSpec.js
  MITOSIS_PHASES = ['G1', 'S', 'P', 'M', 'A', 'T']
  MEIOSIS_PHASES
  cellDivSpec(cfg = {})
  lifeCycleSpec(kind = 'haplo-diplontic')

# simulations/base/kit/SimCellDiv.js
  pairColor(c, pairIdx, side = 0)
  drawLivingCell(ctx, c, cx, cy, rx, ry, o = {})  - Living 4-layer microscopic cell contour (animal pinching furrow or plant rigid wall + cell plate).
  drawCellDivStage(ctx, c, spec, rect, o = {})  - Full-stage 640x385 living cell division renderer with smooth phase tweening `animT` (0..1) so chromosomes physically glide, stretch spind...
  drawLifeCycleRing()  - Backwards-compatible alias kept for unit tests.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimCellDivSpec + SimCellDiv use - <why>`.
