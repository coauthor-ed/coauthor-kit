# Biotechnology: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Selected for NCERT Class 11-12 `biotechnology`.

1. Notation and units.
   - DNA polarity & restriction cutting: antiparallel duplex ALWAYS labelled `5' -> 3'` (top/coding) over `3' -> 5'` (bottom/template). Polymerases extend strictly `5' -> 3'` (`3'-OH` attack). Type II palindromic sites (4-8 bp, e.g. `EcoRI` `5'-G/AATTC-3'`) yield sticky (`5'` or `3'` overhang) or blunt ends. Fragment-count rule: circular DNA with `n` cuts -> `n` bands; linear DNA with `n` cuts -> `n + 1` bands.
   - Plasmids & cloning vectors: clockwise circular maps showing `ori`, selectable markers (`$amp^R$`, `$tet^R$`), `MCS`/polylinker, and `lacZ` (blue-white insertional inactivation). Expression vectors bracket the insert with a `5'` promoter and `3'` terminator. Insert capacities: plasmid `<= 10 kb`, lambda phage `8-25 kb` (`38-52 kbp` packed via 12-nt `cos` sites), cosmid `23-40 kb`, PAC/BAC `100-300 kb`, YAC `200-500 kb`.
   - Proteins & amino acids: sequences written `N -> C` terminus. 20 standard L-amino acids (zwitterion at pH 7, mean residue `~110 Da`, planar peptide bond ~40% double-bond character, Ramachandran angles `$\phi, \psi \in [-180^\circ, +180^\circ]$`). Use IUPAC 1- and 3-letter codes (`Met`/`M` = `AUG`; `His`-tag = `6x CAT/CAC`; subtilisin catalytic triad `Ser221-His64-Asp32`). Insulin processing: preproinsulin `110 aa` -> proinsulin `86 aa` -> mature `51 aa` (A chain `21` + B chain `30`, disulphide-linked).
   - Enzyme kinetics & assays: Michaelis-Menten `$v_0 = \frac{V_{\max}[S]}{K_m + [S]}$` (`$v_0 = V_{\max}/2$` at `$[S] = K_m$`). Enzyme activity: `$1\text{ U} = 1\ \mu\text{mol/min}$`, `$1\text{ katal} = 1\text{ mol/s}$`. Beer-Lambert: `$A = \varepsilon l c = \log_{10}(I_0/I)$` (DNA quantified at `260 nm`). ATP hydrolysis: `7.3 kcal/mol`.
   - Bioinformatics formats: `FASTA` (`>` header line + 1-letter sequence) vs `FASTQ` 4-line record (`@` header, sequence, `+`, equal-length ASCII Phred quality string from `!` low to `~` high). Sequence tools: `BLAST`/`BLAT` (`> 95%` identity, `>= 40 nt`), `pI` (`< 7` acidic, `> 7` basic), `GRAVY`, instability index (`< 40` stable), Lipinski RO5 (`HBD <= 5`, `HBA <= 10`, `MW < 500 Da`, `logP < 5`), genetic linkage `1% recombinants = 1 cM`.

2. Core terms. Keep NCERT distinctions sharp: cloning vector vs expression vector; sticky (cohesive) vs blunt ends; genomic library vs cDNA library; transformation vs transfection vs transduction; Southern (DNA) vs Northern (RNA) vs Western (protein) blot; batch vs fed-batch vs continuous culture; upstream vs downstream processing; totipotency vs pluripotency vs multipotency; callus vs suspension culture; organogenesis vs somatic embryogenesis; bioremediation vs phytoremediation; patent vs copyright vs biopiracy.

3. Data conventions.
   - Microbial growth: specific growth rate `$\mu = \frac{2.303(\log_{10} X_t - \log_{10} X_0)}{t}$`, doubling time `$t_d = \frac{0.693}{\mu}$` (*E. coli* `~20 min`); 4 phases: lag, log (exponential), stationary, decline. Bioreactor traces track `[X]` (biomass), `[S]` (substrate), `[Q_S]` (specific uptake), yield `$Y = \Delta X / \Delta S$`.
   - Sterilisation & culture benchmarks: autoclave moist heat `$121^\circ\text{C}$ / 15 psi / >= 30 min`; animal cell culture `$37^\circ\text{C}$`, `5-10%` `$\text{CO}_2$`, `~300 mOsmol`, phenol red `< 6.8` yellow / `7.4` red / `> 8.2` pink; plant tissue culture pH `5.8-6.0` (high auxin:cytokinin -> roots; high cytokinin:auxin -> shoots).
   - Separation & environmental benchmarks: membrane filtration MF `$0.1\text{-}10\ \mu\text{m}$`, UF `$0.01\text{-}0.1\ \mu\text{m}$`, RO `$< 0.001\ \mu\text{m}$`; `$\text{BOD} = (D_1 - D_2) \times \text{dilution factor}$` (5 days at `$20^\circ\text{C}$`).

4. Misconceptions (each worth a predict slide or distractor).
   - Restriction fragments: counting `n + 1` bands for a circular plasmid cut `n` times (circular gives `n`; linear gives `n + 1`).
   - Blue-white screening: thinking blue colonies carry the recombinant insert (insertional inactivation of `lacZ` makes recombinants WHITE; blue colonies are non-recombinant).
   - Gel electrophoresis: assuming DNA migrates towards the cathode or that larger fragments travel faster (negatively charged DNA moves cathode -> anode; smaller bp fragments travel faster).
   - Enzyme inhibition: confusing competitive (`$K'_m$` rises, `$V_{\max}$` unchanged) with non-competitive (`$V'_{\max}$` drops, `$K_m$` unchanged) or uncompetitive (both drop); treating allosteric curves as hyperbolic instead of sigmoidal.
   - Vector choice & PCR: using a plasmid (`<= 10 kb`) to clone a 250 kb human genomic fragment (needs BAC/YAC); forgetting primers anneal antiparallel at `3'` ends of each template strand so amplification extends `5' -> 3'`.
   - Formats & bioprocessing: treating `FASTQ` as plain sequence without per-base quality scores; confusing dry-heat oven settings with autoclave `$121^\circ\text{C}$ / 15 psi`.

5. Figures.
   - Existing kit: protocols, timelines, IPR/process flows (`briefs/stage3/boards.md`), media/genetic-code/vector tables (`briefs/stage3/table.md`), kinetics/growth/RT-qPCR/BOD graphs (`briefs/stage3/chart.md`), wet-lab vessels (`briefs/stage3/canvas.md`), curated cell/organelle/virus/bioreactor silhouettes with callouts (`briefs/stage3/svg.md`), 3D biomolecule views (`briefs/stage3/geo.md`).
   - Live domain components (tag `Component: <Name>` on the stub): `Biotech` (plasmid, digest, gel, PCR -> `briefs/stage3/biotech.md`), `Bioreactor` (stirred-tank/air-lift, Monod kinetics -> `bioreactor.md`), `ChromSpec` (His-tag elution, UV-Vis, MS -> `chromspec.md`), `ChemLab` (Petri/ELISA/centrifuge/MF-UF-RO -> `chemlab.md`), `MolBio`, `ChemStruct`, `Mol3D`, `Pathway`, `Membrane`, `CellDiv`, `Genetics`.

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Restriction digest band counts/sizes, PCR copy counts (`$2^n$`), Michaelis-Menten `$K_m$`/`$V_{\max}$`, Beer-Lambert, growth `$\mu$`/`$t_d$`, BOD, linkage `cM`: `numeric-value@1` (state units & log base) or `comprehension-set@1`.
   - Plasmid selection/blue-white outcome, blot/gel lane reading, FASTA/FASTQ parsing, inhibitor plot diagnosis, vector capacity match: `mcq-single@2` or `match-categorize@1`.
   - Experimental design, troubleshooting (e.g. failed ligation, culture contamination, bioreactor DO drop), and bioethics/IPR reasoning: `semantic-descriptive@1` (rubric: mechanism, control/parameter, justified conclusion).

7. Sources and ethics. Cite NCERT Biotech editions, NCBI/PDB/UniProt formats, and Indian regulatory bodies (GEAC, DBT, IBSC) accurately (`docs/copyright-and-sourcing.md`). Emphasise biosafety (aseptic technique, BSL containment, autoclaving bio-waste), ethical boundaries (germline editing, stem-cell consent, biopiracy cases like neem/turmeric/basmati), and non-stigmatising framing of genetic disorders.

8. Glossary. palindrome, sticky end, origin of replication, selectable marker, insertional inactivation, cos site, cDNA, polymerase chain reaction, agarose gel electrophoresis, Southern blotting, Michaelis constant, allosteric enzyme, zwitterion, Ramachandran plot, FASTA, FASTQ, contig, specific growth rate, doubling time, autoclave, totipotency, callus, sparger, downstream processing, bioremediation, biochemical oxygen demand, biopiracy.
