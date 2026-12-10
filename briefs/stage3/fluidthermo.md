# Stage 3 guide: Venturi flow, capillary meniscus & composite thermal conduction (Component: FluidThermo)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) fluid mechanics and heat transfer workbench covering Continuity & Bernoulli's equation in a Venturi tube, Jurin's capillary rise vs depression, and steady-state 2-slab series thermal conduction. Read `canvas.md` first.

## Start from
- `examples/simulations/science/FluidThermoShowcaseScene.js` (SimScene: animated Venturi tube with manometer pressure drop `Delta P`, Water concave rise vs Mercury convex depression with contact-angle loupe, and composite 2-slab wall with piecewise linear temperature slope and glowing junction `T_j`).

## Rules
- **Exact Conservation Laws:** `venturiSpec` enforces `A1 * v1 === A2 * v2` and `P1 + 0.5 * rho * v1^2 === P2 + 0.5 * rho * v2^2`; `heatSlabSpec` enforces equal steady-state heat flux `Q/t` through Slab A and Slab B.
- **Meniscus Curvature Physics:** Always render Water (`theta < 90 deg`) with a **concave** meniscus rising above bath level (`+h`) and Mercury (`theta > 90 deg`) with a **convex** meniscus depressed below bath level (`-h`).
- **Streamline Advection:** Advect tracer beads using cumulative travel time `dt/du ~ A(u)` so particles visibly accelerate and stretch apart inside the pinched Venturi throat.
- **Learner-First Discovery:** Start Beat 0 with a moderate throat (`d2 = 4.6 cm`), Beat 1 on Water (`r = 0.8 mm`), and Beat 2 with equal conductivities (`k1 = k2 = 200 W/m K`) so pinching the throat, switching to Mercury/narrowing `r`, or creating conductivity contrast earns `celebrate()`.

## Exports
- `simulations/base/kit/SimFluidThermoSpec.js`: `venturiSpec`, `capillarySpec`, `heatSlabSpec`
- `simulations/base/kit/SimFluidThermoCanvas.js`: `drawVenturi(ctx, c, spec, rect, o) -> { hits, ... }`, `drawCapillary(ctx, c, spec, rect, o)`, `drawHeatSlab(ctx, c, spec, rect, o)`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimFluidThermoSpec.js
  venturiSpec(cfg = {})  - Exact Venturi tube continuity & Bernoulli solver. d1, d2 in cm; v1 in m/s; rho in kg/m^3; p1Kpa gauge pressure at inlet in kPa.
  capillarySpec(cfg = {})  - Exact capillary rise/depression solver: h = 2 T cos(theta) / (rho g r). Positive h (concave meniscus) for theta < 90 deg;
  heatSlabSpec(cfg = {})  - Exact 2-slab series composite thermal conduction solver: Q/t = (T_H - T_C) / (R1 + R2), where R_i = L_i / (k_i * A) T_j = T_H - (Q/t) * R...

# simulations/base/kit/SimFluidThermoCanvas.js
  drawVenturi(ctx, c, spec, rect, o = {})  - Beat 0: Animated Venturi Tube + 2 Vertical Manometer Columns.
  drawCapillary(ctx, c, spec, rect, o = {})  - Beat 1: Capillary Meniscus Tube (Water Concave Rise vs Mercury Convex Depression).
  drawHeatSlab(ctx, c, spec, rect, o = {})  - Beat 2: Composite 2-Slab Thermal Conduction Wall + Live Temperature Profile Slope.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimFluidThermoSpec + SimFluidThermoCanvas use - <why>`.
