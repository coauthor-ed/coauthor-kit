# Stage 3 guide: metabolic pathways (Component: Pathway)

Full-bleed `680x520` canvas `SimScene`: glycolysis in the cytosol, Krebs in a mitochondrion, Calvin in a
chloroplast. Each beat is a living cell (blob membrane with a dotted two-tone bilayer, grain, motes), metabolites
are carbon-bead rings wearing an `nC` badge, enzymes are clamp stations that close on the token, coins burst into
a bottom ledger, and a tap parks an inhibitor wedge. Read `canvas.md` first.

## Start from
- `examples/simulations/science/PathwayShowcaseScene.js`: 3 beats, `Step - / Step +`, `Reset (Step 0)` and a
  segmented `inhibitor` control (`Normal Flow` | `Inhibitor / Dark`). Copy it, keep the spec shape.

## Parts
- `simulations/base/kit/SimPathwaySpec.js`: `PATHWAY_PRESETS` (`glycolysis`, `krebs`, `calvin`) and
  `pathwaySpec(cfg)` -> `{ id, title, steps[{ enzyme, inputs, outputs }], nodes[{ id, label, carbons }],
  maxStep, effectiveStep, blocked, inhibitorStep, complete, ledger, ledgerKeys, compartment }`.
- `simulations/base/kit/SimPathway.js`: `drawPathwayStage(ctx, c, spec, o) -> { hits }` (also takes `rect`),
  `pathwayLayout(spec, rect)`, `drawPathwayCoin`, `pathwayCoinColor`, `PATHWAY_COIN_TONE`, `PATHWAY_INTRO_S`.
- `o = { t, smoothStep, wedge, dark, buildup, intro, fx }`: `wedge` = blocked station index (`-1` none),
  `dark` = Calvin grana unlit, `buildup` 0..1, `intro` 0..1 (Krebs pyruvate arrival), `fx` flashes and puffs.

## Rules
- Stoichiometry: glycolysis net `+2 ATP`, `+2 NADH`; Krebs per turn `+1 ATP, +3 NADH, +1 FADH2, +2 CO2`;
  Calvin per glucose `-18 ATP, -12 NADPH, -6 CO2 -> +1 Glucose`. The unit tests pin these: never edit them.
- Stage rect `{ x: 8, y: 50, w: 664, h: 394 }`, ledger `chipRow` at `y = 466`, title and step pills at `y = 30`.
- Problem state first: step 0, empty ledger. `celebrate()` once per completed pathway, never per click.
- Direct manipulation: `pointerDown(pt)` hit-tests `hits` (`kind: 'station'`, `cx, cy, r`; the Calvin grana is
  one more hit). A tap sets `wedge = index` and the spec `inhibitorStep`: upstream tokens queue and the
  `buildup` gauge rises, downstream starves (dashed red track, dimmed stations, no coins). Tap again to release.
- `pointerUp()` calls `this.requestUiUpdate?.()` so the host `inhibitor` control follows the canvas.
- Labels on the art sit at `MIN_PX` (14 px) on a `bgDeep` halo. Keep them off the bilayer and inside the stage:
  a ring beat draws its buildup gauge in the centre readout, never over a token or enzyme label.
- `static CONTINUOUS = true` here only because the membrane wobble, motes and grana shimmer never end. Say why
  in a comment, or leave it `false`.

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimPathwaySpec.js
  PATHWAY_PRESETS = { glycolysis, krebs, calvin }
  pathwaySpec(cfg = {})

# simulations/base/kit/SimPathway.js
  PATHWAY_INTRO_S = 3.4
  PATHWAY_COIN_TONE = { ATP: 'gold', NADH: 's1', FADH2: 's5', NADPH: 's3', CO2: 'waste', Glucose: 's2' }  - Which closed-palette token each ledger metabolite is drawn in.
  pathwayCoinColor(c, key)
  pathwayLayout(spec, rect)  - The beat's geometry in canvas px: stations, nodes, the live token placements for a smooth step, and the points coins and celebrations sta...
  drawPathwayCoin(ctx, c, x, y, r, key, o = {})  - An energy coin: a ball with a rim and its metabolite's letter.
  drawPathwayStage(ctx, c, spec, rect, o = {})  - Draw one beat: the organelle, its stations, the live tokens and the blockage state.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimPathwaySpec + SimPathway use - <why>`.
