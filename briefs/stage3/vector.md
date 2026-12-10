# Stage 3 guide: 2D/3D vectors, dot product & right-hand rule torque (Component: Vector)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) vector algebra workbench covering 2D parallelogram/triangle addition, scalar projection & dot product (`A . B`), and 3D Right-Hand Rule cross-product torque (`tau = r x F`). Read `canvas.md` first.

## Start from
- `examples/simulations/science/VectorShowcaseScene.js` (SimScene: draggable 2D vector parallelogram discovering the `90 deg` Pythagorean resultant, scalar projection drop-foot hitting `A . B = 0` at `90 deg`, and rotating wrench torque comparing `+z Out` CCW vs `-z Into` CW).

## Rules
- **Math Coordinate Convention:** All pure specs in `SimVectorSpec.js` operate in right-handed Cartesian coordinates (`+x` right, `+y` up, `+z` out of page). `SimVectorCanvas.js` handles the single canvas `y`-down projection cleanly.
- **No Missing Unicode Glyphs:** Draw the 3D `+z` out-of-page dot and `-z` into-page cross as crisp vector canvas geometry rather than Unicode circle-dot/circle-cross characters.
- **Direct Manipulation + Slider Sync:** Support pointer dragging on vector tips `A`, `B`, and wrench force `F` alongside sliders, and always call `this.requestUiUpdate?.()` inside `pointerUp()`.
- **Learner-First Discovery:** Start Beat 0 at a non-orthogonal angle (`65 deg`), Beat 1 at an acute angle (`40 deg`), and Beat 2 with positive `+z Out` torque so learners actively discover orthogonality (`90 deg`) and sign reversal (`-z Into`) to trigger `celebrate()`.

## Exports
- `simulations/base/kit/SimVectorSpec.js`: `vectorSpec`, `vectorSum2D`, `dotProduct`, `crossProduct3D`
- `simulations/base/kit/SimVectorCanvas.js`: `drawVectorStage(ctx, c, spec, rect, o) -> { hits, ... }`, `drawVectorParallelogram`, `drawVectorDotStage`, `drawVectorCrossStage`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimVectorSpec.js
  vectorSum2D(a = { x: 3, y: 1 }, b = { x: 1, y: 3 })  - Exact 2D vector addition (parallelogram & tip-to-tail triangle law). a, b: { x, y } in math coordinates (+x right, +y up).
  dotProduct(a = { x: 3, y: 2.5 }, b = { x: 4, y: 0 })  - Exact 2D dot product & scalar/vector projection of A onto B. A . B = |A||B| cos(theta); scalar projection of A on B = |A| cos(theta).
  crossProduct3D(a = { x: 4, y: 0, z: 0 }, b = { x: 1.5, y: 3, z: 0 })  - Exact 3D cross product A x B (or torque r x F). For in-plane vectors (z = 0), magnitude = |A||B| sin(theta) along +z (out of page, CCW) o...
  vectorSpec(cfg = {})  - Unified pure spec builder for SimVectorCanvas.

# simulations/base/kit/SimVectorCanvas.js
  drawVectorParallelogram(ctx, c, spec, rect, o = {})  - Mode 'sum': 2D Parallelogram & Triangle Vector Addition.
  drawVectorDotStage(ctx, c, spec, rect, o = {})  - Mode 'dot': Scalar Projection & Dot Product A . B = |A||B| cos(theta).
  drawVectorCrossStage(ctx, c, spec, rect, o = {})  - Mode 'cross': 3D Right-Hand Rule Torque / Cross Product tau = r x F on a rotating wrench!
  drawVectorStage(ctx, c, spec, rect, o = {})  - Main unified SimVector stage renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimVectorSpec + SimVectorCanvas use - <why>`.
