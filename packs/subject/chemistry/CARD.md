# Chemistry: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Selected for NCERT Class 10-12 `chemistry` (and chemistry chapters of Class 10 `science`).

1. Notation and units.
   - All equations, formulas, and maths in `$...$`; JSON doubles every backslash. Nuclides as `${}^A_Z\text{X}$`; oxidation states in Roman Stock numerals in parentheses (e.g. iron(III) chloride) or signed superscripts when balancing redox.
   - IUPAC periodic table: Groups 1-18 (never old Roman IA/VIIIA); use `lanthanoids` and `actinoids` (not lanthanides/actinides).
   - Arrow taxonomy (strictly distinct, never interchange):
     - `$\to$` (`->`): net/irreversible chemical reaction; reagents, temperature, pressure, catalyst written above/below.
     - `$\rightleftharpoons$`: reversible chemical or ionic equilibrium ONLY.
     - `$\leftrightarrow$`: resonance canonical structures ONLY (never for equilibrium).
     - `$\uparrow$` gas evolved; `$\downarrow$` precipitate formed.
     - Full-headed curved arrow: movement of an electron pair; half-headed (fishhook) arrow: movement of a single radical electron.
     - Crossed-tail dipole arrow (`+->`): points from `$\delta^+$` to `$\delta^-$`.
   - Thermodynamics (IUPAC sign convention): First Law is `$\Delta U = q + w$` with `$w = -p_{\text{ex}}\,\Delta V$` (`$w > 0$` work done ON the system, `$q > 0$` heat absorbed). Contrast explicitly with Physics' `$\Delta Q = \Delta U + \Delta W$` (`$W > 0$` work BY the system). Standard pressure is `1 bar = 10^5 Pa`; use `$R = 0.0831\text{ bar L mol}^{-1}\text{ K}^{-1}$` (`$8.314\text{ J mol}^{-1}\text{ K}^{-1}$`).
   - Electronic structure & bonding:
     - Aufbau exceptions: `$\text{Cr } [\text{Ar}]\,3d^5 4s^1$`, `$\text{Cu } [\text{Ar}]\,3d^{10} 4s^1$`.
     - Molecular Orbital (MO) `2s-2p` mixing flip: for `$\text{Li}_2$` through `$\text{N}_2$`, `$\pi_{2p_x} = \pi_{2p_y} < \sigma_{2p_z}$`; for `$\text{O}_2$` through `$\text{Ne}_2$`, `$\sigma_{2p_z} < \pi_{2p_x} = \pi_{2p_y}$`.
     - Crystal Field Theory (CFT): octahedral splits into `$t_{2g}$` (`$-0.4\Delta_o$`) and `$e_g$` (`$+0.6\Delta_o$`); tetrahedral splits into `$e$` (lower) and `$t_2$` (upper) with NO `g` subscript (no centre of inversion) and `$\Delta_t = \frac{4}{9}\Delta_o$`.
   - Organic & coordination conventions: IUPAC functional-group priority (`$-\text{COOH} > -\text{SO}_3\text{H} > -\text{COOR} > -\text{COCl} > -\text{CONH}_2 > -\text{CN} > -\text{CHO} > >\text{C=O} > -\text{OH} > -\text{NH}_2 > >\text{C=C}< > -\text{C}\equiv\text{C}-$`). Coordination names list ligands alphabetically (neutral/anionic ending in `-o`), complex anion ends in `-ate` + Stock state. Structures use wedge (out) / dash (in), Kekule or inscribed-circle benzene (C-C = 139 pm), Newman/sawhorse, Fischer (`D`/`L`), Haworth (`$\alpha$`/`$\beta$`), and dotted H-bonds.
   - Electrochemistry & acids/bases: cell notation `anode | anodic soln || cathodic soln | cathode`; `$E^\circ_{\text{cell}} = E^\circ_{\text{right}} - E^\circ_{\text{left}}$` using reduction potentials only. Class 10 indicators: litmus (red acid / blue base), phenolphthalein (colourless acid / pink base), methyl orange (red acid / yellow base), olfactory indicators (onion, vanilla, clove); pH 0-14 at 298 K.

2. Core terms. Keep distinct: oxidation number vs valency; empirical vs molecular formula; molarity (`M`, temperature-dependent) vs molality (`m`, temperature-independent); order (experimental) vs molecularity (elementary step only); state function vs path function; nucleophile vs base; homolytic vs heterolytic cleavage; enantiomers vs diastereomers; ideal vs non-ideal (positive/negative Raoult deviation); calcination (absence of air) vs roasting (excess air).

3. Data conventions. Balance every equation with physical states `(s)`, `(l)`, `(g)`, `(aq)` where stoichiometry or thermochemistry requires them. State standard conditions (`298 K`, `1 bar`, `1 M`). Use pm for bond lengths and `$\text{kJ mol}^{-1}$` for enthalpies (`$\Delta_r H^\circ$`, `$\Delta_f H^\circ$`). Express rate-constant units by order (`$\text{mol}^{1-n}\text{ L}^{n-1}\text{ s}^{-1}$`). Keep significant figures consistent in titrations and colligative calculations (`docs/numericals.md` 2).

4. Misconceptions (each worth a predict slide or distractor).
   - Thermodynamics sign clash: writing `$\Delta U = q - w$` with IUPAC `$w$` (confusing with Physics' `$\Delta Q = \Delta U + \Delta W$`).
   - Arrow mix-ups: using `$\rightleftharpoons$` between resonance hybrids (resonance structures do not interconvert in equilibrium).
   - MO & CFT errors: applying the `$\text{O}_2$` MO order to `$\text{N}_2$` or `$\text{B}_2$` (predicting wrong diamagnetism/paramagnetism); writing `$e_g$`/`$t_{2g}$` for tetrahedral complexes.
   - Balancing equations by changing subscripts instead of stoichiometric coefficients; thinking equilibrium means equal concentrations rather than equal forward and reverse rates.
   - Electrochemistry: subtracting oxidation potential from reduction potential, or multiplying `$E^\circ$` by stoichiometric coefficients (`$E^\circ$` is intensive; `$\Delta G^\circ = -nFE^\circ$` is extensive).
   - Acid-base & dilution: adding water to concentrated acid (exothermic splash hazard); assuming a strong acid always has lower pH than a weak acid regardless of concentration; assuming neutralisation always gives pH 7 (salt hydrolysis).
   - Organic: forgetting Markovnikov/peroxide scope (peroxide effect works for HBr only, not HCl/HI); confusing `$S_N 1$` (carbocation, racemisation) with `$S_N 2$` (backside attack, inversion); misidentifying chiral centres.

5. Figures.
   - Existing kit: glassware/vessels (`briefs/stage3/canvas.md`), kinetic/titration/colligative/Arrhenius plots (`briefs/stage3/chart.md`), classification trees and reaction pathways (`briefs/stage3/boards.md`), data/stoichiometry tables (`briefs/stage3/table.md`), basic atoms (`briefs/stage3/svg.md`), 3D WebGL stage (`briefs/stage3/geo.md`).
   - Live domain components (tag `Component: <Name>` on the stub): `ChemLab` (burner, burette, condenser, TLC, calorimeter -> `briefs/stage3/chemlab.md`), `ChemStruct` (SMILES 2D, Newman/Fischer/Haworth, reaction balancer -> `chem.md`), `Mol3D` (VSEPR, orbitals, complexes, chirality -> `3d.md`), `EnergyDiagram` (Aufbau/Hund, MO, CFT, Ea, Born-Haber -> `energy-diagram.md`), `ParticleBox` (gas, osmosis, micelle -> `particles.md`), `PeriodicTable` (118-element trends, IE1 -> `periodic.md`), `ElectroCell` (Daniell/Nernst/electrolytic -> `electrocell.md`), `ChromSpec` (elution, Beer-Lambert, Mass Spec -> `chromspec.md`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Stoichiometry, equilibrium (`$K_c, K_p, K_{sp}$`), Nernst, kinetics (`$t_{1/2}, E_a$`), colligative properties: `numeric-value@1` (state `R`, molar masses, units) or `comprehension-set@1` for multi-part derivations.
   - IUPAC naming, reagent/product prediction, MO bond order/magnetism, CFT split, indicator colour: `mcq-single@2` with distractors built from item 4 slips, or `match-categorize@1`.
   - Balancing redox, explaining periodic trends, mechanism steps, or distinguishing chemical tests (Tollens, Fehling, Lucas, Hinsberg, carbylamine): `semantic-descriptive@1` (rubric: reagent, observation, balanced reaction/reason).

7. Sources and ethics. Follow IUPAC recommendations as adopted by NCERT; reword textbook exercises (`docs/copyright-and-sourcing.md`). Always state lab safety on corrosive/toxic setups: add acid slowly to water with stirring, never sniff concentrated gases directly, note fume-hood/eye-protection norms, and avoid home-synthesis instructions for hazardous reagents.

8. Glossary. mole, limiting reagent, enthalpy, entropy, Gibbs energy, Le Chatelier principle, conjugate acid-base pair, buffer, disproportionation, hybridisation, bond order, resonance, inductive effect, tautomerism, chirality, racemisation, molar conductivity, Nernst equation, activation energy, order of reaction, chelate, crystal field splitting, zwitterion, saponification, micelle.
