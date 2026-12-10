# Stage 3 guide: chromatography, Beer-Lambert spectrophotometry & mass spectrometry (Component: ChromSpec)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) analytical chemistry and bioseparation bench promoting `SimGlass` vertical glass chromatography columns, fraction collection vials, variable-width spectrophotometry cuvettes, and a live 90-degree magnetic-sector Mass Spectrometer (`Ion Source -> Magnetic Sector -> Faraday Cup`) synced to a clickable `m/z` stick spectrum. Read `canvas.md` first.

## Start from
- `examples/simulations/science/ChromSpecShowcaseScene.js` (SimScene: His-tag Ni-NTA column chromatography with imidazole elution trigger & live UV280 trace, Beer-Lambert spectrophotometer coupling `c` & `l` to `A` and `%T`, and a live magnetic-sector Mass Spectrometer with draggable `B`-field rotary knob tuning curved ion trajectories into the Faraday Cup for Ethanol, Acetone, and Benzene).

## Rules
- **Analytical Laws & Invariants:** Compute Beer-Lambert transmittance strictly as `%T = 100 * 10^(-A)` where `A = eps * c * l`, and visually widen the cuvette with `l` while deepening solution opacity with `c`. In His-tag chromatography, keep the His-Tag target bound at the top of the Ni2+-NTA resin until imidazole crosses the elution threshold (`>= 100 mM`).
- **Mass Spec Distinction:** Always distinguish the **Base Peak** (`100%` relative abundance, most stable fragment) from the **Molecular Ion `M+`** (highest major `m/z` = molar mass), and showcase Benzene (`m/z 78`) where aromatic stability makes them coincide.
- **Reuse SimGlass Ware:** Render the chromatography column (`cylinder`), collection vials (`tube`), and cuvette (`jar`) via `SimGlass` primitives rather than flat boxes.

## Exports
- `simulations/base/kit/SimChromSpecSpec.js`: `columnElutionSpec`, `beerLambertSpec`, `MASS_SPEC_DB`, `massSpecStickSpec`
- `simulations/base/kit/SimChromSpecCanvas.js`: `drawColumnElution`, `drawBeerLambert`, `drawMassSpec`, `drawChromSpec(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimChromSpecSpec.js
  columnElutionSpec(o = {})  - Column / His-Tag Ni-NTA Affinity Chromatography elution model.
  beerLambertSpec(o = {})  - Beer-Lambert Spectrophotometry law: A = eps * c * l %T = 100 * 10^(-A)
  MASS_SPEC_DB = { ethanol, acetone, benzene }
  MS_B_SCALE = 32
  bFieldForMz(mz)
  mzForBField(bFieldMt)
  massSpecStickSpec(o = {})  - Mass Spectrometry m/z stick spectrum + 90-degree magnetic-sector deflector spec.

# simulations/base/kit/SimChromSpecCanvas.js
  drawColumnElution(ctx, c, spec, rect, o = {})  - 1. Vertical Glass Chromatography Column + Collection Vials + UV280 Trace
  drawBeerLambert(ctx, c, spec, rect, o = {})  - 2. Beer-Lambert Optical Spectrophotometer Bench
  drawMassSpec(ctx, c, spec, rect, o = {})  - 3. Live 90-Degree Magnetic-Sector Mass Spectrometer + Painted m/z Spectrum
  drawChromSpec(ctx, c, spec, rect, o = {})  - Unified dispatcher
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimChromSpecSpec + SimChromSpecCanvas use - <why>`.
