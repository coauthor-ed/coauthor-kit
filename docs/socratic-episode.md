# Socratic Episodes (`socratic-episode@1`, v0.3)

Static, offline, precomputed Socratic teaching-episode block on the lesson spine (zero LLM calls at runtime). Use it where learners hold competing mental models that benefit from:
1. Committing to a prediction, stating a reason, and staking confidence (`low | medium | high`) with zero pre-observation spoiling.
2. Reason-priority routing (refutation for confident misconceptions, narrowing probes for uncertain ones, minimal mechanism for "I don't know").
3. Testing a falsifiable consequence in a live companion simulation (`observe` node with direct in-scene manipulation + accessible control parity).
4. Strict mastery-gated interactive coaching on every post-observation check (`choice`, `order`, `multi`, `numeric`) so mistakes launch targeted simulation labs and loop back until cleared.
5. Conservative evidence credit (`masteryCredit: "supported"`) paired with 2-3 delayed Daily Practice bank items per skill for independent Level 4 mastery.

Recipe: `briefs/socratic-episode.md`. Known faults: `briefs/orchestration/known-faults-socratic-episode.md`. Runnable example & showcase: `examples/socratic-episode/`.

---

## 0. Choosing the Right Topic, Slot & Misconceptions (Do This First!)

Not every lesson or slide belongs in a `socratic-episode@1`. A Socratic episode only earns its turns when the learner enters with genuinely competing everyday mental models that a live simulation can falsify **before** the formal rule/formula is handed to them.

### 4-Point Socratic Fit Test (all 4 must be YES before authoring)
1. **3+ genuinely competing mental models:** Learners hold distinct, tempting everyday theories (not just arithmetic slips or vocabulary mix-ups) that predict *different* outcomes.
2. **Pre-formula / discovery slot:** Place the episode **before** the final formula or rule is revealed — NEVER right after a derivation slide where the question reduces to formula plug-in!
3. **Falsifiable live simulation consequence:** Each competing mental model makes a different, visibly observable prediction in the companion simulation so each misconception gets its own targeted refutation/coaching lab.
4. **Non-trivial transfer:** The closing check tests the newly built model on a fresh scenario where the same everyday misconceptions still tempt the learner.

### Strong vs Weak Socratic Targets
| Fit | Example | Why |
|---|---|---|
| **STRONG** | Physics `work-energy` L01 (*When is Work Done?*) | Everyday intuition ("pushing a brick wall / carrying a heavy bag level does lots of work") clashes head-on with $W = F s \cos\theta$ BEFORE the formula is forced. |
| **STRONG** | Physics `work-energy` L05 (*Curved Slide & Friction*) | Competing mental models on path dependence (`pe-depends-on-path`) and where energy goes under friction (`energy-used-up`, `mechanical-energy-always-conserved`). |
| **STRONG** | Biology `cells` L03 (*Water Across a Membrane*) | Competing causal models (`solute-crosses-membrane`, `membrane-sealed`, `strong-solution-gives-water`, `equilibrium-means-stopped`), each falsifiable on the live tank. |
| **STRONG** | Chemistry `mixtures` L01 (*Tyndall Beam*) & `atomic-foundations` L04/L10 (*Gold Foil* / *Molten Salt*) | Competing everyday theories ("looks uniform = solution", "water makes ions", "electrons swim through water") directly falsified on the bench. |
| **STRONG** | Economics `price-puzzle` L05 (*Mango Market*) & Maths `probability-ox-alpha` L07 (*Two Dice*) | Competing causal/counting models ("sellers alone set prices", "11 equally likely sums") refutable interactively. |
| **WEAK (Avoid!)** | Physics `work-energy` L03 (*Double the Speed* AFTER $K = \tfrac{1}{2}mv^2$ is derived) | Once the previous slide just derived $K = \tfrac{1}{2}mv^2$, asking whether $2v$ gives $2\times$ or $4\times$ is algebraic plug-in, not competing mental models. Use a worked slide or `decision-problem@1` instead! |
| **WEAK (Avoid!)** | Pure vocabulary/taxonomy recall or multi-step CBSE exam numericals | Use `match-categorize@1`, `content-block@1`, or `decision-problem@1` instead. |

---

## 1. Package Layout & File Shapes

```text
courses/<bundle>/
  skills.json                              # type: "skill-catalog@1"
  misconceptions.json                      # bundle misconceptions (also sync kit docs/misconceptions-*.json)
  blocks/L0N/blk-lNN-sMM-socratic.json     # type: "socratic-episode@1"
  episodes/L0N/<slug>.json                 # type: "socratic-episode-graph@1"
  episodes/L0N/<node-id>.md                # one sibling .md per promptRef / summaryRef (NO <!-- STEP -->)
  simulations/L0N/<LabScene>.js            # SimScene or SvgScene with static EPISODE_STATES
  lessons/les-NN.json                      # wires blocks/L0N/blk-lNN-sMM-socratic.json
  questions/L0N/q-lNN-*.json               # lesson-spine Qs tagged with skills[] (no raw misconception tags)
  questions/bank/q-bank-*.json             # >=2-3 daily Qs per skill + distractor/wrongValues misconception tags
  banks/bank-<bundle>.json                 # mirrors skills[] from questions/bank/*.json
```

### 1.1 `skills.json` (`skill-catalog@1`)
```json
{
  "type": "skill-catalog@1",
  "version": "1",
  "bundleId": "my-course",
  "skills": [
    {
      "id": "biology.osmosis-direction",
      "title": { "en": "Predict net water movement across a membrane" },
      "description": { "en": "Compare solute concentration on both sides to predict net water flow." },
      "lessonRef": "lessons/les-03.json"
    }
  ]
}
```
- Skill IDs use dotted kebab-case (`<domain>.<skill-slug>`).
- Each skill object MUST use `"title": { "en": "..." }` (not `"label"`; `validate.mjs` checks `title.en`).
- Every skill ID referenced by `episode.skills[]`, `exit.evidence[].skillId`, or any question's `skills[]` MUST exist in `skills.json`.

### 1.2 Block wrapper (`blocks/L0N/blk-lNN-sMM-socratic.json`)
```json
{
  "id": "blk-l03-s08-socratic",
  "type": "socratic-episode@1",
  "episodeRef": "episodes/L03/osmosis-water-flow.json",
  "simulation": {
    "src": "simulations/L03/OsmosisTankScene.js",
    "position": "right"
  },
  "authoring": { "status": "ai-draft", "flags": [], "reviewedAt": null }
}
```
- `authoring.status` starts `"ai-draft"` (never `"human-approved"`). Note: an approved lesson (`"human-approved"`) fails validation if it references an `"ai-draft"` `socratic-episode@1` block or graph; when editing an already-approved lesson during drafting, note that `validate.mjs` enforces approval parity (only a human reviewer flips `human-approved`).

### 1.3 Episode graph (`episodes/L0N/<slug>.json`)
```json
{
  "id": "ep-l03-osmosis",
  "type": "socratic-episode-graph@1",
  "title": { "en": "Which Way Does the Water Move?" },
  "description": { "en": "Guides learners from predicting osmosis to testing the tank and checking transfer." },
  "estimatedMinutes": 8,
  "start": "predict-level",
  "skills": ["biology.osmosis-direction", "biology.dynamic-equilibrium"],
  "limits": {
    "maxAttemptsPerProbe": 6,
    "maxCoachingLoops": 16,
    "onLimit": "fallback-summary",
    "onSkip": "exit-skipped"
  },
  "authoring": {
    "status": "ai-draft",
    "flags": [],
    "reviewedAt": null,
    "rationale": "Includes dedicated interactive coaching labs for each misconception."
  },
  "nodes": { "...": {} }
}
```
- Hard ceiling: **40 total nodes** (including `route` and `exit`). Aim for **6-20 learner-facing nodes** (up to ~25 with `authoring.rationale` when dedicated interactive coaching labs are included). Normal paths should take **4-11 turns**.
- `limits.maxAttemptsPerProbe`: set to **6..8** (NEVER `2` or `4` — closing the episode after only 3-4 misses lets learners exit without clearing their misconceptions!).
- `limits.maxCoachingLoops`: set to **14..18** (at least `4 x` the number of post-observation checks) so a struggling learner can complete targeted coaching labs across multiple checks and answer every check correctly before the episode closes!
- `limits.onLimit`: MUST be an acyclic fallback chain reaching an `exit` with `outcome: "unresolved"` ONLY as an extreme bounded-termination safety fuse (never a normal exit after 2-4 wrong tries).
- `limits.onSkip`: MUST be an `exit` node with `outcome: "skipped"` and `"evidence": []`.

---

## 2. Node Kinds & Exact Fields

Every learner-facing prompt/summary uses `promptRef` / `summaryRef` pointing to a sibling `.md` file under `episodes/L0N/`. Never put `<!-- STEP -->` or `![img](...)` inside episode `.md` files.

| Kind | Role | Key fields |
|---|---|---|
| `choice` | Single-select prediction, reason, or graded check | `storeAs`, `promptRef`, `options: [{ id, text: {en}, misconception?, feedback?: {en} }]`, optional `correctOptionId`, `retryMode` (`"route"` default), `maxAttempts`, `onExhausted`, `confirmFeedback`, `incorrectFeedback`, `exhaustedFeedback`, `resolvesMisconceptions`, `simulationState`, `next` |
| `confidence` | Low / medium / high confidence stake | `storeAs`, `promptRef`, `appliesTo: ["<predStoreAs>", "<reasonStoreAs>"]`, `scale: ["low", "medium", "high"]`, `simulationState`, `next` |
| `observe` | Live simulation experiment or coaching lab | `promptRef`, `simulationState`, `requiredObservation: { control, value, mode?: "ever" }` OR `requiredObservations: [{ control, value }, ...]`, optional `scaffold: "simulation-observation"` (string), `next` |
| `explain` | Short bridge, refutation, or coaching card | `promptRef`, `simulationState`, optional `scaffold: "refutation" \| "narrowing" \| "direct-explanation"` (string), `next` |
| `order` | Causal chain, biological/economic pathway, or proof steps | `storeAs`, `promptRef`, `items: [{ id, text: {en} }]`, `correctOrder: [...]`, `retryMode: "route"`, `maxAttempts: 4`, `onExhausted`, `confirmFeedback`, `incorrectFeedback`, `exhaustedFeedback`, `resolvesMisconceptions`, `simulationState`, `next` |
| `multi` | Multi-factor properties/causes (anti-select-all grading) | `storeAs`, `promptRef`, `options: [{ id, text: {en}, component?, misconception?, feedback?: {en} }]`, `correctOptionIds: [...]`, `retryMode: "route"`, `maxAttempts: 4`, `onExhausted`, `confirmFeedback`, `incorrectFeedback`, `exhaustedFeedback`, `resolvesMisconceptions`, `simulationState`, `next` |
| `numeric` | Calculation / transfer check with MathLive + unit conversion | `storeAs`, `promptRef`, `answer` (number), `tolerance`, optional `units: ["canonical", "alt"]` (`units[0]` MUST match `answer`!), `wrongValues: [{ value, tolerance?, misconception?, feedback: {en} }]`, `retryMode: "route"`, `maxAttempts: 4`, `onExhausted`, `confirmFeedback`, `incorrectFeedback`, `exhaustedFeedback`, `resolvesMisconceptions`, `simulationState`, `next` |
| `route` | Pure deterministic branching (never shown to learner) | `routes: [{ when: { ... }, next: "node-id" }]`, `default: "node-id"` |
| `exit` | Episode summary + evidence emission | `summaryRef` (optional on `skipped`), `outcome` (`"complete" \| "supported" \| "unresolved" \| "skipped"`), `simulationState`, `evidence: [{ from: "<gradedCheckNodeId>", skillId: "<skillId>" }]` (empty `[]` on `skipped`) |

### 2.1 Unique `storeAs` Rule
- Required on `choice`, `multi`, `order`, `numeric`, `confidence`.
- Must match `^[a-z][a-z0-9-]*$` (never starts with `@`) and be globally unique in the episode.

### 2.2 Route Condition Namespaces (`route.routes[].when`)
Every key in a `when` object is AND-ed. For OR / set / range / combinator matching, use explicit operator objects - **NEVER pass a bare JSON array** (`"reason": ["a", "b"]` NEVER matches; use `"reason": { "in": ["a", "b"] }`!):
- `{ "in": ["a", "b"] }`: matches if value is any element in the list
- `{ "eq": X }`, `{ "contains": X }`, `{ "gte": N }`, `{ "lte": N }`, `{ "exists": true | false }`
- Logical combinators: `{ "all": [cond1, cond2] }`, `{ "any": [cond1, cond2] }`, `{ "not": cond }`
- `<storeAs>`: latest answer (`"opt-a"`, numeric value, or for `multi` array of selected IDs)
- `@first.<storeAs>`: very first submitted answer (useful for checking initial entry state after revisions)
- `@outcome.<nodeId>`: `"correct" | "incorrect" | "partial" | "misconception"`
- `@component.<storeAs>.<component>`: for `multi` nodes, keyed by **`options[].component` (NOT `options[].id`!)**, with exact values `"extra"` (a wrong option in that component was selected), `"missing"` (a correct option in that component was left unselected), or `"correct"` (all options in that component matched). Every option you want to route on MUST declare `"component": "<name>"`, and the route MUST reference that exact `<name>`.
- `@attempt.<nodeId>`: 1-indexed attempt count on that graded node
- `@observation.<nodeId>.<control>`: value observed on an `observe` node
- `@scaffold.<tag>`: boolean (`true`/`false`), whether a scaffold tag was visited
- `@scaffoldCount`: total number of scaffold tags accumulated
- `@flag.<flagId>`: boolean flag set by `setsFlags: ["..."]`
- `@misconception.<id>`: `"triggered" | "resolved"` (or boolean check)

---

## 3. Strict Mastery-Gated Route-First Interactive Coaching (Mandatory)

**The episode MUST NOT close or advance past a wrong answer until every misconception is cleared and every post-observation check is answered correctly.**

1. **Pre-observation arc — `"I don't know"` MUST NEVER ask `"How sure are you?"` (`confidence`):**
   - Pre-observation nodes (`predict`, `reason`, `confidence`) MUST NOT have `correctOptionId` or right/wrong feedback before the learner observes.
   - **Mandatory `"I don't know"` bypass (`FAIL ep-dontknow-to-confidence`):**
     ```text
     predict -> route-after-predict --(not-sure / dont-know)--> setup-minimal -> observe
                                    --(committed answer)------> reason -> route-after-reason --(dont-know)--> setup-minimal -> observe
                                                                                             --(gave reason)--> confidence -> route-entry
     ```
     If a learner explicitly says `"I don't know"` / `"I am not sure yet"` on `predict`, skip BOTH `reason` AND `confidence` and go straight to `setup-minimal` -> `observe`. If they pick `"I don't know"` on `reason`, skip `confidence` and go straight to `setup-minimal` -> `observe`. Never ask a learner who just said "I don't know" how sure they are!
   - Route primarily on the learner's stated `reason` (reason-priority routing) so a slip on prediction never falsely accuses them of a misconception.
2. **Post-observation revision gate:** After the main `observe` experiment, route ANY learner who entered with a misconception, wrong prediction, or `"I don't know"` through a mastery-gated `choice` revision check before moving on; only learners with 0 scaffolds AND both sound prediction & sound reason bypass it.
3. **Strict mastery gating on EVERY post-observation check (`choice`, `order`, `multi`, `numeric`):**
   - Set `"retryMode": "route"`, `"maxAttempts": 6` (matching `limits.maxAttemptsPerProbe: 6..8`), `"limits.maxCoachingLoops": 16` (>= `4 x` number of post-observation checks), and NEVER set `"allowDontKnow": true` to bypass a check.
   - Point `"next"` to a dedicated `route` node:
     - First branch: `{ "when": { "@outcome.<nodeId>": "correct" }, "next": "<next-step>" }`. **CRITICAL key rule (`FAIL ep-outcome-unknown`):** `@outcome.<nodeId>` is ALWAYS keyed by the **node ID** (NEVER `storeAs`!), whereas `<storeAs>`, `@first.<storeAs>`, and `@component.<storeAs>.<comp>` are keyed by **`storeAs`**! Mixing them silently traps even correct answers in an infinite coaching loop until `exit-unresolved`.
     - **Tailored per-wrong-answer routing (`FAIL ep-shared-misconception-coach`):** Every distinct misconception or wrong answer on `choice`, `multi` (`@component.<storeAs>.<comp>: "extra"`), and `numeric` (`wrongValues[]` via `<storeAs>`) MUST route to its **OWN tailored coaching node** (an interactive `observe` lab or targeted `explain` card specifically refuting *that exact wrong choice*) that loops back to `<checkId>`! **NEVER collapse two different misconceptions into the same generic coaching node or canned `default`!**
     - `default`: MUST route to a coaching node whose `next` loops back to `<checkId>` - **NEVER advance to `<next-step>` via `default` (`FAIL ep-permissive-default`)!**
   - Prioritize active false selections (`extra`) over unchecked correct items (`missing`) on `multi` routes so a learner who checked a misconception distractor immediately enters the lab refuting *that exact distractor*.
4. **Tailored diagnostic feedback on EVERY wrong answer (ZERO canned fallbacks!):**
   - `confirmFeedback: { en: "..." }` - shown as a crisp green carry-forward banner on the next step (or inline green confirmation on `order`).
   - **Every wrong option** on every post-observation `choice` AND `multi` check MUST have its own unique, non-empty `feedback: { en: "..." }` (`FAIL ep-missing-option-feedback`, `FAIL ep-duplicate-option-feedback`) naming and refuting the exact wrong claim the learner chose!
   - **Every `numeric` check** MUST define >= 2 realistic `wrongValues[]` targeting specific formula/sign/unit errors, each with its own unique `feedback: { en: "..." }` (`FAIL ep-missing-wrongvalue-feedback`) AND tailored coaching routes!
   - `incorrectFeedback: { en: "..." }` - fallback diagnostic message when no option-specific feedback fires (e.g., wrong `order` or unchecked `multi` box).
   - `exhaustedFeedback: { en: "..." }` - calm, supportive message shown only if the extreme `onLimit`/`onExhausted` safety fuse ever triggers.
5. **Misconception resolution hygiene:**
   - Tag misconceptions on distractor `options[].misconception` or `numeric.wrongValues[].misconception`.
   - Every misconception triggered anywhere in the episode MUST be explicitly listed in `resolvesMisconceptions: [...]` on at least one strictly downstream graded check (`WARN/FAIL ep-unresolved-misconception`), and NEVER on the same node where it is first triggered.
   - Register every misconception ID in BOTH `courses/<bundle>/misconceptions.json` (with a `"card": { "title", "killedBy" }` object so `thinking-lint` emits zero `misconception-dup` warnings) AND the kit list (`docs/misconceptions-science.json`, `docs/misconceptions-sst.json`, or `docs/math-mistakes.json`). Note: `docs/misconceptions-*.json` is a kit catalog (not a bundle content file), so do not pass it to `validators/validate.mjs` - validate it with JSON syntax check + `thinking-lint.mjs` on the lesson.

---

## 4. Companion Simulation Contract (`EPISODE_STATES`)

Both `SimScene` (Canvas2D) and `SvgScene` (DOM/SVG) work natively with `socratic-episode@1`!

### 4.1 Match the Course's Visual Art System
- If the course already has a shared `SvgScene` art kit (like `price-puzzle`'s `MangoKit`/`MangoPeople` or illustrated helpers), build the episode companion as an **`SvgScene`** reusing those exact sprites/helpers - never downgrade an illustrated course to generic boxes/dots.
- If the course already has a rich Canvas2D `SimScene` for the target slide (like `cells`'s `OsmosisTankScene.js` or `mixtures`'s `MixtureBenchScene.js`), extend that existing scene in-place (preserving its beat-sync compatibility if other blocks still attach it) by adding `static EPISODE_STATES`, `this._guard(id)`, and `this.recordObservation(control, value)`.

### 4.2 Required `static EPISODE_STATES` Shape
```js
static CONTROLS = [
  // Valid control types for episodeSimHost: 'segmented' | 'select' | 'slider' | 'toggle'
  { id: 'sugar', type: 'segmented', label: 'Right-side sugar', options: ['4 sugar', '6 sugar', '12 sugar'], value: '6 sugar' }
];

static EPISODE_STATES = {
  'setup-equal': {
    beat: 0,
    params: { sugar: '6 sugar' },
    interactiveControls: [],
    ariaLabel: { en: 'Glass tank with equal sugar (6 on each side) and equal water levels.' }
  },
  'observe-more-right': {
    beat: 1,
    params: { sugar: '6 sugar' }, // NEVER pre-set the requiredObservation value ('12 sugar')!
    interactiveControls: ['sugar'],
    ariaLabel: { en: 'Tank with 6 sugar on the left. Change the right side to 12 sugar to test.' },
    observations: {
      sugar: {
        '4 sugar': 'Right side has less sugar (4 vs 6); water shifts left.',
        '6 sugar': 'Both sides have 6 sugar; levels stay equal.',
        '12 sugar': 'Right side has 12 sugar; water rises on the right while sugar stays at 6 on the left.'
      }
    }
  }
};
```
Rules enforced by `episode-dump.mjs` and `SceneWorlds.episodeSceneProblems()`:
- Every state MUST declare a non-empty `ariaLabel: { en: "..." }`.
- `interactiveControls` defaults to `[]` (locked). Any control NOT listed is hidden/disabled in the bar AND blocked on canvas pointer handlers via `this._guard(controlId)`.
- Every control in `interactiveControls` MUST provide complete `observations[control]` strings for every option value.
- **Human-readable option values:** Because the UI status pill prints `Tested <value> - ready to continue.`, use clear human-readable strings (`'12 sugar'`, `'Sum 7'`, `'Above E (Rs 150)'`) instead of cryptic codes (`s12`, `sum7`, `r5b2`).
- **Non-spoiling (`ep-scene-prespoiled` + setup state):**
  - Never pre-set an `observe` node's `requiredObservation.value` inside that state's `params`.
  - **NEVER spoil the answer visually in `setup-*` states (`predict`/`reason`/`confidence`)!** Show ONLY the initial physical setup (no answer arrows, pressure/result badges, final numbers, or reveal banners). When branching inside `paint(st)` / `draw()`, **NEVER test bare `Array.isArray(this._episodeInteractiveControls)`** (that is `true` for BOTH `setup` (`[]`) and `observe` (`['...']`)!) — branch on `this._guard(controlId)`, `this.stepIndex`, or `this._episodeInteractiveControls?.length > 0`!
- **Direct in-scene manipulation + control parity:** On interactive `observe` states, let learners tap directly on the apparatus/diagram/grid in addition to the control bar! In your pointer handler, check `if (!this._guard('sugar')) return;`, update state, call `this.recordObservation('sugar', value)`, and call `this.animateFor?.(350)` (or `1600` on big transitions). Never call `recordObservation` inside `applyEpisodeState` (the base class ignores it during `_applyingEpisodeState`, and only `source: "learner"` satisfies `observe` nodes).

### 4.3 Critical Visual & Layout Gotchas
- **Compact landscape height for BOTH `SimScene` and `SvgScene` (above-the-fold rule):** On `1280x720`, the desktop episode right column is ~`520px` wide and ~`410px` tall above the fixed bottom bar. Aim for aspect ratio `HEIGHT / WIDTH <= 0.68` (e.g. `560x350` or `680x420`) so top labels, apparatus, bottom status pills, AND the segmented controls bar all sit cleanly above the fold without cropping! **Never narrow `static WIDTH` below an existing helper kit's coordinate space (e.g. `680` wide in `IonBenchKit`) without rescaling every x-coordinate** - instead keep `WIDTH = 680` and compact `HEIGHT` (e.g. `680x420`), or right-edge pills will clip off-canvas!
- **Gate in-scene tap cues with `this._guard(id)`:** Only draw `"tap the ..."` / `"click to test"` pills when `this._guard(controlId)` is true — NEVER show `"tap the switch"` on locked `predict`/`reason` states (`interactiveControls: []`). Prefer `type: 'segmented'` (visible pill buttons) over `type: 'select'` (dropdown) for 2-4 choices.
- **`SvgScene` desktop breakpoint AND `stageHeight(st)` (CRITICAL!):**
  - `DomSimulation.PORTRAIT_BREAKPOINT_PX` defaults to `600`, which forces portrait layout inside the ~`520px` desktop episode right column. On every `SvgScene` used in an episode, set `static PORTRAIT_BREAKPOINT_PX = 420;`.
  - **`SvgScene` (`SimSvg.js`) IGNORES `static HEIGHT` for rendered SVG height** — it calls `stageHeight(st)` (default `430` landscape / `520` portrait), which clips the episode segmented control bar behind the desktop footer on `1280x720`! Always override:
    ```js
    stageHeight(st) { return st.portrait ? 400 : 340; }
    ```
    so BOTH the SVG diagram AND the interactive control bar sit cleanly above the bottom navigation bar (enforced by `episode-dump` WARN `ep-svg-stage-tall` and `episode-verify` control-bar clip check).
- **`SimLook` argument order:** `inkOn(c, bg)` and `font(c, weight, px, display)` ALWAYS take the resolved palette `c` as the **first** argument. Omitting or swapping `c` silently breaks text contrast and shrinks canvas fonts!
- **Zero hardcoded colors:** Use theme tokens (`c.bgSurface`, `c.accent`, `c.label`, `c.s1..c.s8`, `mix`, `alpha`, `lighten`, `darken`) in Canvas2D and `var(--sim-*)` in `SvgScene`/`DomSimulation`. Never hardcode `#hex`/`rgb()`/`rgba()`.
- **Rupee glyph (`₹`) in `plain` look:** `Instrument Sans` lacks U+20B9. In `SvgScene`, add `.svs svg text, .svs .mq-btn { font-family: 'Nunito Rupee', var(--sim-font, system-ui, sans-serif) !important; }`. In Canvas2D, use `'Nunito Rupee'` or `Rs `.
- **Animation settle timing:** `episodeSimHost` runs `scene.animateFor?.(1600)` on state transitions and `350ms` on learner control changes. Make state transitions settle cleanly within ~1.4s.
- **Phone legibility (`390x844`):** Keep labels non-overlapping, avoid bottom-clipped pills, and check both Light & Dark across `quill`, `plain`, and `comic`.

---

## 5. Learner-Facing Copy & Voice Rules

- Match the warm, concrete, plain Grade 9 student voice of the rest of the lesson (`docs/voice-and-tone.md`).
- **Zero meta/rubric/paper-graph jargon:** Never write *"Two learners can pick..."*, *"commitments"*, *"Stake Your Confidence"*, *"revision check"*, *"Socratic episode"*, *"with guidance"*, *"strongest conclusion supported by..."*, or internal rule labels (*"visible-grains rule"*).
- **Prefer plain concrete wording over dense formalism:** e.g. *"too small for the hand lens to show"* over *"unresolved by the hand lens"*.
- **Zero pre-observation spoiling (visual OR text):** Prompts and options on `predict`/`reason`/`confidence` must sound neutral and genuinely curious. Pre-observation `explain` bridges (`setup-minimal`, `refute-*`, `narrow-probe`) frame a falsifiable test or what to watch for in the scene ("If the wind blew from the sea, which way would the arrows point? Switch to January and check!") — **NEVER state the empirical answer before `observe` runs!** (Post-observation `coach-*` nodes may explain the observed mechanism directly.)

---

## 6. Skills, Misconceptions & Delayed Practice Bank Loop

Episodes cap evidence at `masteryCredit: "supported"` (Level 3). To unlock Level 4 confirmed independent mastery (`>= 2` days later) and honor the "we will revisit this" loop:
1. Tag **2-3 standalone lesson-spine questions** after the episode with `"skills": ["<skillId>", ...]`.
   - **Gotcha:** Do NOT add raw `"misconception"` tags to lesson-spine `mcq-single@2` distractors unless they also carry structured `reasons` (`thinking-lint` fails with `reasons-missing`). Put `"skills": [...]` on lesson-spine MCQs, and put distractor `"misconception"` tags on **delayed bank questions**.
2. Tag **at least 2-3 `practice: "daily"` bank questions** (`afterLesson: "lessons/les-NN.json"`) per skill in `skills.json`:
   - Add `"skills": ["<skillId>", ...]` on BOTH `questions/bank/q-bank-NNN.json` AND its matching entry in `banks/bank-<bundle>.json`!
   - Tag relevant bank question distractors (`options[].misconception`) or `wrongValues[].misconception` with every misconception ID triggered by the episode (so held misconceptions get `high` priority in Daily Practice and due/missed skills get `normal+`).

---

## 7. Multi-Subject Pattern Matrix (Distilled from Approved Pilots)

| Subject | Pilot Example | Primary Node Mix | Companion Scene Pattern |
|---|---|---|---|
| Chemistry | `mixtures` L01 (*What the Beam Finds in C*) | `predict`/`reason`/`confidence` -> `observe` laser test -> `choice` revision -> `order` light-scatter chain -> `choice` transfer | `SimScene` (`MixtureBenchScene.js`) extended with `EPISODE_STATES` + dark optical close-up zoom |
| Maths | `probability-ox-alpha` L07 (*Two Dice, Two Sums*) | `predict`/`reason`/`confidence` -> `observe` 36-cell builder + pair-swap + live clickable 6x6 grid -> `multi` symmetry rules -> `numeric` probability transfer | `SimScene` (`TwoDiceLabScene.js`) with clickable 6x6 cells, live wrong-cell equation banner, swap arcs |
| Economics | `price-puzzle` L05 (*Too Many Mangoes, Too Few Mangoes*) | `predict`/`reason`/`confidence` -> `observe` market stall + curve-gap explorer -> `choice` revision -> `order` shortage chain -> `multi` equilibrium rules -> `numeric` guava surplus transfer | `SvgScene` (`MangoMarketLabScene.js`, `PORTRAIT_BREAKPOINT_PX = 420`) reusing course art kit + framed `panelSvg` supply/demand curves |
| Biology | `cells` L03 (*Water Across a Membrane*) | `predict`/`reason`/`confidence` -> `observe` bidirectional osmosis tank -> `choice` revision -> `order` cell-in-salt causal chain -> `multi` dynamic-equilibrium properties -> `choice`/`numeric` new-cell transfer | `SimScene` (`OsmosisTankScene.js`) extended with `EPISODE_STATES`, live crossing counters, solute-stays-put highlight |
| Physics | `work-energy` L01/L03/L05 | `predict`/`reason`/`confidence` -> `observe` force/speed/ramp lab -> `choice` revision -> `order` energy-transfer chain -> `multi` conservation conditions -> `numeric` unit-aware calculation | `SimScene` reusing course apparatus + energy bar readout + interactive coaching levers |

---

## 8. Validation & Real-App Verification Commands

```bash
# 1. Baseline before editing (run once)
node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson L0N --baseline

# 2. Structural + route walk + copy/mastery/scene/bank lints
node tools/episode-dump.mjs --bundle courses/<bundle> --lesson L0N --out build/scratch/<bundle>/dumps
node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson L0N

# 3. Companion scene check
node tools/sim-test/check-scene.mjs L0N/<SceneName> --bundle courses/<bundle>

# 4. Real-browser Playwright verification (ALL slides Classic + Focus + coaching loops + Mobile/Theme + screenshots)
node tools/episode-verify.mjs --bundle courses/<bundle> --lesson L0N --out build/scratch/<bundle>/verify
```
Always read `build/scratch/<bundle>/dumps/<episodeId>-routes.txt` end-to-end as a learner AND visually inspect the screenshots in `build/scratch/<bundle>/verify/shots/` before reporting done!
