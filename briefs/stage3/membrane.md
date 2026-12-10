# Stage 3 guide: membrane transport, Na+/K+ pump & ATP synthase (Component: Membrane)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) cell membrane and bioenergetics workbench featuring an animated Fluid-Mosaic phospholipid bilayer (simple diffusion, channel-mediated facilitated diffusion, and ATP-powered uphill carrier transport), a 6-state electrogenic `3 Na+ / 2 K+` ATPase pump stepper, and a chemiosmotic `F0-F1` ATP Synthase rotary turbine driven by `Delta pH` proton-motive force. Read `canvas.md` first.

## Start from
- `examples/simulations/science/MembraneShowcaseScene.js` (SimScene: Beat 0 Fluid-Mosaic bilayer with clickable channel/carrier proteins & ATP supply toggle, Beat 1 6-step `3 Na+ / 2 K+` ATPase cycle with clickable step pills, Beat 2 Chemiosmotic `F0-F1` ATP Synthase rotor with `Delta pH` slider & Oligomycin inhibitor).

## Rules
- **Passive vs Active Transport Law:** Simple and facilitated diffusion ALWAYS move strictly downhill (`Delta C` high -> low, `0 ATP`). Active transport pumps UPHILL against the gradient and stalls immediately when `atpAvailable` is false.
- **Electrogenic `3:2` Pump Stoichiometry:** `naKPumpSpec()` strictly locks the 6-state Post-Albers cycle to `3 Na+ OUT / 2 K+ IN / 1 ATP -> ADP + Pi`, creating a net `-1` charge shift inside the cell per cycle.
- **Chemiosmotic Polarity:** Acidic Intermembrane Space (lower pH, higher `[H+]`) drives protons down `Delta pH = matrixPh - imsPh` through the `F0` c-ring rotor into the alkaline Mitochondrial Matrix; blocking `F0` with oligomycin immediately drops RPM and ATP yield to `0`.

## Exports
- `simulations/base/kit/SimMembraneSpec.js`: `TRANSPORT_MODES`, `NAK_CYCLE_STATES`, `membraneTransportSpec`, `naKPumpSpec`, `atpSynthaseSpec`
- `simulations/base/kit/SimMembraneCanvas.js`: `drawFluidMosaic(ctx, c, spec, rect, o) -> { hits }`, `drawNaKPump(ctx, c, spec, rect, o) -> { hits }`, `drawAtpSynthase(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimMembraneSpec.js
  TRANSPORT_MODES
  NAK_CYCLE_STATES
  membraneTransportSpec({ mode = 'simple', outerConc = 80, innerConc = 20, atpAvailable = true, } = {})  - Membrane transport flux specification across a phospholipid bilayer. Positive flux = inward (Extracellular -> Cytoplasm).
  naKPumpSpec({ stepIndex = 0 } = {})  - Electrogenic 3 Na+ / 2 K+ ATPase pump cycle specification.
  atpSynthaseSpec({ imsPh = 6.8, matrixPh = 8.0, blocked = false, } = {})  - Chemiosmotic F0-F1 ATP Synthase rotor specification. IMS (Intermembrane Space) is acidic (lower pH, higher [H+]);

# simulations/base/kit/SimMembraneCanvas.js
  drawFluidMosaic(ctx, c, spec, rect, o = {})  - Beat 0: Fluid-Mosaic Phospholipid Bilayer & Transport renderer.
  drawNaKPump(ctx, c, spec, rect, o = {})  - Beat 1: Interactive 3 Na+ / 2 K+ ATPase Pump Stepper renderer.
  drawAtpSynthase(ctx, c, spec, rect, o = {})  - Beat 2: Chemiosmotic F0-F1 ATP Synthase Rotor renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimMembraneSpec + SimMembraneCanvas use - <why>`.
