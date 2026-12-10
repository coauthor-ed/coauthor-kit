# Stage 3 guide: electric circuits, AC phasors and domestic wiring (Component: Circuit)

IEC/standard schematic circuits solved by pure Modified Nodal Analysis (DC, Kirchhoff loops, Wheatstone bridge balance), AC series LCR impedance/resonance/phasors, diode rectifiers, and Class 10 220 V domestic Live/Neutral/Earth overload boards. Read `canvas.md` first.

## Start from
- `examples/simulations/science/CircuitShowcaseScene.js` (SimScene: interactive Wheatstone bridge with live galvanometer needle & conventional/electron drift toggle, AC LCR rotating phasor wheel + impedance triangle, 220 V domestic wiring + fuse trip).

## Rules
- Never hardcode branch currents or node voltages: compute them via `circuitSpec` / `solveDcCircuit` / `solveAcLcr` so KCL (`kclOk`) and bridge balance (`R1/R2 = R3/R4 -> I_g = 0`) are always physically exact.
- Default current arrows show conventional current (`+ -> -`); offer `currentMode: 'electron'` toggle when teaching electron drift.
- Domestic 220 V wiring uses semantic closed tokens: Live = `c.s6`, Neutral = `c.accent`, Earth = `c.good` (zero hardcoded hex; note canvas `c` has `c.s6`/`c.bad`, not `c.error`).
- **UX Rule:** Start bridge/resonance beats in the UNBALANCED / OFF-RESONANCE problem state so learners actively drag the rheostat wiper or tune frequency to zero the galvanometer (`I_g = 0`) or hit resonance (`X_L = X_C`) with `celebrate()`. Make appliance switches directly clickable on the domestic board and sync drags to host sliders on `pointerUp()`.

## Exports
- `simulations/base/kit/SimCircuitSpec.js`:
  - `circuitSpec(cfg)` - unified DC / AC / Rectifier / Domestic spec + grid crossing & junction degree analyzer
  - `solveDcCircuit(nodes, components)` - MNA `{ nodeVoltages, branches, kclOk, galvCurrent, bridgeBalanced }`
  - `solveAcLcr({ vRms, freqHz, r, lMh, cUf })` - `{ xL, xC, z, iRms, phiDeg, powerFactor, f0, qFactor, isResonant, vR, vL, vC, at(t) }`
  - `solveRectifier({ kind, vPeak, freqHz, rLoad, cFilterUf })`, `solveDomestic220v({ vRms, fuseRatingA, appliances })`
- `simulations/base/kit/SimCircuitCanvas.js`:
  - `drawCircuit(ctx, c, spec, t, o)` - IEC symbols, jump-arc crossings, junction dots, live meter needles, conventional/electron flow
  - `drawPhasorWheel(ctx, c, acSol, rect, t)` - rotating phasor wheel + impedance triangle
  - `drawDomesticPanel(ctx, c, domSol, rect, t)` - L/N/E mains, main fuse trip, parallel appliances

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimCircuitSpec.js
  solveLinearSystem(A, b)  - Gaussian elimination with partial pivoting for small dense systems A*x = b.
  solveDcCircuit(nodes = [], components = [])  - Pure MNA DC circuit solver. Solves node voltages, branch currents (from -> to), voltage drops, power, KCL residuals, and Wheatstone galva...
  solveAcLcr({ vRms = 220, freqHz = 50, r = 40, lMh = 200, cUf = 50 } = {})  - Pure AC Series LCR Impedance, Resonance & Phasor Solver. Units: vRms (V), freqHz (Hz), r (Ohm), lMh (mH), cUf (uF).
  solveRectifier({ kind = 'full-wave', vPeak = 12, freqHz = 50, rLoad = 1000, cFilterUf = 0 } = {})  - Pure Diode Rectifier (half-wave / full-wave / bridge) + RC ripple filter solver.
  solveDomestic220v({ vRms = 220, fuseRatingA = 15, appliances = [ { id: 'lamp', name: 'LED Lamp', powerW: 60, on: true }, { id: 'fan', name: 'Ceiling Fan', powerW: 110, on: true }, { id: 'iron', name: 'Electric Iron', powerW: 1100, on: true }, { id: 'geyser', name: 'Water Geyser', powerW: 2200, on: false }, ], } = {})  - Class 10 220 V Domestic Parallel Wiring & Main Fuse Overload Solver.
  circuitSpec(cfg = {})  - Main circuit specification factory covering DC, AC-phasor, Rectifier, and Domestic-220V modes.

# simulations/base/kit/SimCircuitCanvas.js
  drawCircuit(ctx, c, spec, t = 0, o = {})  - Draw full Quill-grade 4-layer circuit board from `circuitSpec(cfg)`.
  drawPhasorWheel(ctx, c, acSol, rect, t = 0)  - Full 680x520 AC Series LCR Rotating Phasor Scope + Live v(t)/i(t) Oscilloscope + Impedance Triangle.
  drawDomesticPanel(ctx, c, domSol, rect, t = 0)  - Full 680x520 Class 10 220 V Domestic Distribution Board with analog load ammeter, 4-layer glass cartridge fuse, L/N/E busbars, and rocker...
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimCircuitSpec + SimCircuitCanvas use - <why>`.
