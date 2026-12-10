# Stage 3 guide: 2D electric, magnetic & current vector fields (Component: Field)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) 2D RK4 field-line solver promoting `SimApparatus` (`drawCharge`, `drawMagnet`) with draggable point charges, Gaussian/Amperian closed surfaces, seeded iron filings, uniform `B` cross/dot grids, and a live brass plotting compass. Read `canvas.md` first.

## Start from
- `examples/simulations/science/FieldShowcaseScene.js` (SimScene: draggable electric dipole + Gaussian surface discovering `Q_enc = 0`, bar magnet with closed `div B = 0` internal S->N loops + iron filings + draggable compass, and right-hand rule current wire + Amperian loop).

## Rules
- **Maxwell `div(B) = 0` Invariant:** Bar magnets ALWAYS show continuous closed magnetic loops (external `N -> S` plus internal dashed `S -> N` return flux). Never terminate magnetic field lines at poles.
- **Reuse Kit Apparatus:** Use `SimApparatus.drawCharge` and `SimApparatus.drawMagnet` rather than hand-drawing flat rectangles/circles.
- **Learner-First UX:** Start the Gaussian surface enclosing only `+q` (`Phi_E = +1 q/eps0`) so expanding/dragging it around both `+q` and `-q` reveals zero net dipole flux (`celebrate()` once). Sync host controls in `pointerUp()`.

## Exports
- `simulations/base/kit/SimFieldSpec.js`: `evalFieldAt`, `traceFieldLine`, `buildFieldLines`, `ironFilings`, `evaluateClosedSurface`, `fieldSpec`
- `simulations/base/kit/SimFieldCanvas.js`: `drawField(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimFieldSpec.js
  evalFieldAt(spec, x, y)  - Evaluate field vector { fx, fy, mag } at world point (x, y).
  traceFieldLine(spec, x0, y0, o = {})  - Trace a single 2D RK4 field streamline starting at (x0, y0) in direction dir (+1 or -1).
  buildFieldLines(spec)  - Generate clean deterministic streamlines for charges, bar magnet, or current wires.
  ironFilings(spec, count = 220, seed = 42)  - Deterministic iron-filings segments oriented tangent to local B(x,y).
  evaluateClosedSurface(sources = [], surface = null)  - Evaluate enclosed charge / current inside a Gaussian or Amperian closed surface. Gaussian flux: Phi_E = Q_enc / eps0 (in units of q/eps0).
  fieldSpec(cfg = {})  - Main pure spec builder matching batch-4c API.

# simulations/base/kit/SimFieldCanvas.js
  drawField(ctx, c, spec, rect, o = {})  - Main flagship Field renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimFieldSpec + SimFieldCanvas use - <why>`.
