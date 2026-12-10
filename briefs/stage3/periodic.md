# Stage 3 guide: interactive 118-element IUPAC periodic table & IE1 tug-of-war (Component: PeriodicTable)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) 18-column IUPAC Periodic Table covering all 118 elements with live heatmaps (`Blocks s/p/d/f`, `Atomic Radius`, `1st Ionization Energy`, `Electronegativity`), a live morphing 4-layer `SimAtom` Bohr model embedded directly inside the Groups 3-12 Periods 1-3 pocket, and a Period 2 / Period 3 ionization-energy electron-extraction tug-of-war highlighting the `Be > B` and `N > O` orbital-stability anomalies. Read `canvas.md` first.

## Start from
- `examples/simulations/science/PeriodicTableShowcaseScene.js` (SimScene: Beat 0 full 118-element drag-to-scrub Periodic Table with live morphing Bohr `SimAtom` inside the upper transition pocket, and Beat 1 interactive IE1 spring-extraction rig + `2s/2p` orbital subshell chambers + clickable IE1 staircase with amber `Be>B` / `N>O` dip badges).

## Rules
- **Complete 118-Element IUPAC Accuracy:** Include all 118 elements (`H` through `Og`) with Aufbau/exception electron configurations (`Cr`, `Cu`, `Ag`, `Au`, etc.), atomic radii (`pm`), 1st ionization energies (`kJ/mol`), and Pauling electronegativities.
- **Highlight Subshell Anomalies:** In Period 2 and Period 3 IE1 comparisons, visibly flag `Be (900) > B (801)` (filled `2s2`) and `N (1402) > O (1314)` (half-filled `2p3`) with clickable orbital-stability explanations and spring-extraction feedback.
- **Direct Manipulation & Theme Cohesion:** Support continuous pointer drag/scrub across the 18-column grid and IE1 bars, syncing host controls on `pointerUp()`. Use closed `SimLook` tokens only (`0` hardcoded hex/rgb).

## Exports
- `simulations/base/kit/SimPeriodicTableSpec.js`: `ELEMENTS_118`, `elementByZ`, `periodicTableSpec`
- `simulations/base/kit/SimPeriodicTable.js`: `drawPeriodicTableStage`, `drawIonizationTugStage` (plus legacy DOM helpers `PERIODIC_CSS`, `renderPeriodicTableHtml`, `renderTrendComparatorHtml`, `mountPeriodicTable`)

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimPeriodicTableSpec.js
  ELEMENTS_118
  shellsForZ(z)
  elementByZ(z)
  periodicTableSpec(o = {})  - Build normalized heatmap table + Trend Comparator spec.

# simulations/base/kit/SimPeriodicTable.js
  ELEMENTS_118
  periodicTableSpec
  elementByZ
  shellsForZ
  drawPeriodicTableStage(ctx, c, spec, rect, o = {})  - Beat 0: Full-Stage 18-Column Periodic Table Heatmap + Morphing SimAtom Pocket.
  drawIonizationTugStage(ctx, c, spec, rect, o = {})  - Beat 1: Interactive Ionization Anomaly & Outer-Electron Extraction Lab (Be > B, N > O in Period 2; Mg > Al, P > S in Period 3).
  PERIODIC_CSS  - -- Backward-compatible thin DOM shim (keeps unit tests & legacy callers green) --
  renderPeriodicTableHtml(spec)
  renderTrendComparatorHtml(spec)
  mountPeriodicTable(host, mode, spec)
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimPeriodicTableSpec + SimPeriodicTable use - <why>`.
