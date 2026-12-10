# Stage P - Polish pass (pedagogy, mini-games, visuals)

If repo-root `profile.json` or the prompt names a non-default audience, look, or subject pack, read those cards first; they override this brief.

Invocation: `Read START-HERE.md and follow it. Stage: P. Bundle: X. [Lesson: L0N] [Focus: all | visuals | games | pedagogy]`

## Write-scope and guardrails

- Allowed writes: `courses/<Bundle>/` content (blocks, questions, lessons, detours, glossary), `courses/<Bundle>/simulations/` scenes + `.design.md`, and `build/scratch/<Bundle>/polish-progress.md`.
- Forbidden: never run `git commit`, `git push`, `tools/operator/approve.mjs`, `tools/operator/bank-close.mjs`, or edit engine/kit files outside the course bundle.
- Keep `COAUTHOR_ENGINE` set when running scene checks or shoots (never invent another env var name).
- Keep a live checkpoint in `build/scratch/<Bundle>/polish-progress.md`: triage table (`Leave` / `Tune` / `Redesign`), edited files, verification status, and remaining open items.

## Pass 1 - Audit and student-eye read

1. Run the static audit first:
   `node tools/polish-audit.mjs --bundle <Bundle> [--lesson L0N]`
   Record every `FAIL` and actionable `WARN` in `polish-progress.md`.
2. Read each target lesson sequentially as a first-time learner (`node tools/where.mjs L0N --bundle <Bundle>` lists files in order). Check:
   - Undefined terms or jargon before the slide that introduces them.
   - Concept-before-taught: a question or scene assuming an idea from a later slide or lesson.
   - Beat-vs-figure sync: what each beat says matches what the scene lights or shows on that beat.
   - Predict spoilers: a `poe-predict@1` prompt or preceding slide giving away the outcome before the learner commits.
   - One-world consistency: names, materials, quantities, and units stay coherent across slides, scenes, and questions.
3. Triage every scene in scope before editing:
   - `Leave`: ONLY after viewing its dark+light contact sheet AND verifying its science/concept claims against the source PDF/text (never from static audit cleanliness alone); must read clearly on desktop and phone with no pedagogy/visual defects.
   - `Tune`: sound structure; needs focused fixes (contrast, dark mode, label count, beat sync, tokens, or height trim).
   - `Redesign`: multi-screen form wall, pure text-card DOM wall with no graphic, broken mechanic, or programmer-art clutter.

## Pass 2 - Pedagogy, copy, and questions

Apply when `Focus` is `all` or `pedagogy`:
- Fix sequence and beat-vs-figure mismatches; tighten unclear prose without bloating slide length.
- Fix stacked headings: change line 1 `## ` to `# ` in block `.md` files so Beat 0 does not render stacked `<h2>`.
- Uncompress core vocabulary slides (`"compressible": false` or remove `"compressible": true` on slides that define terms needed later).
- Replace raw ASCII `" -> "` in learner-visible prose and labels with the Unicode arrow (`\u2192` / `&rarr;`).
- Fix question defects flagged by `polish-audit.mjs` (`fill-blank-marker`, `semantic-rubric`, `poe-option-obj`).
- Balance MCQ distractors (`longest-key-bias`) and shuffle `reasons[]` (`reason-index-bias`) so neither length nor index telegraphs the answer.
- For every edited question, run `node tools/blind-solve.mjs` (or re-verify key, distractors, and feedback from the stem alone) and `node validators/validate.mjs <file>`.

## Pass 3 - Step-by-step mini-games and single-screen visuals

Apply when `Focus` is `all`, `games`, or `visuals`.

### Mini-games (`mini-game@1`, `GameBoard`, `withChallenge`)
- Step-by-step single-screen layout: 1 active puzzle or round at a time with progress pips (`HEIGHT <= 540` landscape, `PORTRAIT_HEIGHT <= 660` portrait). Never stack all puzzles in a vertical form wall.
- Avoid duplicate Check buttons: set `static SELF_CHECKING = true` when rendering an in-scene Check button (or `check: false` in `mountGame()` on `GameBoard`).
- Dark-mode safety on `GameFrame`: every interactive `.tap` button must also carry `.btn` so dark-mode surfaces stay legible.
- Visible round target and diagnostic feedback: every `mini-game@1` round MUST visibly display the current round's target/goal (never silently require a hidden sequence) and give explicit diagnostic feedback on wrong choices without leaking the exact answer on miss #1.
- Deterministic option order: vary or deterministically shuffle choices across rounds (never hardcode `accept: 0` / `correct: 0` on every round).
- Feedback polish: call `burst()` on lock/solve, wire `checkObjective()` whenever `finishGame()` is used, and confirm `solved` latches only after all rounds are cleared.

### Visual and numeric bar (DOM, SVG, Canvas, Arcade)
- Calibrate once per session before editing visuals: view `examples/media/quill-look/GOOD-*` and `briefs/showcase/ANTI-programmer-art-vs-good.png`.
- Numeric simplicity bar at rest: at most 12 tiles or numbers, at most 4 short labels (2-4 words each), at least 1/3 empty breathing room, dim inactive items so the active focal object leads.
- Phone legibility floor: at 390 px viewport, text on a 680 px canvas frame needs >= 26 design px to land >= 11-12 px on screen; DOM scenes use `static WIDTH = 620` (or `560`), `HEIGHT <= 560`, `PORTRAIT_HEIGHT <= 760`.
- Visual presence: a non-arcade `DomSimulation` illustrating a physical or structural idea needs a real `<svg>` or `<canvas>` graphic, not a pure text-card wall.
- Token and theme rules:
  - Set `static SETTING = 'lab'` (for lab benches/apparatus) or `'casefile'` (for notebooks) on BOTH `SimScene` (Canvas) and `DomSimulation` scenes in science/chemistry courses; use explicit `'sky'` only for genuinely outdoor scenes.
  - Use `var(--sim-elev-peak)` for white solids/powders (not `--sim-bg-surface`).
  - Never use `var(--sim-label)` in `box-shadow` or `drop-shadow` (glows white in dark mode).
  - Never use `var(--sim-border)` on SVG `stroke` or `fill` (CSS shorthand; use `var(--sim-stroke)` or `var(--sim-label)`).
  - Set `static CONTROLS_IN_SIGHT = true` on `SimScene`/`CanvasSimulation` with non-empty `static CONTROLS`.
  - Cold-start beat-sync determinism: verify `onBeatChange(Number.MAX_SAFE_INTEGER)` and direct jumps to any beat render cleanly. A beat whose slide prose says a change has happened (e.g., "gone milky", "ash formed") MUST show that settled state on cold start in `enter(stage)`; never waive a blank/unchanged beat as "learner-carried" when the prose describes the outcome.
- Zero waived visual defects: never log real text overlaps (`BaseWater`, pill-over-apparatus, clipped card text) or unreadable portrait text (`< 10 px` effective) as "non-blocking open items" - fix them before closing Pass 3.
- Arcade checks: override `menuSample()` on `ArcadeOrderScene`, keep deck item `name` <= 18 chars, and set `art: false` on formula/text decks.

## Pass 4 - Verification and wave discipline

- Work as a thin lead: delegate at most 3 scenes per subagent and at most 2 lessons per wave. Update `build/scratch/<Bundle>/polish-progress.md` after each wave.
- For every edited scene (`Tune` or `Redesign`), run in order:
  1. `node tools/staged-generation/scene-pass.mjs --bundle <Bundle> --target L0N/<Scene> start look --force`
  2. `node tools/sim-test/ident-lint.mjs courses/<Bundle>/simulations/L0N/<Scene>.js`
  3. `node tools/sim-test/check-scene.mjs L0N/<Scene> --bundle <Bundle>` (must PASS)
  4. Check `ls build/scratch/<Bundle>/ | grep <Scene>` before shooting. If `<Scene>-look-steps.json` exists, ALWAYS pass `--steps=@build/scratch/<Bundle>/<Scene>-look-steps.json` to `shoot.mjs` (never run bare `shoot.mjs --reset-rounds` on a scene with `-look-steps.json`, as bare `shoot.mjs` deletes all interactive frames). Run:
     `node tools/sim-test/shoot.mjs L0N/<Scene> --bundle <Bundle> [--steps=@build/scratch/<Bundle>/<Scene>-look-steps.json] --reset-rounds --max-rounds 3`
     (add a second run with `--portrait` for every redesigned DOM scene or mini-game; for multi-mount `BEAT_MAPS` scenes, verify every beat count).
  5. View the contact sheet plus flagged light/dark shots; perform an explicit dark-mode visual check on every edited mini-game and arcade scene.
  6. Close the scene pass:
     `node tools/staged-generation/log-stage3.mjs --bundle <Bundle> --target L0N/<Scene> --model "<name>" --what "polish: <summary>" --status done --look --no-log`
- After all waves finish, run bundle-wide gates:
  1. `node validators/validate.mjs --bundle <Bundle>`
  2. `node validators/flow-lint.mjs --bundle <Bundle>` (if present in repo)
  3. `node validators/glossary-lint.mjs --bundle <Bundle>` (if present in repo)
  4. `node tools/polish-audit.mjs --bundle <Bundle> [--lesson L0N] --strict`

## Report

Summarize: scenes triaged (`Leave` / `Tune` / `Redesign`), pedagogy/question fixes, visual/mini-game fixes, final gate outputs (`validate`, `flow-lint`, `glossary-lint`, `polish-audit`), and any open items recorded in `build/scratch/<Bundle>/polish-progress.md`.
