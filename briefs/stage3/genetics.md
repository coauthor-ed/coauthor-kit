# Stage 3 guide: living Punnett squares, cM chromosome linkage & pedigree detective (Component: Genetics)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) genetics bench featuring living drawn pea seeds and snapdragon blossoms inside interactive `2x2` / `4x4` Punnett squares (`3:1`, `1:2:1`, `9:3:3:1`), a draggable banded homologous chromosome pair with live `cM` chiasma crossover sparks (`1% RF = 1 cM`), and a tap-to-deduce 3-generation Pedigree Detective highlighting contradiction edges. Read `canvas.md` first.

## Start from
- `examples/simulations/science/GeneticsShowcaseScene.js` (SimScene: Beat 0 Living Punnett Lab with clickable parent specimen chips & drawn round/wrinkled peas and red/pink/white blossoms, Beat 1 Draggable `cM` Chromosome Linkage Map with chiasma sparks and Parental vs Recombinant gamete bars, Beat 2 Interactive 3-Generation Pedigree Detective flagging falsified inheritance edges and revealing deduced genotypes on tap).

## Rules
- **Exact Punnett Ratios Locked in Spec:** `punnettSpec()` canonicalizes allele order (`R` before `r`, `Y` before `y`) and computes exact simplified ratios (`3:1` monohybrid complete, `1:2:1` incomplete dominance with Pink `Rr`, `9:3:3:1` dihybrid independent assortment).
- **Centimorgan Linkage Rule:** `1% recombination = 1 cM`, flanking markers have the largest pairwise recombination frequency, and `RF` caps at `50%` (unlinked / independent assortment). Let learners drag locus pins `B`/`C` directly along the chromosome and sync sliders on `pointerUp()`.
- **Pedigree Falsification Rules:** Two unaffected parents producing an affected child rules out Autosomal Dominant; father-to-son transmission or an unaffected father with an affected daughter rules out X-Linked Recessive. Start on a falsified hypothesis so learners inspect the glowing red contradiction edge and confirm the valid mode (`this.celebrate()`).

## Exports
- `simulations/base/kit/SimGeneticsSpec.js`: `PEDIGREE_PRESETS`, `punnettSpec`, `linkageMapSpec`, `validatePedigreeHypothesis`, `pedigreeSpec`
- `simulations/base/kit/SimGenetics.js`: `drawPunnettLab`, `drawLinkageLab`, `drawPedigreeLab` (plus legacy DOM helpers `GENETICS_CSS`, `renderPunnettHtml`, `renderLinkageMapHtml`, `renderPedigreeHtml`, `mountGenetics`)

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimGeneticsSpec.js
  punnettSpec({ mode = 'monohybrid', parent1 = null, parent2 = null, p1: p1Alias = null, p2: p2Alias = null, } = {})  - Exact 2x2 Monohybrid / Incomplete Dominance & 4x4 Dihybrid Punnett solver.
  linkageMapSpec({ rfAB = 12, rfBC = 18, rfAC = null, genes = ['A', 'B', 'C'], } = {})  - 3-point Chromosome Linkage Map specification (1% Recombination = 1 cM).
  PEDIGREE_PRESETS
  validatePedigreeHypothesis(nodes, families, hypothesis)  - Validate a Mendelian inheritance hypothesis against a pedigree tree.
  pedigreeSpec({ preset = 'autosomal-recessive', hypothesis = 'autosomal-recessive', } = {})  - Pedigree inheritance analyzer specification.

# simulations/base/kit/SimGenetics.js
  punnettSpec
  linkageMapSpec
  pedigreeSpec
  PEDIGREE_PRESETS
  validatePedigreeHypothesis
  drawPunnettLab(ctx, c, spec, rect, o = {})  - Beat 0: Living Pea-Seed & Flower Punnett Cross Lab. o: { t, dropPhase (0..1), selectedCell: { row, col } | null }
  drawLinkageLab(ctx, c, spec, rect, o = {})  - Beat 1: Draggable Banded Chromosome Linkage Map (cM). o: { t, posB (5..50), posC (10..74), draggingPin: 'B' | 'C' | null }
  drawPedigreeLab(ctx, c, spec, rect, o = {})  - Beat 2: Interactive 3-Generation Pedigree Detective. o: { t, revealedIds: Set<string>, selectedId: string | null }
  GENETICS_CSS
  renderPunnettHtml(spec)
  renderLinkageMapHtml(spec)
  renderPedigreeHtml(spec)
  mountGenetics(host, spec)
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimGeneticsSpec + SimGenetics use - <why>`.
