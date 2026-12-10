# Reference Socratic Episode & Multi-Subject Showcase (`socratic-episode@1`, v0.3)

Self-contained, runnable reference bundle showing every `socratic-episode@1` pattern cleanly. Copy the patterns, not the topic.

Run kit tools directly on this bundle:
```bash
node tools/episode-dump.mjs --bundle examples/socratic-episode --lesson L01 --out build/scratch/socratic-showcase/dumps
node tools/gates.mjs build/scratch/socratic-showcase --bundle examples/socratic-episode --lesson L01
node tools/sim-test/check-scene.mjs L01/ShowcaseSimScene --bundle examples/socratic-episode
node tools/episode-verify.mjs --bundle examples/socratic-episode --lesson L01 --out build/scratch/socratic-showcase/verify
```

## What This Showcase Demonstrates

1. **Bundle layout & catalogs:**
   - `skills.json` (`skill-catalog@1`) with 2 dotted skill IDs.
   - `misconceptions.json` with full `card` objects matching kit `docs/misconceptions-science.json` (`mass-lost-when-dissolving`, `looks-one-so-pure`, `particles-of-matter-touch-no-gaps`).
   - `lessons/les-01.json` wiring Slide 1 (`blocks/L01/blk-l01-s01-socratic.json`) and Slide 2 (`questions/L01/q-l01-s02.json`, tagged with `skills[]` only - no raw `misconception` tags on lesson-spine MCQs).
   - `questions/bank/q-bank-001..004.json` + `banks/bank-socratic-showcase.json` (`practice: "daily"`, `afterLesson: "lessons/les-01.json"`, `>=2` daily items per skill, `skills[]` mirrored on bank index, distractor `misconception` tags covering all 3 misconceptions).

2. **All 9 episode node kinds (`episodes/L01/sugar-in-water.json` + sibling `.md` prompts):**
   - Pre-observation (zero spoiling; **`"I don't know"` skips `confidence`**): `predict-scale` -> `route-after-predict` (`"not-sure"` skips `reason` & `confidence` straight to `setup-minimal` -> `observe-stir`!) -> `reason-scale` -> `route-after-reason` (`"dont-know"` skips `confidence` straight to `setup-minimal` -> `observe-stir`!) -> `stake-confidence`.
   - Reason-priority `route` (`route-entry`): confident misconception -> `refute-vanished` (`explain`), uncertain -> `narrow-probe` (`explain`), sound -> direct to `observe-stir` (0 scaffolds).
   - Core experiment (`observe-stir`, `observe`): human-readable value `"Stir sugar in"`, never pre-set in `EPISODE_STATES` `params`, direct canvas click + control bar parity.
   - Mastery-gated revision (`revise-mass`, `choice`, `maxAttempts: 6`): bypassed only by 0-scaffold sound learners; each wrong answer routes to its own tailored coaching node (`coach-weigh-zoom` vs `coach-break-mass`) and loops back until correct.
   - Causal chain (`order-dissolving-chain`, `order`, `maxAttempts: 6`): strict `retryMode: "route"`, `confirmFeedback`, `incorrectFeedback`, `exhaustedFeedback`; mistakes route to `coach-particle-gaps` (`observe`) and return.
   - Multi-factor check (`multi-clear-solution`, `multi`, `maxAttempts: 6`): `component` tags, routing EACH misconception distractor (`extra`) to its own interactive lab (`one-pure-substance` -> `coach-boil-off`, `sugar-weighs-zero` -> `coach-multi-mass-lab`) before missing-box hint (`coach-multi-hint`).
   - Unit-aware transfer calculation (`numeric-salt-transfer`, `numeric`, `maxAttempts: 6`): `answer: 0.25`, `units: ["kg", "g"]` (canonical `units[0]` matches `answer`), `wrongValues[]` each with unique diagnostic `feedback` AND tailored coaching routes (`coach-numeric-vanish` for `0.2`, `coach-numeric-only-salt` for `0.05`, `coach-numeric-add` default).
   - Generous loop budget (`limits.maxAttemptsPerProbe: 6`, `limits.maxCoachingLoops: 16`) so struggling learners stay in coaching until every misconception is cleared; extreme safety fuse `fallback-summary` -> `exit-unresolved`, plus `exit-complete`, `exit-supported`, and `exit-skipped` (`outcome: "skipped"`, `evidence: []`).

3. **Companion simulation patterns:**
   - `simulations/L01/ShowcaseSimScene.js`: `SimScene` (Canvas2D) with `static EPISODE_STATES`, `ariaLabel`, `interactiveControls`, human-readable `observations`, `this._guard(id)`, `this.recordObservation(control, value)`, `inkOn(c, bg)` and `font(c, weight, px, display)` (`c` first!), zero hardcoded colors, and `animateFor` transition settling within 1.4s.
   - `simulations/L01/SvgScenePattern.js`: pattern reference for illustrated `SvgScene` episodes (`static PORTRAIT_BREAKPOINT_PX = 420`, compact `560x420` landscape viewBox, `'Nunito Rupee'` font rule, direct SVG tap + `recordObservation` parity).

## Multi-Subject Design Showcase (From Approved Pilots)

| Subject | Pilot Pattern | Key Node Types Used | Scene Strategy |
|---|---|---|---|
| Chemistry | `mixtures` L01 (Tyndall beam) | `predict`/`reason`/`confidence` -> `observe` laser -> `choice` revision -> `order` scattering chain -> `choice` transfer | Extend `SimScene` with `EPISODE_STATES` + high-contrast optical zoom |
| Maths | `probability-ox-alpha` L07 (Two Dice) | `predict`/`reason`/`confidence` -> `observe` 36-cell builder + clickable 6x6 grid -> `multi` symmetry -> `numeric` probability | `SimScene` with clickable grid, live wrong-cell equation feedback, swap arcs |
| Economics | `price-puzzle` L05 (Mango Market) | `predict`/`reason`/`confidence` -> `observe` price/curve lab -> `choice` revision -> `order` shortage chain -> `multi` equilibrium -> `numeric` surplus | `SvgScene` (`PORTRAIT_BREAKPOINT_PX = 420`) reusing course art kit + `panelSvg` curves |
| Biology | `cells` L03 (Osmosis across membrane) | `predict`/`reason`/`confidence` -> `observe` osmosis tank -> `choice` revision -> `order` cell-in-salt chain -> `multi` dynamic equilibrium -> `choice`/`numeric` transfer | Extend `OsmosisTankScene.js` (`SimScene`) with `EPISODE_STATES` & live crossing counters |
| Physics | `work-energy` L01/L03/L05 | `predict`/`reason`/`confidence` -> `observe` force/speed/ramp lab -> `choice` revision -> `order` energy chain -> `multi` conditions -> `numeric` unit calculation | Extend course `SimScene` with `EPISODE_STATES`, energy bar readout & coaching levers |

Full guide: `docs/socratic-episode.md`. Recipe: `briefs/socratic-episode.md`. Known faults: `briefs/orchestration/known-faults-socratic-episode.md`.
