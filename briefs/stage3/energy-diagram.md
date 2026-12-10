# Stage 3 guide: energy levels, orbitals, MO, CFT & bands (Component: EnergyDiagram)

Full-bleed `680x520` Quill `SimScene` physical apparatus for Aufbau/Hund orbital chambers coupled to a 3d orbital cloverleaf cloud + deflecting spin-only magnetometer, LCAO MO ladder coupled to a physical liquid-O2 N/S magnet pole rig, dynamic CFT splitting coupled to a colour-shifting solution cuvette, and a live animated molecular-collision reaction hill. Read `canvas.md` first.

## Start from
- `examples/simulations/science/EnergyDiagramShowcaseScene.js` (SimScene: clickable `Cr 4s2 3d4 -> 4s1 3d5` orbital chambers + magnetometer, LCAO `O2` paramagnetic droplet rig, draggable `d6` CFT `Delta` handle + cuvette, and live molecular-collision hill with draggable `[TS]#` peak).

## Rules
- **Scientific Conventions Locked in Spec:**
  - `orbitalBoxesSpec`: exact `Cr (4s1 3d5)` and `Cu (4s1 3d10)` ground states, live `hundViolation` detector, and spin-only `mu = sqrt(n(n+2)) BM`.
  - `lcaoMoSpec`: auto-flips `pi 2p < sigma 2pz` for `Z <= 7` (`B2, C2, N2`) vs `sigma 2pz < pi 2p` for `Z >= 8` (`O2, F2`).
  - `cftSplitSpec`: Octahedral uses `t2g / eg`; Tetrahedral uses `e / t2` (**strictly NO `g` subscript** - no inversion center!) with `Delta_t = (4/9) Delta_o`.
  - `levels`: reuses `SimAtom.BOHR_LEVELS` / `BALMER_JUMPS` - never duplicate Bohr math.
  - `rxnProfileSpec({ eReact, eProd, eaUncat, eaCat, catalyzed, showValues, showParticles, showBothPaths, showDragHandle, highlightDeltaH, reactantLabel, productLabel })`: **use `drawEnergyDiagram` for BOTH quantitative and schematic catalyst profiles!** For schematic / non-continuous stubs (no printed kJ/mol values, no continuous particle loop), pass `showValues: false, showParticles: false, showBothPaths: true, showDragHandle: false` (and `highlightDeltaH: true` on the Delta-H beat) - never hand-draw the energy hill.
- **Visual Cohesion & UX:** Use `SimScene` (`static SETTING = 'lab'`, and `drawBackdrop(ctx, c, 'lab')` for reaction-profile benches; `drawDepthField` only for atomic/orbital beats) with crisp full-arrowhead spin arrows and cushioned orbital chambers; wire `pointerUp()` -> `this.requestUiUpdate?.()` after dragging the `Ea` peak; fire `celebrate()` once per discovery.

## Exports
- `simulations/base/kit/SimEnergyDiagramSpec.js`: `energyDiagramSpec`, `orbitalBoxesSpec`, `lcaoMoSpec`, `cftSplitSpec`, `rxnProfileSpec`, `bandGapSpec`, `bohrTransitionSpec`, `bornHaberSpec`, `emrStripSpec`
- `simulations/base/kit/SimEnergyDiagram.js`: `drawEnergyDiagram(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimEnergyDiagramSpec.js
  BOHR_LEVELS
  BALMER_JUMPS
  orbitalBoxesSpec(cfg = {})
  lcaoMoSpec(cfg = {})
  cftSplitSpec(cfg = {})
  rxnProfileSpec(cfg = {})
  bandGapSpec(cfg = {})
  bohrTransitionSpec(cfg = {})
  bornHaberSpec(cfg = {})
  emrStripSpec(cfg = {})
  energyDiagramSpec(cfg = {})

# simulations/base/kit/SimEnergyDiagram.js
  drawEnergyDiagram(ctx, c, spec, rect, o = {})
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimEnergyDiagramSpec + SimEnergyDiagram use - <why>`.
