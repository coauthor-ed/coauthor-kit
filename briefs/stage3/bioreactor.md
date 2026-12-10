# Stage 3 guide: industrial bioreactors & Monod batch kinetics (Component: Bioreactor)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) industrial bioprocess laboratory featuring a live cutaway Stirred-Tank (spinning flat-blade Rushton impeller + side baffles) vs Sparged Air-Lift (central draft-tube buoyant circulation) bioreactor with rising O2 sparger bubble plumes, cooling jacket, and pH/temp sensor probes, coupled to a `0..24 h` Monod batch fermentation kinetics chart (`Lag -> Exponential (Log) -> Stationary`). Read `canvas.md` first.

## Start from
- `examples/simulations/science/BioreactorShowcaseScene.js` (SimScene: Beat 0 Live cutaway Stirred-Tank vs Air-Lift vessel with RPM & O2 sparger controls + telemetry gauges, Beat 1 Interactive `0..24 h` Monod kinetics scrubber tracing `[X]` biomass, `[S]` glucose depletion, and dissolved `[O2]`).

## Rules
- **Monod Kinetics Law:** `monodGrowthCurve()` integrates `mu = mu_max * S / (K_s + S)` (modulated by lag phase & dissolved O2) so `[X]` rises sigmoidally as `[S]` glucose depletes toward `0 g/L`, clearly partitioning `Lag`, `Exponential (Log)`, and `Stationary` phases.
- **Stirred-Tank vs Air-Lift Trade-Off:** Stirred-Tank boosts `kLa` via impeller RPM at higher mechanical shear; Sparged Air-Lift eliminates the mechanical impeller and circulates broth gently via central draft-tube buoyancy driven by aeration (`vvm`).
- **Learner-First UX:** Start Beat 1 mid-exponential (`t = 8 h`) so learners scrub or drag into the Stationary Harvest Peak (`celebrate()` once) while seeing `[S]` glucose exhaust and `[O2]` recover.

## Exports
- `simulations/base/kit/SimBioreactorSpec.js`: `REACTOR_TYPES`, `monodGrowthCurve`, `bioreactorSpec`
- `simulations/base/kit/SimBioreactorCanvas.js`: `drawBioreactorVessel(ctx, c, spec, rect, o) -> { hits }`, `drawMonodKinetics(ctx, c, spec, rect, o) -> { hits, plotRect }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimBioreactorSpec.js
  REACTOR_TYPES
  monodGrowthCurve({ muMax = 0.42, Ks = 1.8, Yxs = 0.52, X0 = 0.4, S0 = 20.0, durationH = 24, stepH = 0.5, lagH = 2.5, kLa = 1.4, o2Sat = 100, tempFactor = 1.0, phFactor = 1.0, } = {})  - Deterministic Monod batch fermentation curve integrator over 0..durationH hours.
  bioreactorSpec({ reactorType = 'stirred-tank', rpm = 300, aerationVvm = 1.2, tempC = 37, pH = 7.0, timeH = 12, } = {})  - Full Bioreactor operating specification comparing Stirred-Tank vs Sparged Air-Lift, coupled directly to Monod batch fermentation kinetics...

# simulations/base/kit/SimBioreactorCanvas.js
  drawBioreactorVessel(ctx, c, spec, rect, o = {})  - Beat 0: Live Cutaway Stirred-Tank vs Sparged Air-Lift Bioreactor renderer.
  drawMonodKinetics(ctx, c, spec, rect, o = {})  - Beat 1: Coupled Monod Batch Fermentation Kinetics (0..24 h) renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimBioreactorSpec + SimBioreactorCanvas use - <why>`.
