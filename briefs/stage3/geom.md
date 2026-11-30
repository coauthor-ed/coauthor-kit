# Stage 3 guide: geometry (Component: Geom)

SVG geometry: points, circles, segments, angle arcs, right-angle squares, a dragged point constrained to a circle or a segment, an area model. Read `svg.md` first.

## Start from
- `examples/simulations/maths/GeomShowcaseScene.js` (SvgScene + `geomFigure` + `geomSvg` + `geomHandles`): copy it.
- Area model / algebra tiles: `areaGridSvg` (SVG) in the same module; the canvas twin `maths/AreaTilesShowcaseScene.js` is a canvas scene, not for an SvgScene.

## Rules
- Build the figure in stage px with `place`; points are `{ id, x, y, label }` or `{ id, onCircle, angleDeg }`. Degrees: 0 = east, clockwise on screen.
- A perpendicular bisector, a diameter or any extended line is a `segments` entry with `extend: 'both'`; right-angle squares are `rightAngles: [{ at, from, to }]`. Do not hand-draw them.
- Pass `points: [ids]` to `geomSvg` to choose which points draw dots and letters (midpoints and helper ends stay invisible); do not also draw the letters yourself.
- The reading a chip shows must be measured from the drawn figure (`angleAt`, `dist`), never asserted.
- Where a point is when a figure is built from angles: derive the true case (acute, right, obtuse) with a 5-line `node -e`, not by hand.

## Geometry manual and API (from kit-api, copied in)
```text

SimGeom - geometry figures as SVG in the DOM (SimSvg stage), in the
vocabulary of the engine's GeometryDiagram (`diagram` JSON), so authors
learn one language. Adds what a static figure cannot: drag a point
(constrained to a circle or a segment), live angle/length readings, area
models. Build the figure in stage px (`place` maps figure units onto the
stage), so lines and labels keep their size in portrait.

  const fig = geomFigure({ points: [{ id, x, y, label } | { id, onCircle, angleDeg }], circles: [{ id, center, radius | through }],
                           place: { x, y, s } });     // stage = place + s * figure units
  fig.pt('A') -> { x, y }    fig.circle('c1') -> { x, y, r }    fig.set('D', { x, y })
  geomSvg(fig, { segments, polygons, angles, rightAngles, parallelMarks, circles, points, labels,
                 letterSize (22), halo (bg-deep; 'paper' = bg-surface), flat (no drop shade under lines) }) -> { svg, over }
    segments: [{ from, to, extend: 'none'|'start'|'end'|'both', style: 'dashed', ticks: 0..3, label, tone }]
    polygons: [{ points: [ids], fill: 'primary'|'success'|'error'|'muted' | tone }]
    angles:   [{ at, from, to, label, tone, radius }]   arcs stack outward at a shared vertex
    rightAngles: [{ at, from, to }], parallelMarks: [{ from, to, count }]
    circles:  [{ id | center, radius | through, startDeg, endDeg, fill, style, tone }]
  const h = geomHandles(fig, ['D'], { constrain: { D: 'c1' | ['A', 'B'] }, snapDeg, min, max });
  h.hit(p) -> id | null   h.move(id, p)          (from SvgScene pointerDown / pointerMove)
  angleAt(fig, at, from, to) -> degrees (0..180)    dist(fig, a, b) -> px
  areaGridSvg(rect, { cols: [a, b], rows: [a, b], labels: [[...], [...]], tones }) -> { svg, over }   area model
  GEOM_CSS                                          overlay CSS (area-model labels)
On plain points { x, y } (stage px):
  footOf(P, A, B) -> { x, y, t }   distToLine(P, A, B)   distToSeg(P, A, B)   lineCircle(A, B, c) -> [P0, P1] | null
  letterSvg(x, y, text, { size, tone, halo, weight }) -> svg   a point letter, haloed, centred on (x, y)
  letterSpot(P, segs [[Q, R]...], { r, dirs }) -> { x, y }       the roomiest spot round P, off every segment
  lengthChipSvg(A, B, text, { size, tone, away, side, gap, t }) -> { svg, box }   pill beside AB's midpoint (t along), off the line
  arcHighlightSvg(c, aDeg, bDeg, { major, width, tone }) -> svg   thick stroke on circle c from a to b (minor default)
  reflexAngleSvg(O, A, B, { radius, tone, label, size, fill }) -> { svg, box }   the angle AOB the long way (> 180)
Ellipses, sectors, text on an arc (e = { x, y, rx, ry }; ellipse degrees are the parameter angle, clockwise on screen):
  ellipseAt(e, deg) -> { x, y, deg }        ellipseTangents(P, e) -> [T0, T1] | null   tangent points from an outside point
  ellipseArcD(e, aDeg, bDeg) -> d            the ellipse clockwise from a to b (b - a >= 360: the whole ellipse)
  ellipseRimSvg(e, { hidden: [a, b], tone, width, dash }) -> svg   outline; the hidden span (clockwise a -> b) dashed
  sectorD(c, aDeg, bDeg) -> d                a sector (pie) of circle c, clockwise from a to b
  arcTextSvg(c, aDeg, bDeg, text, { gap, size, tone, halo, weight }) -> svg   text bent along the arc's middle, upright
Degrees: 0 = east, clockwise on screen (y down), as in GeometryDiagram.
Point labels sit outward from the figure's centre, never on a line.
```
```text
# simulations/base/kit/SimGeom.js
  geomFigure
  angleAt
  dist
  geomHandles
  areaModel
  geomSvg(fig, o = {})  - The figure as SVG + overlay chips (see the header). @opts segments, polygons, angles, rightAngles, parallelMarks, circles, points, labels
  areaGridSvg(rect, o = {})  - Area model: rect split by cols/rows lengths; labels[r][c] = text or ['sup', 'a', 2] etc. @opts cols, rows, labels, tones
  GEOM_CSS  - Overlay CSS (area-model labels). Add it to the scene CSS.
  footOf, distToLine, distToSeg, lineCircle  - (re-exported from SimGeomSpec)
  letterSvg(x, y, text, o = {})  - A point letter centred on (x, y), with a halo. @opts size, tone, halo, weight, cls
  letterSpot(P, segs, o = {})  - The roomiest of dirs spots at distance r round P. @opts r, dirs
  lengthChipSvg(A, B, text, o = {})  - A length chip beside AB's midpoint, off the line. @opts size, tone, gap, away, side, t
  arcHighlightSvg(c, aDeg, bDeg, o = {})  - Thick stroke on circle c, minor arc unless major. @opts width, tone, major
  reflexAngleSvg(O, A, B, o = {})  - The angle AOB the long way round, label chip on its bisector. @opts radius, tone, label, size, fill
  ellipseAt(e, deg)  - The point at parameter angle deg on ellipse e { x, y, rx, ry }.
  ellipseTangents(P, e)  - The two tangent points on ellipse e from an outside point P (null when inside).
  ellipseArcD(e, aDeg, bDeg)  - Path d of ellipse e clockwise from a to b (360: the whole ellipse).
  ellipseRimSvg(e, o = {})  - Ellipse outline, the hidden span dashed. @opts hidden, tone, width, dash
  sectorD(c, aDeg, bDeg)  - Path d of a sector (pie) of circle c, clockwise from a to b.
  arcTextSvg(c, aDeg, bDeg, text, o = {})  - Text bent along the arc's middle, upright, reading left to right. @opts gap, size, tone, halo, weight

# simulations/base/kit/SimGeomSpec.js
  geomFigure(o = {})  - Build a figure; points may be an array or a map id -> [x, y] | { onCircle, angleDeg }. @opts points, circles, place
  angleAt(fig, at, from, to)  - Interior angle at `at` between rays to `from` and `to`, in degrees.
  dist(fig, a, b)
  geomHandles(fig, ids, o = {})  - Drag handles. constrain: { id: circleId | [a, b] }; snapDeg, min/max limit a circle angle. @opts constrain, snapDeg, min, max, r
  areaModel(o = {})  - Area model as DATA: a rectangle split by column and row lengths.
  footOf(P, A, B)  - Foot of the perpendicular from P to line AB: { x, y, t }.
  distToLine(P, A, B)  - Distance from P to the infinite line AB.
  distToSeg(P, A, B)  - Distance from P to the segment AB.
  lineCircle(A, B, c)  - Line AB clipped to circle c: [P0, P1] or null.
```

## Design note, `Kit use:` line
`Kit use: SvgScene use - <why>; SimGeom use - geomFigure + geomSvg + geomHandles ...`. Do not list canvas parts (`SimGeomCanvas`, `SimScene`) for an SVG scene.
