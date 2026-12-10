# Physics: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Selected for NCERT Class 10-12 `physics` (and physics chapters of Class 10 `science`).

1. Notation and units.
   - All maths in `$...$`; JSON doubles every backslash. Strict SI (2018 CGPM) with dimensional formulas `$[M^a L^b T^c A^d K^e]$`. Never write bare units like `m/s^2`; use words or `$\text{m s}^{-2}$`.
   - NCERT symbols (do not substitute US/college defaults): moles = `$\mu$` (not `$n$`), frequency = `$\nu$` (not `$f$`), kinetic energy = `$K$`, potential energy = `$V$` (mechanics/gravitation) or `$U$` (thermo/SHM/EM), focal length = `$f$`, refractive index of 2 w.r.t. 1 = `$n_{21} = n_2/n_1 = v_1/v_2$`, critical angle = `$i_c$`, minimum deviation = `$D_m$`, emf = `$\varepsilon$`, work function = `$\phi_0$`, stopping potential = `$V_0$`, binding energy per nucleon = `$E_{bn}$`.
   - Sign conventions (enforced everywhere):
     - Thermodynamics: First Law is `$\Delta Q = \Delta U + \Delta W$` where `$\Delta W = P\,\Delta V > 0$` is work done BY the system. Contrast explicitly with Chemistry's IUPAC `$\Delta U = q + w$` (`$w > 0$` work ON the system) whenever thermo is taught.
     - New Cartesian ray optics: origin at pole `P` (mirror) or optical centre `O` (lens); incident light left-to-right is `+`; heights above principal axis are `+`. Mirror: `$\frac{1}{v} + \frac{1}{u} = \frac{1}{f}$`, `$m = -\frac{v}{u}$`. Thin lens: `$\frac{1}{v} - \frac{1}{u} = \frac{1}{f}$`, `$m = \frac{v}{u}$`, power `$P = \frac{1}{f}$` in dioptre (`D`, `$f$` in metres).
     - Bound potentials are negative (`$V = 0$` at `$\infty$`). Travelling wave: `$y = a\sin(kx - \omega t + \phi)$` (fixed-end reflection adds phase `$\pi$`). Faraday-Lenz: `$\varepsilon = -N\frac{d\Phi_B}{dt}$`. Series LCR phase: `$\tan\phi = \frac{X_C - X_L}{R}$` (capacitive minus inductive).
   - Diagram symbols: `$\otimes$` (`x`) into page, `$\odot$` (`.`) out of page; `$E$`-lines open (start on `+`, end on `-`), `$B$`-lines closed loops (N->S outside, S->N inside); dashed equipotentials `$\perp E$`; solid real rays, dashed virtual rays and normals; adiabatic vs diathermic walls clearly distinguished; circled `+`/`-` for immobile depletion ions vs uncircled mobile electrons/holes.

2. Core terms. Keep NCERT wording distinct: distance vs displacement; speed vs velocity; mass vs weight; heat vs internal energy vs temperature; emf `$\varepsilon$` vs terminal potential difference `$V$`; electric potential `$V$` vs potential energy `$U$`; resistance `$R$` vs resistivity `$\rho$`; reactance `$X_L, X_C$` vs impedance `$Z$`; real vs virtual image; accommodation, near point (25 cm), far point (`$\infty$`), myopia (concave lens) vs hypermetropia (convex lens); mass defect vs binding energy per nucleon.

3. Data conventions.
   - Significant figures per NCERT Class 11 Ch 1: round-to-even for exact trailing 5; intermediate steps keep one extra guard digit; state `$g = 9.8\text{ m s}^{-2}$` or `$10\text{ m s}^{-2}$` explicitly.
   - Indian domestic AC mains (Class 10 & 12): `220 V` rms (`311 V` peak), `50 Hz`; 3-wire convention: live `L` (red/brown), neutral `N` (black/blue), earth `E` (green); 5 A lighting vs 15 A power circuits; fuse/MCB in live wire only.
   - Worked numericals: Given (with SI conversions and signs) -> Formula -> Substitute -> Unit & sign check (`docs/numericals.md` 2).

4. Misconceptions (each worth a predict slide or distractor).
   - Heavier objects fall faster; a net force is needed to keep constant velocity; action and reaction cancel on the same body.
   - Centrifugal force acts in an inertial frame; friction always opposes motion (it opposes relative slipping).
   - Physics vs Chemistry thermo sign swap: treating `$\Delta W$` as work done ON the gas inside `$\Delta Q = \Delta U + \Delta W$`.
   - Ray optics: putting `$u > 0$` for a real object in front of a mirror/lens; mixing mirror (`+`) and lens (`-`) formulas; treating a lens's power in cm instead of metres; assuming myopia needs a convex lens.
   - Electricity & magnetism: current gets "used up" across a resistor; ammeter connected in parallel or voltmeter in series; magnetic field lines start at N and end at S (ignoring interior S->N loop); steady magnetic flux induces emf (only changing flux does).
   - Modern physics: higher light intensity increases photoelectron `$K_{\max}$` (only frequency `$\nu > \nu_0$` does); nuclear fission converts mass to energy only because protons vanish (binding energy per nucleon increases).

5. Figures.
   - Existing kit: data tables and dimensional/worked ledgers (`briefs/stage3/table.md`, `dom.md`), kinematics/V-I/P-V/resonance graphs (`briefs/stage3/chart.md`), basic mechanics ramps/pulleys/springs/pendulums (`briefs/stage3/props.md`, `canvas.md`), geometric optics angles (`briefs/stage3/geom.md`), 3D scenes (`briefs/stage3/geo.md`).
   - Live domain components (tag `Component: <Name>` on the stub): `Optics` (mirrors/lenses/prism/slab/TIR/eye -> `briefs/stage3/optics.md`), `Circuit` (DC/AC LCR/rectifier/220 V L/N/E -> `circuit.md`), `Field` (E/B lines, filings, Gauss/Ampere -> `field.md`), `Vector` (2D/3D vectors, dot/cross -> `vector.md`), `ParticleBox` (gas piston, Drude, p-n, Weiss -> `particles.md`), `WaveOptics` (YDSE, diffraction, Malus -> `waveoptics.md`), `EnergyDiagram` (Bohr, band gap, EMR -> `energy-diagram.md`), `FluidThermo` (Venturi, capillary, heat slab -> `fluidthermo.md`), `Space3D` (3D vectors/EM wave -> `3d.md`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Multi-step numericals (kinematics, Kirchhoff, mirror/lens, LCR, Bohr/nuclear): `numeric-value@1` (unit & `$g$` stated in stem, tolerance per 3.4) or `math-workspace@1` for algebraic derivations; encode sign-convention slips in `wrongValues`.
   - Graph/ray-diagram/circuit reading (slope/area of `v-t`, `P-V` work loop, image nature, Lenz direction): `mcq-single@2` or `comprehension-set@1` paired with a diagram or simulation.
   - Qualitative laws, reasonings, and NCERT derivations ("why does a fuse go in the live wire?", "why can two field lines never cross?"): `semantic-descriptive@1` with explicit principle + direction + conclusion rubric points.
   - Classification (ohmic/non-ohmic, dia/para/ferromagnetic, real/virtual cases): `match-categorize@1`.

7. Sources and ethics. Cite NCERT textbook editions and SI constants (CODATA/CGPM) accurately; use original numbers in lesson prose and reword textbook exercises (`docs/copyright-and-sourcing.md`). Emphasise electrical safety (earthing, live-wire isolation, overloading/short-circuit hazards) and eye safety (never view the Sun through a lens/telescope) without encouraging unsafe home experiments.

8. Glossary. dimensional formula, significant figures, inertial frame, impulse, moment of inertia, torque, escape speed, adiabatic, isothermal, simple harmonic motion, standing wave, electric flux, equipotential surface, drift velocity, Kirchhoff rules, Lorentz force, electromagnetic induction, Lenz law, impedance, phasor, total internal reflection, dioptre, accommodation, interference, diffraction, work function, stopping potential, mass defect, binding energy per nucleon, depletion region, rectifier.
