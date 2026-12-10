# Stage 3 guide: deterministic 2D particle chambers (Component: ParticleBox)

Seeded deterministic (`mulberry32`, fixed-dt) Canvas2D particle physics kit for `SimScene` with 4-layer Quill shading: movable ideal-gas piston (`PV = nRT` + live Maxwell-Boltzmann speed histogram), semi-permeable osmosis / Reverse Osmosis, Drude metal lattice drift, p-n junction depletion barrier, ferromagnetic Weiss domains, and soap micelle CMC assembly. Read `canvas.md` first.

## Start from
- `examples/simulations/science/ParticleBoxShowcaseScene.js` (full-bleed `680x520` `SimScene`: direct-drag ideal-gas piston synced to host `V` slider on `pointerUp()`, osmosis -> RO back-pressure flip, reverse-to-forward bias p-n junction + Drude/Domains/Micelle switcher).

## Rules
- **Deterministic Seeded Physics Only:** Never use `Math.random()` or Web Crypto; `particleBoxSpec` and `stepParticleBox` use `mulberry32` and clamp `dt <= 0.05` for resume safety.
- **Direct Manipulation Sync:** Use the returned `meta.pistonRect` from `drawParticleBox()` for direct canvas piston dragging (`static DRAGGABLE = true`) and call `this.requestUiUpdate?.()` on `pointerUp()` so host sliders stay synced.
- **Start in the Problem State:** Open Ideal Gas expanded below target `P`, Osmosis at `0 atm` back-pressure (forward osmosis), and p-n Junction in reverse-bias cut-off (`V < 0`) so learner actions trigger `celebrate()` once on reaching target pressure, RO reversal, or Si knee conduction (`>= 0.7 V`).

## Exports
- `simulations/base/kit/SimParticleBoxSpec.js`: `mulberry32`, `particleBoxSpec(cfg)`, `stepParticleBox(state, dtSec)`, `updateReadouts(state)`, `speedHistogram(state, bins)`
- `simulations/base/kit/SimParticleBoxCanvas.js`: `drawParticleBox(ctx, c, state, rect, o) -> { pistonRect }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimParticleBoxSpec.js
  mulberry32(seed = 1337)
  particleBoxSpec(cfg = {})
  speedHistogram(state, bins = 8)
  updateReadouts(state)
  stepParticleBox(state, dtSec = 1 / 60)

# simulations/base/kit/SimParticleBoxCanvas.js
  drawParticleBox(ctx, c, state, rect, o = {})
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimParticleBoxSpec + SimParticleBoxCanvas use - <why>`.
