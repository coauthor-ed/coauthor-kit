# Stage 3 guide: restriction digest, agarose gel, sticky-end ligation and PCR (Component: Biotech)

A `680x520` canvas `SimScene` wet-lab bench with three hands-on beats, each a real apparatus the learner
operates (no static figure at any point). Read `canvas.md` first.

## Start from
- `examples/simulations/science/BiotechShowcaseScene.js`: `static BEAT_STEP_MAP` gives one stage per beat
  (read in `enter(stage)`); `paintBiotechBench` paints the world (`drawBackdrop` + bench floor, vignette, motes).
- Glass is `SimGlass` (`drawGlass` behind, `drawGlassFront` over), round things are `drawBall`, the readout card
  is `drawCard`, motion is `SimAnim` (`spring`, `lagged`, `follow`), `busy()` is true until it lands.

## Beats (each starts in the problem state)
- **B0 Digest and gel.** Left: the `pBR322` plasmid as a twisted double-helix ring; EcoRI, BamHI, SalI and PstI
  sit on a bench ring at their palindrome (`dnaForm` = Circular | Linear). Tap one: it docks, its jaws snap and
  the ring opens into fragments. Right: an agarose submarine tank (translucent slab, wells, buffer, electrode
  wires) over a bench power supply with a 0 V / 100 V lever, synced both ways with the host `power` toggle.
  Power starts OFF. At 100 V bubbles stream off the electrodes, dye fronts run and bands migrate log-linearly
  (bp ladder beside `Yours` and `Target`). Goal: cut so YOUR lane matches TARGET; `celebrate()` once, after the run.
- **B1 Sticky ends.** The vector (EcoRI cut, 5' AATT overhang tiles) waits on the right; the gene insert
  (3' TTAA overhang) is a draggable piece on the left. Drag it into the cut: the base tiles pair and the
  hydrogen-bond bars snap in one pair at a time. `stickyMode` = Same (EcoRI + EcoRI) | Different (SalI insert,
  AGCT: 0 of 4 pair, `oops()` and recoil) | Blunt (SmaI: no overhang, nothing to hold). Then `Run DNA Ligase`:
  the ligase glides to the joint and seals the top nick, then the bottom one.
- **B2 PCR thermal cycler.** A bench-top cycler (heated lid, tube block) with a hero tube: double-stranded DNA
  unzips at 94 C, primers drift in and anneal at 55 C, Taq polymerase glides along at 72 C building the new
  strand. A rotary knob on the body has three detents (94 / 55 / 72 C), synced both ways with the host
  `pcrTemp` buttons. dNTPs drift even when idle (`CONTINUOUS = true`, the reason is in the file). A card shows
  the 2^n copy count and the live fluorescence curve with its Ct threshold line (`pcrRunCycle`, `+4 Cycles`).

## Rules
- **Digest stoichiometry:** `digestSpec()` gives circular DNA with n cut sites -> n fragments, linear -> n + 1
  (0 cuts -> 1 uncut band), plus `ampR` / `tetR` insertional inactivation flags.
- **Log-linear migration:** bands travel cathode (-) -> anode (+), distance proportional to `log10(bp)`; the
  smallest fragment is fastest.
- **Amplification:** `pcrSpec()` gives `copies = template x 2^cycles` and the Ct cycle where the curve crosses.
- **Direct manipulation:** a canvas drag of the lever, insert or knob calls `this.requestUiUpdate?.()` in
  `pointerUp()` so the host control follows; `oops()` for a wrong try, `celebrate()` once per find.

## Exports
- `simulations/base/kit/SimBiotechSpec.js`: `ENZYME_DB`, `PLASMID_PRESETS`, `BLOT_META`, `plasmidSpec`, `digestSpec`, `gelSpec`, `pcrSpec`
- `simulations/base/kit/SimBiotech.js`: `drawRestrictionEnzyme`, `drawLigase`, `drawPlasmidMap(ctx, c, vector, digest, rect, o) -> { hits }`, `drawElectrophoresisGel`, `drawPowerSupply`, `drawStickyEndDock`, `drawLivePcrChamber`, `PCR_PHASES`, `phaseAngle`, `knobTemp`, `paintBiotechBench`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimBiotechSpec.js
  ENZYME_DB = { EcoRI, BamHI, HindIII, SalI, PstI, SmaI }
  PLASMID_PRESETS = { pBR322, pUC19 }
  plasmidSpec(cfg = {})
  digestSpec(vector, activeEnzymes = [])  - Restriction digest calculator: Circular DNA with n cut sites -> n fragments (sum = sizeBp) Linear DNA with n cut sites -> n + 1 fragments...
  BLOT_META = { southern, northern, western }
  gelSpec(cfg = {})
  pcrSpec(cfg = {})

# simulations/base/kit/SimBiotech.js
  fmtCount(n)  - Copies in short form (1,024 / 1.05M).
  paintBiotechBench(ctx, c, t, o = {})  - The lab world every biotech beat stands in: riso paper, a bench top at o.benchY, motes, vignette.
  drawRestrictionEnzyme(ctx, c, x, y, size = 44, o = {})  - A chunky scissor-shaped restriction enzyme: two cushioned molecular jaws on a hinge boss.
  drawLigase(ctx, c, x, y, size = 62, o = {})  - DNA ligase / Taq polymerase: a C-clasp that closes on a strand as sealT goes 0 -> 1.
  drawPlasmidMap(ctx, c, vector, digest, rect, o = {})  - A tactile DNA substrate: a twisted double-helix plasmid ring (two interwown strands with base-pair rungs and nucleotide beads) with its g...
  drawElectrophoresisGel(ctx, c, gel, rect, o = {})  - A submarine agarose gel tank in SimGlass, seen from the front: a translucent slab with wells at the cathode end, buffer over it, a platin...
  drawPowerSupply(ctx, c, rect, o = {})  - A bench power supply with a 0 V / 100 V lever, a lit display, an LED and two leads up to the tank posts (o.posts: { black: {x, y}, red: {...
  drawStickyEndDock(ctx, c, rect, o = {})  - mode: 'same' (EcoRI + EcoRI) | 'diff' (EcoRI + SalI: 0 of 4 pair, refused) | 'blunt' (SmaI:/** Sticky-end ligation as one ladder: the vec...
  PCR_PHASES  - Thermal cycler knob: three detents, each a PCR step temperature.
  phaseAngle(id)
  knobTemp(a)  - The temperature the knob shows at angle a: between two detents it reads between their values.
  drawLivePcrChamber(ctx, c, state, rect, o = {})  - A bench-top PCR thermal cycler: a body with a heated lid standing open behind a tube block, the reaction tube (SimGlass) zoomed so the DN...
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimBiotechSpec + SimBiotech use - <why>`.
