# Stage 3 guide: electrochemical galvanic, Nernst & electrolytic cells (Component: ElectroCell)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) electrochemical cell bench promoting `SimGlass` twin 4-layer glass beakers, corroding/plating metallic electrodes, an inverted U-tube KCl salt bridge with migrating `K+` and `Cl-` ions, animated external electron flow, live voltmeter, and exact Nernst equation physics. Read `canvas.md` first.

## Start from
- `examples/simulations/science/ElectroCellShowcaseScene.js` (SimScene: Daniell cell switching Galvanic -> Equilibrium -> Electrolytic as opposing `E_ext` exceeds `1.10 V`, Nernst concentration cell adjusting `[Zn2+]` and `[Cu2+]`, and Standard Electrode Pair Builder discovering `Mg | Ag = +3.16 V`).

## Rules
- **Exact Nernst & Sign Invariants:** Always compute `E_cell = E0_cell - (0.0591 / n) * log10(Q)` with balanced stoichiometric exponents (`n = lcm(n_left, n_right)`). When `E_ext > E_cell + 0.03`, flip BOTH external electron direction AND salt-bridge `K+`/`Cl-` ion migration AND electrode corrosion/plating roles.
- **Reuse SimGlass Ware:** Draw half-cell beakers with `SimGlass.glassBox('beaker', ...)`, `drawGlass`, `drawGlassLiquid`, and `drawGlassFront` rather than flat rectangles.
- **Learner-First UX:** Start the Daniell cell at `E_ext = 0 V` (spontaneous galvanic) so raising `E_ext` past `1.10 V` visibly halts at equilibrium (`I = 0`) and then reverses into electrolytic plating (`celebrate()`).
- **Stage Layout:** Give `drawElectroCell(ctx, c, spec, rect, { t })` a full-width bench rect (`w >= 540, h >= 370`, e.g. `{ x: 18, y: 12, w: 644, h: 416 }`) and place compact readout chips via `chipRow(..., { variant: 'outline' | 'tint' })` in the bottom band (`y ~ 458`) rather than crowding the bench beside tall side panels.

## Exports
- `simulations/base/kit/SimElectroCellSpec.js`: `ELECTRODE_DB`, `ELECTRODE_IDS`, `electroCellSpec`
- `simulations/base/kit/SimElectroCellCanvas.js`: `drawElectroCell(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimElectroCellSpec.js
  ELECTRODE_DB = { Mg, Zn, Fe, Cu, Ag }
  ELECTRODE_IDS = ['Mg', 'Zn', 'Fe', 'Cu', 'Ag']
  electroCellSpec(o = {})  - Evaluate exact standard potential, Nernst potential, reaction quotient Q, Gibbs free energy, electron/ion flow directions, and Galvanic v...

# simulations/base/kit/SimElectroCellCanvas.js
  drawElectroCell(ctx, c, spec, rect, o = {})  - Main ElectroCell Canvas Renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimElectroCellSpec + SimElectroCellCanvas use - <why>`.
