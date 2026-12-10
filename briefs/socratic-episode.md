# Brief - author one `socratic-episode@1` (v0.3)

Target: one teaching episode on a lesson spine (`episodes/L<NN>/<slug>.json` + sibling `.md` prompts + `blocks/L<NN>/blk-l<nn>-s<mm>-socratic.json`), its companion simulation (`simulations/L<NN>/<Scene>.js`), `skills.json`, synced `misconceptions.json`, updated `lessons/les-<NN>.json`, and delayed Daily Practice bank tagging (`questions/bank/` + `banks/bank-*.json`).

Full manual: `docs/socratic-episode.md`. Known faults: `briefs/orchestration/known-faults-socratic-episode.md`. Worked runnable showcase: `examples/socratic-episode/`.

---

## Read (in order; start planning after ~10 tool calls)

1. `docs/socratic-episode.md` (schema, mastery-gated coaching, `EPISODE_STATES`, bank loop).
2. `briefs/orchestration/known-faults-socratic-episode.md` (every rule below prevented a pilot rework round).
3. `examples/socratic-episode/README.md` + inspect its episode JSON (`episodes/L01/sugar-in-water.json`) and scene (`simulations/L01/ShowcaseSimScene.js`) for exact field shapes.
4. Target lesson (`lessons/les-NN.json`), the 2-3 slides before and after the slot, existing simulation (if any), `misconceptions.json`, and `banks/bank-<bundle>.json` items for `afterLesson: "lessons/les-NN.json"`.

---

## Steps

0. **Verify topic & slot fit BEFORE building (`docs/socratic-episode.md` #0):**
   - Pass all 4 Socratic Fit criteria: (1) 3+ genuinely competing everyday mental models, (2) placed **before** the formal rule/formula is revealed (NEVER post-derivation plug-in like testing $2v \to 4K$ after $K = \tfrac{1}{2}mv^2$ was just derived!), (3) each wrong model predicts a *different* falsifiable visual outcome in the companion simulation, (4) fresh transfer context at the end.
   - Write down the 3-5 competing misconceptions and the exact simulation observation that refutes **each** one before editing any file. If the candidate slot fails the fit test, pick a stronger pre-formula discovery slot in the chapter.
1. **Record baseline (before any edit):**
   ```bash
   node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson L0N --baseline
   ```
2. **Plan the episode graph on paper (before writing JSON):**
   - Pick 2-3 target skills (`skills.json`) and 3-5 competing misconceptions from the chapter (reuse kit IDs from `docs/misconceptions-*.json` / `math-mistakes.json` first; register any new ID in BOTH bundle `misconceptions.json` AND the kit registry).
   - Map the learner arc (6-20 learner-facing nodes, or up to ~25 with `authoring.rationale` when dedicated interactive coaching labs are included; hard ceiling 40 total nodes including `route` & `exit`; normal paths 4-11 turns):
     1. Pre-observation arc (zero spoiling; **`"I don't know"` NEVER asks `"How sure are you?"`**):
        `predict` -> `route-after-predict` (if `not-sure`/`dont-know` -> `setup-minimal` -> `observe`, skipping BOTH `reason` and `confidence`!) -> `reason` -> `route-after-reason` (if `dont-know` -> `setup-minimal` -> `observe`, skipping `confidence`!) -> `confidence` -> `route-entry`.
     2. Reason-priority `route-entry`: confident misconception -> targeted refutation `explain`; uncertain misconception -> narrowing probe; sound learner -> direct to experiment (0 scaffolds).
     3. Core `observe` experiment in the companion simulation (direct canvas/SVG tap + control bar parity; human-readable `requiredObservation(s)` value; NEVER pre-set in `params`).
     4. Mastery-gated `choice` revision gate for any learner who entered with a misconception, wrong prediction, or `"I don't know"` (only completely sound 0-scaffold learners bypass it).
     5. Mechanism & transfer checks matched to the subject: `order` (causal/process chain), `multi` (multi-factor properties with `component` tags), `numeric` (calculation/transfer with canonical `units[0]` + >=2 `wrongValues[]`), or `choice` transfer.
     6. **Strict mastery-gated, tailored per-wrong-answer coaching on EVERY post-observation check:**
        - Set `limits.maxAttemptsPerProbe: 6` (or `8`), `limits.maxCoachingLoops: 16` (>= `4 x` number of post-observation checks), `retryMode: "route"`, `maxAttempts: 6` so learners are NEVER kicked out early before clearing misconceptions! Never use `allowDontKnow: true` to bypass a check.
        - Give **every wrong option** on `choice`/`multi` and **every `wrongValues[]`** on `numeric` its **own distinct `feedback: { en: "..." }`** specifically refuting that exact wrong choice (zero empty or duplicate canned feedback!).
        - Route **each distinct misconception** (on `choice`, `multi` `@component.<storeAs>.<comp>: "extra"`, and `numeric` `wrongValues`) to its **own targeted interactive coaching lab or explainer** that loops back to the check until answered correctly — NEVER collapse 2+ different misconceptions into one generic `default` coaching node, and NEVER let `default` advance past a wrong answer!
     7. Extreme safety-fuse `limits.onLimit` fallback (`fallback-summary` -> `exit-unresolved`) teaching core vocabulary + clean `limits.onSkip` (`exit-skipped`, `outcome: "skipped"`, `evidence: []`) + `exit-complete` (0 scaffolds) / `exit-supported` (scaffolds used). Every triggered misconception MUST be listed in `resolvesMisconceptions` on a strictly downstream graded check.
3. **Author or extend the companion simulation (`simulations/L0N/<Scene>.js`):**
   - Match the surrounding course's visual art system (extend existing `SimScene` in-place when upgrading a slide's live sim, or reuse the course's `SvgScene` art kit with `static PORTRAIT_BREAKPOINT_PX = 420`).
   - Declare `static EPISODE_STATES` with `ariaLabel`, `interactiveControls` (default `[]`), non-spoiling `params`, and complete human-readable `observations`.
   - Gate all pointer/control handlers with `this._guard(id)` and report learner actions via `this.recordObservation(control, value)`.
   - Zero hardcoded colors; `inkOn(c, bg)` and `font(c, weight, px, display)` always take `c` first; settle animations within ~1.4s.
4. **Author episode files + wire lesson + close the bank loop:**
   - Write `skills.json`, update `misconceptions.json` (+ kit registry if new IDs), write sibling `.md` prompts under `episodes/L0N/` (plain Grade 9 voice, zero meta/rubric jargon, no `<!-- STEP -->`), write `episodes/L0N/<slug>.json`, write `blocks/L0N/blk-lNN-sMM-socratic.json` (`authoring.status: "ai-draft"`).
   - Wire `blocks/L0N/blk-lNN-sMM-socratic.json` into `lessons/les-NN.json` (preserve legacy replaced block files on disk untouched).
   - Tag 2-3 lesson-spine questions with `skills[]` (do NOT add raw `misconception` tags to lesson-spine MCQs without `reasons`).
   - Tag >=2-3 `practice: "daily"` bank questions per skill (`questions/bank/q-bank-*.json` AND mirrored in `banks/bank-<bundle>.json`) + distractor/`wrongValues` `misconception` tags covering every misconception triggered in the episode.
5. **Run all static & route-walker gates (fix every FAIL and every actionable WARN):**
   ```bash
   node tools/episode-dump.mjs --bundle courses/<bundle> --lesson L0N --out build/scratch/<bundle>/dumps
   node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson L0N
   node tools/sim-test/check-scene.mjs L0N/<SceneName> --bundle courses/<bundle>
   ```
   - Read `build/scratch/<bundle>/dumps/<episodeId>-routes.txt` end-to-end as a learner: verify zero raw `$`, zero `undefined`/`NaN`, zero meta jargon, natural branch transitions, and 0 unvisited nodes.
6. **Run real-browser Playwright verification + visually inspect screenshots:**
   ```bash
   node tools/episode-verify.mjs --bundle courses/<bundle> --lesson L0N --out build/scratch/<bundle>/verify
   ```
   - Verifies ALL slides of `les-NN.json` in BOTH Classic Mode and Focus Mode, mastery-gated mistake coaching loops on every post-observation check, `Skip` <-> `Next` footer accuracy, 0 console/page errors, 0 horizontal overflow across `1280x720` (`quill`/`plain`/`comic`, Light & Dark) and `390x844` (Mobile Dark), and saves PNG screenshots to `build/scratch/<bundle>/verify/shots/`.
   - Visually inspect the rendered screenshots (if vision tools are available) for overlap, clipping, contrast, and above-the-fold fit.
7. **Write a concise `PILOT-TEST-PLAN.md` (in your work dir) & log choices in `GENERATION-LOG.md`.**

---

## Non-Negotiable Rules

- **Right topic & discovery slot:** Only build a Socratic episode for a pre-formula concept with 3+ genuinely competing mental models that each make a falsifiable prediction in the simulation (never post-formula plug-in).
- **`"I don't know"` NEVER asks `"How sure are you?"`:** Route `"not-sure"` / `"dont-know"` on `predict` or `reason` directly to `setup-minimal` -> `observe`, skipping `confidence` (`FAIL ep-dontknow-to-confidence`).
- **Strict mastery gating (never close early):** Every post-observation check uses `retryMode: "route"`, `maxAttempts: 6` (`limits.maxAttemptsPerProbe: 6..8`), `limits.maxCoachingLoops: 16` (>= `4 x` checks), looping back until all misconceptions are cleared and every check is answered correctly. Never advance past wrong answers via `default` or `allowDontKnow`.
- **Tailored per-wrong-answer feedback & coaching:** Every wrong option (`choice`/`multi`) and `wrongValues[]` (`numeric`) MUST have its own unique, non-empty `feedback: { en: "..." }`, and distinct misconceptions MUST route to distinct targeted coaching nodes (zero generic canned catch-alls!).
- **Plain learner prose:** Zero designer/rubric jargon (*"Two learners can pick..."*, *"commitments"*, *"Stake Your Confidence"*, *"revision check"*, *"Socratic episode"*, *"with guidance"*).
- **Human-readable observation values:** Use learner-friendly strings (`'12 sugar'`, `'Sum 7'`) in `CONTROLS` and `requiredObservation(s)`, never internal codes (`s12`, `r5b2`).
- **Delayed bank loop:** >=2-3 `practice: "daily"` bank questions per skill (`skills[]` mirrored in `banks/bank-*.json`) + distractor `misconception` tags on bank questions (always check max `q-bank-NNN.json` before adding new files).
- **No dead self-resolutions:** Never list a misconception in `resolvesMisconceptions` on the same node where it is triggered; every triggered misconception MUST be resolved on a strictly downstream graded check.
- **Write scope:** Course bundle files (`skills.json`, `misconceptions.json`, `episodes/L0N/*`, `blocks/L0N/blk-*-socratic.json`, `simulations/L0N/*`, `lessons/les-NN.json`, `questions/L0N/*`, `questions/bank/*`, `banks/bank-*.json`, `GENERATION-LOG.md`) plus new misconception IDs in kit `docs/misconceptions-*.json` if needed. Never edit engine code (`src/`, `sw.js`) or run git commits unless explicitly asked.
