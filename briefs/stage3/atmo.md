# Stage 3 guide: atmosphere, wind forces & ocean tides (Component: AtmoOcean)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'world'`) physical geography world renderer for adiabatic lapse rate & orographic rain shadows, PGF + Coriolis + Friction geostrophic wind maps, tricellular ITCZ belts, Earth-Moon-Sun `23.5 deg` axial tilt & Spring/Neap tides, and the Koeppen climate classifier. Read `canvas.md` first.

## Start from
- `examples/simulations/geo/AtmoOceanShowcaseScene.js` (SimScene: draggable mountain peak above LCL triggering windward rain & leeward Foehn rain shadow, PGF/Coriolis/Friction geostrophic flow rig, and draggable Moon orbital tidal bulge).

## Rules
- **Physical Laws Locked in Spec:**
  - `verticalSectionSpec`: dry adiabatic lapse `9.8 C/km`, moist `5.0 C/km`, Foehn leeward warming `9.8 C/km`; clouds and rain form strictly above LCL.
  - `windForcesSpec`: Ferrel's Law deflects right in NH (`lat > 0`), left in SH (`lat < 0`), `0` at Equator; zero surface friction yields Geostrophic wind parallel to isobars (`90 deg`).
  - `earthSunMoonSpec`: `23.5 deg` axial tilt; constructive syzygy (`0/180 deg`) produces Spring Tide, quadrature (`90/270 deg`) produces Neap Tide.
- **Learner-First UX:** Start below condensation / with friction ON / at Neap quadrature so dragging the mountain peak, switching to 0 friction, or dragging the Moon to syzygy yields a clear `celebrate()` find. Sync host controls on `pointerUp()`.

## Exports
- `simulations/base/kit/SimAtmoOceanSpec.js`: `ATMOSPHERE_LAYERS`, `tempAtAltitudeKm`, `verticalSectionSpec`, `windForcesSpec`, `tricellularSpec`, `earthSunMoonSpec`, `koppenClassifierSpec`, `atmoOceanSpec`
- `simulations/base/kit/SimAtmoOceanCanvas.js`: `drawAtmoOcean(ctx, c, spec, rect, t, o) -> { peakHandle?, moonHandle? }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimAtmoOceanSpec.js
  ATMOSPHERE_LAYERS
  tempAtAltitudeKm(km)  - Exact temperature (deg C) at altitude km in simplified ISA profile.
  verticalSectionSpec(params = {})  - Orographic lifting + atmospheric vertical section spec. Dry adiabatic lapse rate ~9.8 C/km (env ~6.5 C/km), moist lapse rate ~5 C/km;
  windForcesSpec(params = {})  - Wind force balance: PGF + Coriolis (Ferrel's Law) + Surface Friction.
  tricellularSpec(params = {})  - Tricellular atmospheric circulation & seasonal ITCZ migration.
  earthSunMoonSpec(params = {})  - Earth-Sun-Moon orbital insolation (23.5 deg axial tilt) & Spring/Neap tides.
  koppenClassifierSpec(params = {})  - Exact simplified Koeppen climate classifier for Physical Geography.
  atmoOceanSpec(kind, params = {})  - Unified dispatcher matching batch-4c spec.

# simulations/base/kit/SimAtmoOceanCanvas.js
  drawAtmoOcean(ctx, c, spec, rect, t = 0, o = {})  - Unified dispatcher matching batch-4c API.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimAtmoOceanSpec + SimAtmoOceanCanvas use - <why>`.
