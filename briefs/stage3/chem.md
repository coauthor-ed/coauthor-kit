# Stage 3 guide: chemical structures, projections and reactions (Component: ChemStruct)

2D skeletal/aromatic/stereochemical molecules (SMILES via lazy-loaded `vendor/smiles-drawer.js`), Newman/Fischer/Haworth projections, resonance brackets, curved electron-pair & fishhook mechanism arrows, stacked-reagent reaction schemes, and stoichiometric equation balancing. Read `svg.md` or `dom.md` first.

## Start from
- `examples/simulations/science/ChemStructRxnShowcaseScene.js` (SimScene on `SimAtom.drawDepthField`: SMILES Skeletal/Ball-and-Stick toggle + clickable functional groups, interactive SN2 reaction-progress playback, draggable Butane Newman + energy curve, Fischer<->Haworth glucose, and `SimBalance` tilting pan-balance stoichiometry).

## Rules
- Always `await loadSmilesDrawer()` in `setup()` before calling `chemLayoutSpec()`.
- Ionic species in SMILES MUST be bracketed (`[H+]`, `[OH-]`, `[NH4+]`, `[Cl-]`) - bare `H+` throws a validation error.
- **Quill Chemistry Material:** Prefer `SimScene` + `SimAtom.drawDepthField` + `drawSmilesMolecule`/`drawNewman`/`drawFischer`/`drawHaworth` (matching `AtomShowcaseScene`'s tactile `drawBall`/`drawBond` look) for interactive lessons; use `chemStructSvg` / `chemRxnHtml` for inline DOM/SVG reaction cards.
- **UX Rule (Stoichiometry & Mechanisms):** Start equation-balancing beats UNBALANCED on a tilting `SimBalance` pan scale with discrete `-/+` coefficient steppers (never continuous sliders for integer counts) and call `celebrate()` once balanced; start mechanisms interactive (progress scrubber / Play) and let learners tap functional groups or drag Newman dihedral angles directly.
- Never use `smiles-drawer`'s `ReactionDrawer`; compose DOM schemes with `SimChemRxn.chemRxnHtml()`.

## Exports
- `simulations/base/kit/SimChemStructSpec.js`:
  - `loadSmilesDrawer()`, `validateSmiles(smiles)`
  - `chemLayoutSpec(smiles, o)` - `{ box, atoms (+ hydrogens), bonds, rings, atomAt(i), bondMid(a, b) }`; `showCarbons: 'none'|'terminal'|'acyclic'|'all'`
  - `newmanSpec({ front, back, dihedralDeg, r })` + `newmanPotentialKj(deg, profile, maxKj)` (ethane 3-fold + authentic butane steric profile)
  - `fischerSpec({ top, bottom, centers })` - cross geometry + `stereoClass: 'D'|'L'`
  - `haworthSpec({ ring: 'pyranose'|'furanose', anomer: 'alpha'|'beta', subs })` - perspective ring (zero overlaps)
  - `balanceCheckSpec(reactants, products, userCoeffs)` - element & charge balance audit
- `simulations/base/kit/SimChemStruct.js`:
  - Canvas2D (`SimAtom` material): `chemAtomTone`, `drawSmilesMolecule(ctx, c, spec, rect, o)` (`style: 'quill'|'ballStick'`), `drawCurvedArrow`, `drawNewman`, `drawNewmanEnergyCurve`, `drawFischer`, `drawHaworth`
  - SVG/DOM: `CHEM_THEME`, `CHEM_STRUCT_CSS`, `curvedArrowSvg`, `chemStructSvg(spec, o)`, `newmanSvg`, `newmanEnergyCurveSvg`, `fischerSvg`, `haworthSvg`
- `simulations/base/kit/SimChemRxn.js`:
  - `CHEM_RXN_CSS`, `chemFormulaHtml(raw)`, `chemRxnHtml(cfg, o)` (`forward|reversible|resonance|retro`, `above`/`below` reagents, `steps` stepper), `balanceAuditHtml(check)`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimChemStructSpec.js
  loadSmilesDrawer()  - Lazy-load vendored smiles-drawer@2.4.2 (native ESM, zero external deps).
  setSmilesDrawer(sd)  - Optional synchronous injection (e.g. from tests).
  getSmilesDrawer()  - Return already-loaded smiles-drawer module or null.
  validateSmiles(smiles)  - Validate a SMILES string upfront and throw an actionable error on common authoring mistakes (such as unbracketed ions like 'H+' -> '[H+]').
  chemLayoutSpec(smiles, o = {})  - Compute deterministic 2D molecular layout and anchor map via smiles-drawer's Parser + Preprocessor.
  chemLayoutSpecAsync(smiles, o = {})  - Async convenience wrapper that ensures smiles-drawer is loaded first.
  newmanPotentialKj(dihedralDeg, profile = 'ethane', maxKj = null)  - Torsional potential energy E(phi) in kJ/mol for ethane (3-fold symmetric, 12.5 kJ/mol barrier) or butane (syn-eclipsed 19.0, gauche 3.8, ...
  newmanSpec({ front = ['H', 'H', 'H'], back = ['H', 'H', 'H'], dihedralDeg = 60, r = 46, cx = 110, cy = 105, barrierKj = null, profile = null, } = {})  - Pure geometry for a Newman projection along a C-C bond. front: [top, bottomRight, bottomLeft] substituents back: [top, bottomRight, botto...
  fischerSpec({ top = 'CHO', bottom = 'CH2OH', centers = [ { left: 'H', right: 'OH', label: 'C2' }, { left: 'OH', right: 'H', label: 'C3' }, { left: 'H', right: 'OH', label: 'C4' }, { left: 'H', right: 'OH', label: 'C5' }, ], cx = 105, topY = 34, stepY = 38, armW = 48, } = {})  - Pure geometry for a Fischer cross projection (sugars, amino acids). centers: [{ left, right, label? }] top-to-bottom.
  haworthSpec({ ring = 'pyranose', anomer = 'alpha', subs = null, cx = 135, cy = 115, rx = 72, ry = 44, bondH = 28, } = {})  - Pure geometry for a Haworth perspective ring (pyranose 6-ring or furanose 5-ring).
  parseFormulaCounts(raw)  - Parse a chemical formula with optional parentheses, hydrates (dot), and ionic charge.
  balanceCheckSpec(reactants = [], products = [], userCoeffs = null)  - Check stoichiometric atom & charge balance for a chemical equation.

# simulations/base/kit/SimChemStruct.js
  loadSmilesDrawer
  validateSmiles
  chemLayoutSpec
  chemLayoutSpecAsync
  newmanSpec
  newmanPotentialKj
  fischerSpec
  haworthSpec
  CHEM_THEME  - Closed-palette element theme passed directly to smiles-drawer SvgDrawer (zero hex).
  CHEM_STRUCT_CSS
  curvedArrowSvg(p1, p2, o = {})  - Bold Quill curved electron-pair or fishhook mechanism arrow.
  chemStructSvg(spec, o = {})  - Render a molecule spec as Quill-styled inline SVG `{ svg, over }`.
  newmanSvg(spec, o = {})
  newmanEnergyCurveSvg(rect, dihedralOrSpec, barrierKj = null, o = {})  - Synced Newman Torsional Energy Curve E(phi) with Y/X ticks, gridlines, labels & live bead.
  fischerSvg(spec, o = {})
  haworthSvg(spec, o = {})
  chemAtomTone(c, sym)  - Unified Quill element palette extending SimAtom.atomTone for organic/inorganic SMILES.
  drawCurvedArrow(ctx, c, p1, p2, o = {})  - Chunky Quill curved electron-pushing arrow (pair or fishhook) on Canvas2D.
  drawSmilesMolecule(ctx, c, spec, rect, o = {})  - Render any chemLayoutSpec(smiles) on Canvas2D using SimAtom's unified tactile Quill material (drawBond + drawBall + drawFocus + atomTone)...
  drawNewman(ctx, c, spec, o = {})  - Tactile SimAtom-styled Newman projection on Canvas2D (no grey gloss smudge!).
  drawNewmanEnergyCurve(ctx, c, rect, spec)  - Clean translucent Quill panel plotting Newman torsional energy E(phi) (ethane or butane).
  drawFischer(ctx, c, spec, o = {})  - Tactile Quill Fischer cross projection on Canvas2D.
  drawHaworth(ctx, c, spec, o = {})  - Tactile Quill perspective Haworth ring on Canvas2D (zero overlaps, SimAtom ring O + anomer glow).

# simulations/base/kit/SimChemRxn.js
  balanceCheckSpec
  parseFormulaCounts
  CHEM_RXN_CSS
  chemFormulaHtml(raw)  - Format an ASCII chemical formula (e.g. 'H2SO4', 'Cr2O7^2-', 'OH-') into clean HTML sub/sup.
  chemRxnHtml(cfg, o = {})  - Render a full reaction scheme (or selected step of a multi-step mechanism) as responsive HTML.
  balanceAuditHtml(check)  - Render compact element-by-element balance verification badges from balanceCheckSpec().
```

## Design note, `Kit use:` line
`Kit use: SimScene + SimAtom + SimBalance + SimChemStruct use - <why>` (or `DomSimulation + SimChemRxn`).
