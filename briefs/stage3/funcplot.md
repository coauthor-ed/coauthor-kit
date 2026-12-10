# Stage 3 guide: function plots, calculus, conics and LPP (Component: FuncPlot)

Piecewise functions, asymptotes, limit holes, secant/tangent slopes, Riemann sums and definite integrals, cyclic P-V loops, conic sections, phase regions, ODE slope fields, unit-circle trig sync, and Quadrant I LPP feasible regions. Read `svg.md` first.

## Start from
- Calculus, conics and slope fields: `examples/simulations/maths/CalculusFuncShowcaseScene.js` (SvgScene).
- Unit circle, draggable circle chords/tangents, LPP feasible region, inequality rays and sign bands: `examples/simulations/maths/MathsExtShowcaseScene.js` (SvgScene).

## Rules
- Maths stays flat on crisp graph paper: no texture, no glow, closed `var(--sim-*)` tokens only.
- Build the coordinate frame with `planeFrame` + `planeSvg` (`SimPlaneSvg.js`), then layer `SimFuncPlotSvg` primitives onto it.
- Open holes (`filled: false`) vs closed endpoints (`filled: true`) must match the domain inequalities in the prose.
- LPP scenes use Quadrant I (`x >= 0, y >= 0`) and derive corner-point `Z` values from `feasibleRegionSpec(...).cornerValues(c1, c2)` so the table and plot never disagree.

## Exports
- `simulations/base/kit/SimFuncPlotSvg.js`:
  - `funcCurveSvg(f, pieces, o)` - piecewise curves, dashed asymptotes, open/closed holes
  - `secantTangentSvg(f, fn, dfn, o)` - secant + tangent + rise/run triangle
  - `areaUnderCurveSvg(f, o)` - exact / left / right / mid / trap Riemann & area between two curves
  - `cyclicLoopSvg(f, pts, o)` - closed P-V loop with CW/CCW arrows & work sign pill
  - `conicSvg(f, o)` - circle, parabola, ellipse, hyperbola with foci, directrix, asymptotes
  - `phaseRegionSvg(f, regions, o)` - shaded regions + triple/critical markers
  - `slopeFieldSvg(f, dydxFn, o)` - 1st-order ODE direction field + RK4 solution curve
- `simulations/base/kit/SimUnitCircleSvg.js`:
  - `unitCircleSpec(angleRad, o)` - sin/cos/tan, quadrant I-IV, ASTC, principal branch lock
  - `unitCircleSvg(rect, spec, o)` - unit circle + optional synced trig wave
- `simulations/base/kit/SimPlaneSvg.js` (LPP additions):
  - `feasibleRegionSpec(constraints, bounds)` - pure half-plane polygon clipper + `cornerValues(c1, c2)`
  - `halfPlaneSvg(f, constraint, o)`, `feasibleRegionSvg(f, poly, o)`, `objectiveSweepSvg(f, { c1, c2, z }, o)`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimFuncPlotSvg.js
  funcCurveSvg(f, pieces = [], o = {})  - Piecewise curves with vertical/horizontal/oblique dashed asymptotes and open/closed limit holes.
  secantTangentSvg(f, fn, dfn, o = {})  - Secant-to-Tangent live derivative explorer. o: { x0, h = 1, showTriangle = true, showTangent = true, secantTone = 2, tangentTone = 3, poi...
  areaUnderCurveSvg(f, o = {})  - Definite integral / Riemann sum / signed area / area between two curves.
  cyclicLoopSvg(f, pts = [], o = {})  - Closed thermodynamic P-V cyclic loop with CW / CCW directional arrows & work-sign pill. pts: [{ x, y }] (or [[x, y], ...]).
  conicSvg(f, o = {})  - Conic sections: exact parametric curves clipped to the plot, with foci, directrix, and asymptotes.
  phaseRegionSvg(f, regions = [], o = {})  - Phase / tail shading (normal distribution tails, P-T phase diagrams, stability regions) with triple/critical/point markers.
  slopeFieldSvg(f, dydxFn, o = {})  - 1st-order ODE slope / direction field dy/dx = dydxFn(x, y) + optional RK4 particular solution curve.

# simulations/base/kit/SimUnitCircleSvg.js
  unitCircleSpec(angleRad, o = {})  - Pure unit-circle trig spec for angleRad (radians, 0 = east, counter-clockwise positive).
  unitCircleSvg(rect, spec, o = {})  - Render the unit circle built on SimCircleSvg + SimGeom paper-circle grammar, with subtle graph-paper grid, coloured sin / cos / tan segme... [opts: showWave (true when rect.w >= 390), showCosWave (true), showTan (true), showAstc (true),]

# simulations/base/kit/SimPlaneSvg.js
  fmtCoord(v)  - A number as text with the real minus; integers plain, else up to 2 decimals.
  textWidth(text, size = 18)  - Generous width estimate of bold UI text at `size` px.
  planeFrame(rect, xr, yr, o = {})  - The equal-unit frame (see the header).
  planeHit(f, p, o = {})  - A stage point to snapped, clamped data coords; null when well outside the grid.
  tickBoxes(f, o = {})  - px boxes of the tick numbers and x / y / O (what a tag must not cover).
  planeSvg(f, o = {})  - Graph paper, axes, arrowheads, x / y / O and tick numbers (see the header).
  placeTag(f, at, text, o = {})  - Place a tag of `text` round px anchor `at` (see the header). @opts place, r, size, avoid, numbers
  pointSvg(f, x, y, o = {})  - A point with an optional tag and guides (see the header).
  clipLine(f, a, b)  - y = ax + b clipped to the frame: data endpoints [left, right] (or null). Vertical: a = Infinity, b = x.
  lineSvg(f, a, b, o = {})  - The line y = ax + b clipped to the frame (see the header).
  lineThroughSvg(f, P, Q, o = {})  - The line through P and Q, extended to the frame (see the header).
  lineDrawOn(live, key, f, a, b, t, o = {})  - y = ax + b drawing itself by x on the live layer (see the header).
  stepTriangleSvg(f, x0, a, b, o = {})  - The "1 across, a up" step triangle under y = ax + b from x0 (see the header).
  interceptSvg(f, b, o = {})  - The y-intercept (0, b) as a ring on the y-axis with its tag (see the header).
  mathSvg(x, y, src, o = {})  - One line of maths as SVG text (see the header). src: 'm = {4/8} = {1/2}', 'm = {y_2 - y_1/x_2 - x_1}', '{Delta y/Delta x}'.
  slopeSvg(x, y, rise, run, o = {})  - The slope readout "m = rise/run" with a true stacked fraction (see the header). rise / run: numbers (or text).
  reflectPoint(P, mirror)  - The image of P in a mirror: 'x' | 'y' (an axis), 'O' (the origin), { a, b } | { P, Q } | { x } (a line).
  mirrorSvg(f, mirror, P, o = {})  - A reflection (see the header): the mirror lit, P and its image P', a dashed join, equal-distance ticks on its two halves and a right-angl...
  translateSvg(f, P, dx, dy, o = {})  - A translation by (dx, dy) from P (see the header): the run arrow across, then the rise arrow up (or down), each labelled, the image point...
  angleArcSvg(f, line, o = {})  - The angle theta a line makes with the positive x-axis, 0 to 180 degrees, as an arc at the point where it cuts the x-axis (o.at: a data x ...
  cutTriangleSvg(f, line, o = {})  - The triangle a line cuts off with the axes (O, its x-intercept, its y-intercept), shaded (see the header). line: { a, b } | { P, Q }.
  quadrantsSvg(f, o = {})  - Quadrants I to IV (anticlockwise from top right): a soft tint and a big numeral in each quadrant's visible part (see the header).
  dragPoint(frame, o = {})  - A grid-snapped draggable point (see the header).
  SIM_PLANE_MOTION_CSS  - Arrival motion classes for the parts below (add to the scene css).
  curveRuns(f, fn, o = {})  - The visible polylines of y = fn(x) sampled over [o.from, o.to] (default the frame), in data units: a break where fn is not finite, at eac...
  curveSvg(f, fn, o = {})  - The graph of y = fn(x) (see curveRuns for breaks and clipping).
  endDotSvg(f, x, y, o = {})  - An end dot at (x, y): o.open true = not included (a ring on the paper), else filled = included. o = { open, tone (1), r (7), dim, narr }.
  stepsSvg(f, o = {})  - The step graph y = fn(x) with steps o.step wide (default the greatest integer [x]: fn Math.floor, step 1) over [o.from, o.to] (default th...
  projectSvg(f, P, o = {})  - The projection of point P on an axis: a dashed drop from P to the foot of the perpendicular on the axis (o.axis 'x': straight down or up ...
  projectBandSvg(f, range, axis = 'x', o = {})  - A thick band on an axis for a domain or a range: [lo, hi] on axis 'x' or 'y' (null or +-Infinity: to the frame edge with an arrow, "goes ...
  meetingsAt(items, k, o = {})  - Where the vertical line x = k meets a graph. items: a point list [[x, y] | { x, y }...] (exact x match), a function y = fn(x), a list of ...
  meetWords(n)  - The count words for n meetings: 'meets once', 'meets twice', 'meets 3 times', 'no meeting'.
  vlineSvg(f, k, o = {})  - The vertical line x = k across the grid, its meeting points with a graph ringed and the count in words at the top, beside the line (o.cou...
  sweepSvg(f, ks, o = {})  - The vertical line sweeping across: the line at each k in ks, shown in turn (o.each seconds apart, 0.14) from o.draw seconds, each with it...
  shiftSvg(f, fn, dx, dy, o = {})  - A graph shift: every point of y = fn(x) moved by (dx, dy) (data units), the original kept faint under it.
  feasibleRegionSpec(constraints = [], bounds = { x0: 0, x1: 10, y0: 0, y1: 10 })  - Pure Sutherland-Hodgman LPP feasible-region polygon solver (zero DOM).
  halfPlaneSvg(f, constraint, o = {})  - Draw a single linear inequality half-plane a*x + b*y <= c (or >= c) on planeFrame f: shaded feasible (or hatched infeasible) half + clipp... [opts: tone (1), shade ('feasible' | 'infeasible' | 'none'), opacity (0.1), width (3.5), label, size, avoid, out]
  feasibleRegionSvg(f, polySpec, o = {})  - Draw the feasible polygon returned by feasibleRegionSpec (or raw vertex array) on planeFrame f, with shaded interior, crisp rim, corner v... [opts: tone (3), opacity (0.24), rimWidth (4), showCorners (true), cornerTags (true), label, size]
  objectiveSweepSvg(f, obj, o = {})  - Draw an LPP iso-profit / iso-cost objective sweep line c1*x + c2*y = z on planeFrame f, with optional gradient increase arrow and optimal... [opts: tone (2), width (4.5), dash ('10 7'), showDir (true), poly (feasibleRegionSpec),]
```

## Design note, `Kit use:` line
`Kit use: SvgScene use - <why>; SimPlaneSvg + SimFuncPlotSvg use - <why>`.
