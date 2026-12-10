# Stage 3 guide: YDSE interference, single-slit diffraction & Malus polarization (Component: WaveOptics)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) wave optics and polarization bench covering Young's Double-Slit Experiment (ripple tank + fringe screen), Fraunhofer single-slit diffraction (`sinc^2` central maximum), and Malus's Law crossed polaroids. Read `canvas.md` first.

## Start from
- `examples/simulations/science/WaveOpticsShowcaseScene.js` (SimScene: animated YDSE ripple tank with spectral fringe screen & `cos^2` plot, variable single-slit diffraction widening as `a` shrinks, and interactive rotatable Malus polaroid bench dropping to `0%` extinction at `90 deg`).

## Rules
- **Exact Wave Formulas:** `ydseSpec` computes `beta = lambda * D / d` and `I(y) = cos^2(pi * d * y / (lambda * D))`; `singleSlitSpec` computes `I(y) = sinc^2(pi * a * y / (lambda * D))` with central maximum width `2 * lambda * D / a`; `malusSpec` applies a 50% unpolarized drop through Polarizer P1 (`I1 = 0.5 * I0`) followed by `I2 = I1 * cos^2(theta)`.
- **Closed Spectral Palette:** Always derive beam, ripple-crest, and fringe hues from `wavelengthColor(c, lambdaNm)` in `SimAtom.js` so colors stay token-only in both light and dark themes.
- **Direct Manipulation + Slider Sync:** Support pointer dragging directly on the Analyzer disc/knob in Beat 2 alongside the `theta` slider, and call `this.requestUiUpdate?.()` inside `pointerUp()`.
- **Learner-First Discovery:** Start Beat 2 at `theta = 30 deg` (`75%` of `I1`) so rotating the Analyzer disc to `90 deg` crossed polaroids (`0%` extinction) triggers `celebrate()`.

## Exports
- `simulations/base/kit/SimWaveOpticsSpec.js`: `ydseSpec`, `singleSlitSpec`, `malusSpec`
- `simulations/base/kit/SimWaveOpticsCanvas.js`: `drawYdse(ctx, c, spec, rect, o)`, `drawSingleSlit(ctx, c, spec, rect, o)`, `drawMalusBench(ctx, c, spec, rect, o) -> { hits, analyzer }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimWaveOpticsSpec.js
  ydseSpec(cfg = {})  - Exact Young's Double-Slit Experiment (YDSE) interference solver. lambdaNm: 380..700 nm; dMm: slit separation in mm;
  singleSlitSpec(cfg = {})  - Exact Fraunhofer Single-Slit Diffraction solver. I(y) = sinc^2(alpha), where alpha = pi * a * y / (lambda * D).
  malusSpec(cfg = {})  - Exact Malus's Law solver for Unpolarized Light -> Polarizer P1 -> Analyzer P2(theta). After P1: I1 = 0.5 * I0.

# simulations/base/kit/SimWaveOpticsCanvas.js
  drawYdse(ctx, c, spec, rect, o = {})  - Beat 0: Young's Double-Slit Ripple Tank + Screen Fringe Pattern.
  drawSingleSlit(ctx, c, spec, rect, o = {})  - Beat 1: Single-Slit Fraunhofer Diffraction (2 lambda D / a wide central maximum vs secondary peaks).
  drawMalusBench(ctx, c, spec, rect, o = {})  - Beat 2: Interactive Malus's Law Polaroid Bench (Unpolarized -> Polarizer -> Analyzer -> Detector).
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimWaveOpticsSpec + SimWaveOpticsCanvas use - <why>`.
