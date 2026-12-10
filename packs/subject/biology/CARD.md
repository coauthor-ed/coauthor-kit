# Biology: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Selected for NCERT Class 10-12 `biology` (and biology/environment chapters of Class 10 `science`).

1. Notation and units.
   - Binomial nomenclature: italicise *Genus species* in print (separately underlined if handwritten); capitalise Genus, lowercase specific epithet; optional upright author tag (*Mangifera indica* Linn.). Obligate 7-rank ascending hierarchy: Species -> Genus -> Family -> Order -> Class -> Phylum (animals) / Division (plants) -> Kingdom. Follow ICBN (plants) and ICZN (animals).
   - Molecular polarity & nucleic acids: always label antiparallel strand ends `5'` and `3'`. DNA and RNA polymerases synthesise strictly `5' -> 3'`. Transcription template strand is `3' -> 5'`; coding strand is `5' -> 3'` (matches mRNA with U for T). Base pairing: `A=T` (2 H-bonds), `$\text{G}\equiv\text{C}$` (3 H-bonds). Restriction enzyme names: 1-letter Genus + 2-letter species + strain + Roman numeral (e.g. `EcoRI`, cutting `5'-G/AATTC-3'`).
   - Ploidy vs DNA content: keep chromosome number (`n`, `2n`, `3n` primary endosperm nucleus, `n+n` dikaryon) explicitly separate from DNA content (`C`, `2C`, `4C`). In S phase: `2C -> 4C` while `2n` stays `2n`; meiosis I is reductional (`2n -> n`, `4C -> 2C`); meiosis II is equational (`n -> n`, `2C -> C`).
   - Genetics & pedigrees (Class 10 & 12): alleles use uppercase dominant (`T`), lowercase recessive (`t`), superscripts for multiple/co-dominant alleles (`$I^A, I^B, i$`; `$Hb^A, Hb^S$`), and `+` for *Drosophila* wild type (`$y^+, w^+$`). Punnett squares show gametes on top and left headers with male/female markers and state both phenotypic and genotypic ratios. Pedigrees (NCERT Fig 4.13): square = male, circle = female, diamond = sex unspecified, filled = affected, single horizontal bar = mating, DOUBLE horizontal bar = consanguineous mating, vertical drop + horizontal sibship line = offspring (birth order left-to-right), Roman numerals = generations.
   - Floral formula & diagram grammar: `Br`/`Ebr`, `$\oplus$` (actinomorphic), `%` (zygomorphic), bisexual/male/female, whorls `K C P A G`; parentheses `(...)` = cohesion within whorl; arc/line above = adhesion between whorls; underlined `G` = superior ovary, overlined `G` = inferior ovary; top dot on floral diagram = mother axis.
   - Physiology & ecology notation: oxygenated blood = red, deoxygenated = blue/purple (never equate artery = oxygenated); axon conduction uses outer `+`/inner `-` (resting) and outer `-`/inner `+` (depolarised) with local-current arrows without mV values, and `$3\text{ Na}^+\text{ out} : 2\text{ K}^+\text{ in}$`; nephron counter-current shows cortical-to-inner-medullary osmolarity `$300 \to 1200\text{ mOsmol L}^{-1}$`; ecological pyramids ALWAYS place `T1` (Producers) at the bottom even when inverted; species interactions use `+`, `-`, `0` pairs.

2. Core terms. Keep NCERT wording exact: breathing (ventilation) vs cellular respiration; artery (away from heart) vs vein (towards heart); gene vs allele vs locus; genotype vs phenotype; dominance vs co-dominance vs incomplete dominance; linkage vs crossing over; homosporous vs heterosporous; pollination vs fertilisation (and double fertilisation = syngamy + triple fusion); homologous (divergent) vs analogous (convergent) organs; innate vs acquired immunity; active vs passive immunity; primary vs secondary succession; gross (GPP) vs net (NPP) primary productivity.

3. Data conventions.
   - Metabolic pathways: tag carbon counts on key intermediates (`6C`, `5C`, `4C`, `3C`); show ATP, NADH, `$\text{FADH}_2$`, NADPH, and `$\text{CO}_2$` entering/leaving via side-arrows; cite NCERT tallies (38 ATP per glucose in aerobic respiration; 18 ATP + 12 NADPH per glucose in Calvin cycle).
   - Ecological pyramids: energy pyramid is strictly upright (10% energy transfer law, Class 10 & 12); number (single tree -> insects) and biomass (aquatic phytoplankton -> zooplankton) pyramids can invert while still keeping `T1` at the base.
   - Genetics ratios: Class 10/12 Mendel monohybrid (`3:1` phenotype, `1:2:1` genotype), dihybrid (`9:3:3:1`), test cross (`1:1` or `1:1:1:1`), incomplete dominance (`1:2:1` both). Hardy-Weinberg: `$p + q = 1$`, `$p^2 + 2pq + q^2 = 1$`.

4. Misconceptions (each worth a predict slide or distractor).
   - Ploidy vs DNA content: thinking chromosome number doubles in S phase (`2n` stays `2n`; only DNA content doubles `2C -> 4C`).
   - Molecular polarity: assuming RNA polymerase reads the `5' -> 3'` coding strand directly, or thinking DNA polymerase can synthesise `3' -> 5'`.
   - Circulation: assuming all arteries carry oxygenated blood and all veins carry deoxygenated blood (pulmonary artery/vein reverse this).
   - Plant physiology: thinking plants respire only at night and photosynthesise only by day (respiration is continuous).
   - Genetics & evolution: blaming the mother for a child's sex (human XX/XY: father's X or Y sperm determines sex); confusing dominant allele with "more common" allele; assuming acquired traits are inherited (Lamarckism) or evolution is goal-directed.
   - Pedigrees & ecology: misreading a double mating bar as "two matings" (it means consanguineous); placing producers at the top of an inverted pyramid; thinking energy recycles like nutrients (energy flow is unidirectional, nutrients cycle).

5. Figures.
   - Existing kit: anatomical/botanical/microbial curated SVG silhouettes driven by callouts and zoom (`briefs/stage3/svg.md`), physiological curves and pyramids (`briefs/stage3/chart.md`), classification/trait tables and Venn rings (`briefs/stage3/table.md`, `venn.md`), pathway/process chains and timelines (`briefs/stage3/boards.md`), classical lab setups (`briefs/stage3/canvas.md`).
   - Live domain components (tag `Component: <Name>` on the stub): `Pathway` (Glycolysis/Krebs/Calvin -> `briefs/stage3/pathway.md`), `CellDiv` (Mitosis/Meiosis/life cycles -> `celldiv.md`), `Membrane` (bilayer, Na+/K+ pump, ATP synthase -> `membrane.md`), `MolBio` (replication fork, lac operon, Sanger -> `molbio.md`), `Biotech` (plasmid, gel, PCR -> `biotech.md`), `Genetics` (Punnett, linkage, pedigree -> `genetics.md`), `ChemLab` (Petri/ELISA/osmometer -> `chemlab.md`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Crosses, Hardy-Weinberg, 10% trophic energy, ATP/carbon tallies, ploidy (`n`/`2n`/`3n` in flowering plants): `numeric-value@1` or `comprehension-set@1`.
   - Pedigree inheritance pattern, strand polarity/mRNA transcription, cardiac/menstrual/nephron phase reading, floral formula decoding: `mcq-single@2` or `comprehension-set@1` paired with SVG/simulation.
   - Taxonomic sorting, enzyme/hormone/organelle functions, immune barriers, trophic/interaction types: `match-categorize@1`.
   - Mechanism & diagram-based reasoning (counter-current, double fertilisation, lac operon, reflex arc): `semantic-descriptive@1` (rubric: site, sequence of events, exact NCERT terms).

7. Sources and ethics. Follow NCERT taxonomy, physiological values, and Indian ecological examples (Western Ghats, Kaziranga, Chipko, Sacred Groves); reword textbook exercises (`docs/copyright-and-sourcing.md`). Treat human genetics, sex determination, STIs, contraception, and reproductive health scientifically and without stigma; never use real patient pedigrees or personal clinical data.

8. Glossary. binomial nomenclature, taxonomy, alternation of generations, meristem, vascular bundle, transpiration, photophosphorylation, chemiosmosis, sarcomere, resting potential, counter-current mechanism, double fertilisation, spermatogenesis, test cross, linkage, consanguineous mating, antiparallel, transcription unit, operon, restriction endonuclease, humoral immunity, primary productivity, ecological pyramid, biodiversity hotspot.
