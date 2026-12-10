# Stage 3 guide: molecular biology (replication fork, lac operon, Sanger sequencing) (Component: MolBio)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) molecular biology workbench featuring an animated antiparallel DNA replication fork (gliding Helicase wedge, continuous `5'->3'` leading strand vs discontinuous `5'->3'` lagging Okazaki fragments with RNA primers and DNA ligase nick sealing), an interactive `E. coli lac` operon switch (allolactose inducer detaching LacI repressor + low-glucose cAMP-CAP boost), and a 4-colour Sanger ddNTP capillary chromatogram with interactive base-call cursor. Read `canvas.md` first.

## Start from
- `examples/simulations/science/MolBioShowcaseScene.js` (SimScene: Beat 0 Replication Fork slider + DNA Ligase seal, Beat 1 Interactive `lac` Operon toggle + clickable Operator/CAP regions, Beat 2 Interactive 4-colour Sanger capillary chromatogram with click/drag base-call cursor).

## Rules
- **Strict Antiparallel `5'->3'` Synthesis:** DNA Polymerase III ONLY synthesizes `5'->3'`. Leading strand grows continuously toward the fork (`3'->5'` template); lagging strand grows discontinuously as Okazaki fragments `5'->3'` AWAY from the fork with RNA primers until sealed by DNA ligase.
- **Dual-Control `lac` Operon Logic:** Repressor detachment (Lactose present -> allolactose) is necessary for transcription (`25%` basal); maximal `100%` expression requires BOTH Lactose present AND Low Glucose (`cAMP-CAP` boost).
- **Deterministic Sanger Traces:** `sangerTraceSpec()` generates deterministic Gaussian 4-channel electropherogram peaks (`A`, `T`, `G`, `C`) matching the exact read sequence, fragment length, GC%, and FASTA header.

## Exports
- `simulations/base/kit/SimMolBioSpec.js`: `COMPLEMENT_MAP`, `DEFAULT_FORK_TEMPLATE`, `LAC_GENES`, `SANGER_PRESETS`, `complementBase`, `complementStrand`, `replicationForkSpec`, `lacOperonSpec`, `sangerTraceSpec`
- `simulations/base/kit/SimMolBioCanvas.js`: `drawReplicationFork(ctx, c, spec, rect, o) -> { hits }`, `drawLacOperon(ctx, c, spec, rect, o) -> { hits }`, `drawSangerChromatogram(ctx, c, spec, rect, o) -> { hits, plotRect }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimMolBioSpec.js
  COMPLEMENT_MAP
  DEFAULT_FORK_TEMPLATE = 'TACGCTAGGCATGCTAGCTA'
  LAC_GENES
  SANGER_PRESETS
  complementBase(base)
  complementStrand(seq)
  replicationForkSpec({ templateSeq = DEFAULT_FORK_TEMPLATE, forkProgress = 0.55, ligaseSealed = false, fragmentSize = 4, } = {})  - Antiparallel DNA Replication Fork specification. Top template runs 3'->5' (left to right) so Leading strand grows 5'->3' continuously tow...
  lacOperonSpec({ lactose = false, glucose = 'high', } = {})  - E. coli lac Operon Boolean + Quantitative Regulation specification.
  sangerTraceSpec({ preset = 'brca', sequence = null, cursorIndex = 0, samplesPerBase = 12, } = {})  - Deterministic Sanger ddNTP 4-colour capillary electropherogram specification.

# simulations/base/kit/SimMolBioCanvas.js
  drawReplicationFork(ctx, c, spec, rect, o = {})  - Beat 0: Live DNA Replication Fork renderer.
  drawLacOperon(ctx, c, spec, rect, o = {})  - Beat 1: Interactive E. coli lac Operon Switch renderer.
  drawSangerChromatogram(ctx, c, spec, rect, o = {})  - Beat 2: Live Sanger 4-Colour Capillary Chromatogram renderer.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimMolBioSpec + SimMolBioCanvas use - <why>`.
