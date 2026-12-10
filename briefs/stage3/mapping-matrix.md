# Stage 3 guide: function bijection ovals, composite g o f & matrix sweep (Component: MappingMatrix)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) maths workbench featuring direct elastic drag-to-wire oval function mapping diagrams (Injective / Surjective / Bijective classification), a 3-oval animated composite `g o f` pipeline with clean under-oval shortcut arc, and an animated `A x B = C` matrix multiplication dot-product orb combiner. Read `canvas.md` first.

## Start from
- `examples/simulations/maths/MappingMatrixShowcaseScene.js` (SimScene: Beat 0 Direct-Drag Oval Bijection Lab starting from Many-One & Into with glowing amber collision badges so learners drag elastic wires to create a Bijection, Beat 1 Animated `g o f` 3-Oval Token Pipeline lighting `x -> f(x) -> g(f(x))` with a clean bottom shortcut arc, and Beat 2 Animated Matrix Sweep launching paired Gold Row `i` and Magenta Col `j` orbs into the combiner strip).

## Rules
- **Exact Set & Linear Algebra Classification:** Derive `injective` (no codomain collisions), `surjective` (zero unhit codomain elements), and `bijective` (`injective && surjective`) strictly from `mappingSpec`. Validate inner matrix dimensions (`A[0].length === B.length`) inside `matrixMulSpec` and display every term `A[i,k] * B[k,j]` in the live combiner strip.
- **Colour-Coded Visual Trace:** Always highlight colliding mapping arrows in `c.warning`, bijective wires in `c.good`, Row `i` of `A` in `c.gold`, and Column `j` of `B` in `c.s4`.
- **Direct Manipulation:** Support elastic pointer drag from Domain `A` nodes to Codomain `B` targets, clicking Domain `A` inputs in Beat 1 to launch travelling tokens, and clicking any `C[i,j]` cell in Beat 2 to sweep its dot product; sync host controls on `pointerUp()`.

## Exports
- `simulations/base/kit/SimMappingMatrixSpec.js`: `mappingSpec`, `compositeMappingSpec`, `matrixMulSpec`
- `simulations/base/kit/SimMappingMatrix.js`: `drawMappingLab`, `drawCompositeMachine`, `drawMatrixSweep` (plus legacy DOM helpers `MAPPING_MATRIX_CSS`, `renderMappingHtml`, `renderCompositeHtml`, `renderMatrixMulHtml`, `mountMappingMatrix`)

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimMappingMatrixSpec.js
  mappingSpec(o = {})  - Analyze a function f: domain -> codomain given pairs [[x, y], ...].
  compositeMappingSpec(o = {})  - Analyze composite function (g o f)(x) = g(f(x)) across 3 sets A -> B -> C.
  matrixMulSpec(o = {})  - Exact Matrix Multiplication A (m x k) * B (k x n) -> C (m x n) with step-by-step row x column dot-product breakdown for every cell C[i][j].

# simulations/base/kit/SimMappingMatrix.js
  mappingSpec
  compositeMappingSpec
  matrixMulSpec
  drawMappingLab(ctx, c, spec, rect, o = {})  - Beat 0: Drag-to-Wire Bijection Lab (f : A -> B). o: { t, drag: { from, x, y, hoverTarget } | null, selectedDomain }
  drawCompositeMachine(ctx, c, spec, rect, o = {})  - Beat 1: Animated g o f Two-Stage Function Machine (A -> B -> C). o: { t, tracePhase (0..1) }
  drawMatrixSweep(ctx, c, spec, rect, o = {})  - Beat 2: Animated Matrix A x B = C Row-x-Column Sweep Machine. o: { t, sweepPhase (0..1), visited: Set<string> }
  MAPPING_MATRIX_CSS
  renderMappingHtml(spec, o = {})
  renderCompositeHtml(spec, o = {})
  renderMatrixMulHtml(spec)
  mountMappingMatrix(host, mode, spec, o = {})
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimMappingMatrixSpec + SimMappingMatrix use - <why>`.
