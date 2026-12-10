# Stage 3, pass 3 - Verify: probes, full check, look, log

You are the last pass on this scene. Earlier passes wrote the design note and the code (pass 1) and made the quick check pass (pass 2, only when needed). You prove the scene does what the stub's `Must get right` says, run the full check, look (unless told not to), and close.

Target: one scene (the invocation names it). `Look: later` in the invocation: no `shoot` of any kind (peeks included), never a look in this session: skip step 5, write `build/scratch/<Bundle>/<Scene>-look-steps.json` (step 6), close with `Status: look-pending`; a separate 3-look run does the viewing. Write-scope: `<Scene>.js`, `<Scene>.design.md`, the helper only if the note says `Writes helper:` and the invocation says so, the repo-root `build/` (scratch in `build/scratch/`, never under `courses/`). Never block/lesson/question JSON or prose, the stub, another scene, GENERATION-LOG.md (use the close command).

**Targets.** The invocation may name several scenes (`Targets:` and `Batch:`). Run this whole brief for ONE scene at a time, in the order given, and close it (its own close call with its own `--target`) before opening the next. Do not read a sibling's code or note, and do not carry findings from one scene to the next. A scene that fails or hits a cap is logged as that and the run continues with the next. Report one block per scene.

## Hard read-scope (NEVER violate)

Read **ONLY** these 4 files: `<Scene>.design.md`, `<Scene>.js`, `build/scratch/<Bundle>/<Scene>-tests.json`, and the top block of `<Scene>.stub.md` (`sed -n '1,/^## Verbatim/p'`).
**NEVER** read `tools/**`, `simulations-kit/**`, `blocks/**`, `lessons/**`, `OUTLINE.md`, or sibling scenes. **NEVER** write custom scratch runner or canvas-instrumentation scripts (`build/scratch/instrumented.js`, etc.) -- use ONLY `drive.mjs` / `drive-dom.mjs` and `check-scene.mjs` as documented below.

## Read, in this order (nothing else unless a step sends you)

A. `<Scene>.design.md` in full (`## Tests to run` is your to-do list; the tests file implements it; `## Decisions` are not yours to change, except a line that contradicts a stub `Must get right` line: that is a defect, fix the scene and record it under `## Deviations`), then the stub top block: `sed -n '1,/^## Verbatim/p' <stub>` (`Must get right:` is a field there, with `## Per beat`; the slide prose is not needed), then `<Scene>.js`.
Read each of these once: they stay in context, so do not re-Read the scene, note or stub after an Edit (Edit errors if it failed), and do not re-run a gate (check-scene, ident-lint) that printed PASS unless code changed since. View a contact sheet or shot only for a beat the report flagged.
B. The ONE guide for the stub's `Base class:` / `Component:` (named by `briefs/stage3/INDEX.md`): read its "Commands for this kind of scene" and its rules, skip the rest.
C. `briefs/reference/probe-cookbook.md` (good and bad probes).
D. `briefs/reference/scene-rules.md` in full (for fixes). Unless `Look: later`: `briefs/reference/look-rubric.md`. If probes pass on run 1 and the full check passes, skip `scene-rules.md` and re-reading the `.js` body.

## Tools

| Tool | What it answers |
|---|---|
| `node tools/sim-test/drive-dom.mjs <L0N/Scene> --bundle <b> --inputs` then `--steps=@file.json` | DOM/SVG scene: operate it in a real browser (usage: the cookbook) |
| `node tools/sim-test/run.mjs exec tools/sim-test/drive.mjs <L0N/Scene> --bundle <b> --steps=@file.json` | canvas scene, headless |
| `node tools/sim-test/check-scene.mjs <L0N/Scene> --bundle <b>` | every scene gate (1-3 min; `--no-browser --no-probes` for a quick pass) |
| `node tools/sim-test/shoot.mjs <L0N/Scene> --bundle <b>` | screenshots, contact sheet, real-font text report (steps `beat`, `ctrl`, `tap`, `drag`, `click`/`set`) |
| `node tools/sim-test/sim-layout.mjs <scene.js>` | a DOM/SVG scene's sizes (the HEIGHT to set) |
| `node tools/staged-generation/scene-pass.mjs --bundle <b> --target L0N/<Scene> start verify` / `look "<text>"` | opens your pass in the note / appends a Look log line |
| `node tools/staged-generation/log-stage3.mjs --bundle <b> --target L0N/<Scene> --model .. --what ..` | the close: log bullet + Status |

Never run `shoot --help` or `drive-dom --help` (usage is in the cookbook). Do not hunt for kit source: the paths are in `scene-rules.md` (Files). Think at most ~10 lines per fix; for geometry, event order or layout arithmetic write a 10-line `node -e` probe instead of reasoning (never hand-compute).

## Procedure

1. `scene-pass.mjs ... start verify` (it prints `tests file: ... (exists, N steps | absent)`). Never run any `git` command. It refuses a note whose Status is `done`: that is a different or closed scene, so check the target name in the invocation (a name with a suffix such as `-return` is its own scene), never `--force` it.
2. **Probes.** If `build/scratch/<Bundle>/<Scene>-tests.json` exists (written by build, never run), RUN it: that is the probe run (at most 3 runs in all). It was written without the scene running, so a FAIL may be a wrong probe (selector, expect form) or a wrong design note row: edit only a probe that is wrong (a false FAIL); fix the scene when the scene is wrong. If it does not exist (scene built before this rule, or a resumed bundle), write a minimal one per the cookbook's "Minimal probe template" (at most 5 steps per `## Tests to run` row, each row opens with its own `{"beat":N}`; no layout probes; never store a counter on `sc`). Test behaviour, not labels: change the figure and expect the reading to change; defaults, each dial's extremes and the slide's case, no sweeps. Each mismatch prints `FAIL`, `visible now:` and `closest:` (both drivers). A scene with a `BEAT_STEP_MAP` gets a stage-per-beat check FIRST: all idx equal across beats is the bug (check-scene WARNs it). A row naming a field the scene lacks is wrong: read `sc._s.<field>` only for what the screen cannot show, and prove "still drawn" with `d.count(...)`, not a model field.
3. **Fix** the file or the scene for ALL mismatches in one turn (independent edits side by side), re-run once; at most 3 runs in all. A test the scene cannot pass because the note's expectation is wrong: fix the test and add a line to `## Deviations`. A `Must get right` item that is truly violated: fix the scene. Add each item you cannot test in text to the note as `open: ...`. A stub object the contact sheet or text does not show (an invisible chair, five cards that read as one blob) goes in `open:` AND under `## Requests`; never accept it silently.
4. **Full check:** `check-scene` once when probes pass, and again only after a change to logic or layout. A WARN about what a learner sees or what breaks (overlap, contrast, empty centre, freeze, resume leak, clipped box, `motion:` dead beat, pop, mid-motion text) is fixed or explained in one line under `## Checks explained`; `note:` lines need nothing. Layout of a DOM/SVG scene: `sim-layout` names the HEIGHT. `HANG: ... Stuck in: <function>`: fix that function.
5. **Look** (only if you can view images; skip it when `Look: later`, or when `## Look log` already has 2 rounds):
   `node tools/sim-test/shoot.mjs L0N/<Scene> --bundle <Bundle>` shoots every beat in both themes with a text report and a contact sheet. Follow `look-rubric.md`: report first, the sheet second, single shots only where needed; view them in ONE turn of parallel reads (the sheet, at most 3 flagged shots). Add `--steps` for the run, mid-run, each dial position and the celebration (`--steps` REPLACE the default beats, so include `{"beat":N}` steps you still want; shoot rejects `until`, use `wait`). Fix everything you found in one batch, re-shoot once. Never re-read an image already viewed. **At most 2 shot-taking rounds** (shoot refuses a third; never use `--force` or `--peek` to get a third): round 2 only if round 1 still shows a rubric defect you could not fix or your fixes changed a layout. A clean round 1 ends the look and the scene closes `done` (never `look-pending` for a clean look: a clean scene gets no 3-look pass). A defect left after round 2: `Status: look-pending`, with `open:` and `## Requests`; never start a round 3 or build your own shooter. Log each round with `scene-pass.mjs ... look "round N (<images viewed>): seen - ...; changed - ...; left - ..."` (a verified append under `## Look log`; no Edit anchor needed).
6. **Close.** Re-run `check-scene` if you changed code after step 4. Then ONE Bash call (the `scene-pass.mjs ... look` line, if you logged a round, and this command joined with `&&`):
   `node tools/staged-generation/log-stage3.mjs --bundle <Bundle> --target L0N/<Scene> --model "<name>" --what "<one line>" [--controls ..] [--numbers ..] [--flags ..] [--status look-pending] [--no-log]`. `--controls`: only controls the stub did not name; omit it if none. `Look: later`: first write `build/scratch/<Bundle>/<Scene>-look-steps.json`: shoot steps (`beat`, `ctrl`, `tap`, `drag`, `wait`; DOM `set`, `click`) taken from your probes that reach the run, mid-run, each dial extreme and the celebration, a `name` on each state to shoot. For a mid-run shot, put `wait` on the SAME step as `ctrl`/`click` (e.g. `{"ctrl":["mix",true],"wait":900,"name":"mid-run"}`) - a separate `{"wait":900}` step after `ctrl` captures the already-settled frame.
   Status becomes `done` when `## Look log` has a line, else `look-pending`; add `--status look-pending` for `Look: later`, and when a `left -` or `open:` item needs eyes (`done` means nothing unseen is left). `--what` is what the scene shows only. Limits: `--what` <=150, `--controls` <=50, `--numbers` <=110, `--flags` <=130 chars (the tool refuses longer). Always pass `--no-log` in a parallel run (the invocation says not to edit the log): it prints the exact section to put in your report. Never hand-edit Status or GENERATION-LOG.md.
7. **Report** (the invocation may narrow its shape): the check-scene PASS line; `LOG TEXT:` followed by the exact section when you used `--no-log`; `open:` items; flags for a human. Status `look-pending`: end with `NEXT: 3-look pass in a fresh session` (never look in this one).

## Harness facts

- `shoot`: a beat/ctrl/tap step with no `wait` waits until the canvas stops changing (max `--settle`, default 4000 ms) and prints `settled after Xms`, `ambient motion only` (fine) or `still moving ... busy() is true` (add a `wait`). Each run deletes this scene's old shots first. `ignored?` means a ctrl hit a hidden, disabled or unknown control. Confetti lasts about 1 s: `"wait": 300` catches it.
- check-scene runs the real-browser text report with real fonts; `--no-browser` is for quick loops only.
- A box (tofu) or blank where a special glyph should be in a shot (the rupee sign, a tick, an arrow, a superscript, any non-Latin letter or symbol) is the screenshot browser's missing font, not a scene bug: never swap the glyph for words or CSS drawings, never add a replacement chip, and do not hunt fonts or kit source. If the character comes from `fmtINR`/`fmtNum` or another kit formatter, the source holds a backslash-u escape and there is nothing to check; otherwise, only when a box is visible, check the source holds the real character (a plain `grep` of the file). Log it once under `open:` (never `left -`) as `glyph box: <char>, harness font`.
- A deliberate resume difference: `Resume-ignore: <regex>` on the note, the regex ALONE on its line (a reason after it makes the whole line the regex, which matches nothing); the reason goes under `## Checks explained`.
- Probes: a DOM or SVG scene is driven with `drive-dom.mjs` only (`drive.mjs` reaches no panel and counts against the same budget). A CONTROLS dial on any scene is `{"ctrl":["<id>","v"]}` (`drive-dom.mjs ... --inputs` prints each id). Never delete a `*-runs` or `.rounds` file. A probe still failing at the cap: put the first failing step in `--flags` and `open: probe FAIL <step>`; the look must shoot that state.
- A layout FAIL: read the sim-layout numbers, change one value, re-run. No CSS proofs in your thinking.

## Done means

- [ ] Every row of `## Tests to run` ran (or is an `open:` line); the tests file (build's, edited only where a probe was wrong) is in `build/scratch/`.
- [ ] Full check-scene PASSES; each real WARN fixed or explained in one line.
- [ ] Looked (at most 2 rounds), or honestly `look-pending`; `## Look log` written (empty for `Look: later`).
- [ ] Closed with `log-stage3.mjs`. Nothing outside the write-scope changed.
