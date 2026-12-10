=== FILE: START-HERE.md (part) ===
# START HERE - one staged-generation run

You were given one line like:

    Read START-HERE.md and follow it. Stage: 3. Bundle: work-energy. Target: simulations/L02/RampScene.stub.md.

A target named `...-return.stub.md` (or `-case2`, `-payload`) is a normal scene, a second mount of a helper: not the shorter name. It may also carry `Part:` (multi-part bundles, below), `Source:` (the chapter file), `Helper:` (Stage 3), `Targets:` (Stage 3: several scenes of one lesson in one run, see the brief), `Only:` (a Stage 2 top-up: just the named slides of an existing lesson), `Look:` (Stage 3: `later` = no `shoot` at all (peeks included), close with `Status: look-pending`; the default is `Look: later` when the model cannot view images or is not Claude: it never self-certifies a look) and `Pass:` (Stage 3 only: `build`, `sanity` or `verify`, see the table), `Resume:` (your target's files exist from an earlier run that died: continue it), `Skip:` (a brief item you leave out), `Notes:` (operator directions: rule 11) and `Review: manual` (Stage 3: no tests run, no shoot, no look; your brief says how to close). The bundle is `courses/<Bundle>/`. Do exactly one stage for that target (or each of the listed `Targets:`), report, and stop.

## 2. Rules for every stage

1. Never run any `git` command (not even `git status`, `git log` or `git diff`): the operator commits, and whether a file is committed is not your concern. Do not wonder whether files already on disk are "suspicious" or "stale": see rule 9.
2. Write only inside your brief's write-scope. Anything else you think needs changing goes in the report.
3. The context window is the budget. Spend it on the target, not on reading:
   - Read a doc by section: `node tools/doc-section.mjs <doc> "<heading>"` (`--list` shows headings and sizes). Read a whole doc only when your brief says "in full".
   - Never read a tool's source to learn how it behaves. Tools print their defaults and what they ignored; `<tool> --help` prints its full usage (every step, flag and default) and section 4 below lists the tools. Stage 3 and 3-look: never run `--help`; the brief and `probe-cookbook.md` list the steps. A mistyped flag or step is refused with the fix, never ignored.
   - Run every command from the repo root; never `cd`. `build/` is the repo-root `build/` (scratch in `build/scratch/`), never under `courses/`. Keep what is worth keeping under the bundle: extracted text and crops in `courses/<Bundle>/source/`, one-off helper scripts in `courses/<Bundle>/_work/`; `build/` is disposable.
   - Do not re-read a file you just wrote. Change files with small edits; rewrite a whole file only when most of it changes.
   - Open an image only at the step that says so, and start with the contact sheet.
   - Put decisions in the files your brief names (log, design note), not in long private reasoning: a file can be re-read and reviewed, reasoning cannot.
   - Bound every command's output: pipe anything that may be long through `| head -40` (or use `--no-text`). One 25K-character result is re-sent on every later turn.
   - Make all the edits you know of in ONE turn (independent tool calls side by side), not one edit per turn: every turn re-sends the whole conversation.
4. Every stage ends with its own check passing (your brief names it). FAIL must be fixed. A WARN about what a learner sees or what breaks is fixed or explained in one line in the log or design note; `note:` lines are advisory and need nothing.
5. `GENERATION-LOG.md` is a write-only trail for a human reviewer, written only through `node tools/log.mjs add --bundle <Bundle> --stage <S> --lesson <L> --model "<name>" "<text>"` (never edit or read the file); it is never your state or your source of precedents. Stages 1a, 1b, 2, 4 and the bank stages add their own section at the end, opening with `Model: <name>` (what you are), terse: decisions, flags, deviations. Stage 3 never touches it directly: `log-stage3.mjs` writes it (or prints LOG TEXT for the operator). Nobody reads it to learn what earlier lessons or scenes did, or whether a target is done: the files, the design note's `Status:` and `## Progress` say that. Two exceptions: Stage 1b reads the Stage 1a section for the figures flagged unclear; Stage B1 reads it for source corrections.
6. Numbers you state (counts of slides, figures, scenes) come from a command's output, never from memory.
7. Say what you could not do or verify. Do not stop before the report is written. Do not start the next stage.
8. **Your target's files already exist** (`Resume:` in the invocation, or you find a design note or scene file of your target): they are your own earlier work, from a run that died. The conductor rolls back a killed run's unfinished pass, so what you find was finished, or is a Resume. Do not guess whether they are right, committed or "suspicious". Read the design note and its `## Progress` lines, run the stage's check, and redo only what is not marked done. A stale note (no `## Progress`, or no Layout, Beats, Numbers or Tests to run) with code present: run `ident-lint` and the check, add Progress for what exists, APPEND the missing sections; do not rewrite, do not explore kit source.
9. **Hedging costs the budget.** If you change your mind three times on one question, take the simpler option, write it in the design note under `## Decisions` (or `## Requests` if the stub or slide is at fault) and move on. A stub that contradicts itself or its slide: take the reading closest to the slide's point, one line under `## Requests`.

10. **No web.** Never call a web search or page-fetch tool unless the invocation has `Web: on` (or the operator allows it in an interactive run: `briefs/reference/interactive.md` rule 9); an unverifiable fact is flagged in the log, not searched. Never run anything in `tools/operator/` (one exception: Stages 3-slides and 4 run `tools/operator/slide-shots.mjs`).
11. **Directions.** `Notes: n4,n7`: before designing, print them: `node tools/directions.mjs --bundle <Bundle> n4,n7`. A direction beats the stub, outline or design note; note each conflict in one line (`## Requests`, or the log). Honored: add `--notes n4,n7` to your closing `log.mjs add`, `log-stage3.mjs` or `scene-pass.mjs end` call.

## 3. Report (your last message)

- Model, stage, bundle, target.
- Files written or changed.
- Check results: paste the final PASS/FAIL line of each check.
- Decisions a reviewer should look at, and flags for a human.
- What you could not do or verify.

=== FILE: briefs/reference/scene-rules.md (part) ===
# Scene rules learned the hard way (read once before writing code)

Each rule came from a real incident in an earlier course (93+ scenes, plus a full weak-model run). Rules marked [check] are enforced by `check-scene`; the rest are yours to keep.

## Beats, stages, mounts

- Beat counts come from `scene-info` (the engine's own split), never from memory. [check: beat-check]
- A scene on two slides with different beat counts: `static BEAT_MAPS = { 4: MAP_A, 3: MAP_B }` and `static BEAT_STEP_MAP = MAP_A`, each map built from that slide's own beat list in the stub (check-scene fails a count with no entry). The scene sees only the count, never the slide, so equal counts can share a map only when the stub says `Same beats on all slides: yes`; otherwise the slides get separate scene files. A wrong map fails silently: the scene runs and teaches the wrong beat.
- Every mount is fresh; beat j may be the first beat the scene ever sees (a resumed lesson). SimScene enters stage 0 in `setup()` and then jumps to the beat's stage with no time in between, so a run that `enter(0)` starts is still going when stage j begins.
- Credit a finished run to a token taken at launch, never to the current stage: `this.run = { stage: this.stage, dose }` ... `this.done[this.run.stage] = true`. Delayed actions use `this.after(seconds, fn)` (dropped on a stage change), never `setTimeout`. [check: resume probe]
- A scene never defines `onBeatChange` (SimScene owns it). On a helper subclass, beat-to-state goes through the helper's stage hook (`enter(stage)` or e.g. `_spreadTarget(stage)`), with one stage per beat in `BEAT_STEP_MAP`. [check: FAIL, WARN if all idx equal]
- `enter(stage)` resets what that stage owns. If an earlier stage's run should not survive into this one, stop it here.

## Coming to rest (CONTINUOUS = false is the default)

- SimScene: return true from `busy()` while anything that matters moves (a run, an easing, a scripted sequence). The loop parks 1.5 s after it goes false. A run longer than the 8 s a beat or control grants, with no `busy()`, freezes mid-run with no error (three scenes froze this way). [check: freeze probe]
- `busy()` must go false: a ball placed but not released is neither moving nor settled, so `!settled` kept one scene awake for ever. Use "is moving". [check: freeze "never parks"]
- Every run ends: a time limit, a settled threshold or an exited flag (a marble pinned on a slope, marbles bouncing between posts for ever, pieces drifting off-canvas). [check: freeze]
- CONTINUOUS = true only for motion that never ends, with a one-line reason comment on that line. [check]
- Reserved names: your fields and methods must not reuse base-class internals (`_running`, `_rafId`, `_tick`, `_loop`, `_k`, `stage`, `age`, `clock`, `after`, ...). Use names like `_going`, `_t`, `_spin()`. [check]

## Controls and input

- `CONTROLS` entries are `{ type, id, label, ... }`; `type` is `button | slider | range | select | number | toggle | checkbox | segmented`. `kind:` or any other word draws nothing (an empty control bar): check-scene FAILs it. `select`/`segmented` options are `{ value, label }` or plain strings; with `{ id, label }` every option silently becomes `value="undefined"` (also a FAIL). The scene receives `true` (button), true/false (toggle, checkbox) or a STRING (all the rest).
- A scene whose lesson depends on its CONTROLS sets `static CONTROLS_IN_SIGHT = true`. Without it the host may hide them in a closed tray to keep the scene big.
- A slider's `suffix` is its unit, such as `' g'` or `'%'`. No suffix shows the plain number.
- `isControlHidden(id)` for beat-specific controls (hidden on a setup beat so the learner predicts first), `isControlDisabled(id)` during a run, `getControlValue(id)` for selects and sliders (the host draws each control at this value; SimScene's default returns the last value the host sent, else the control's declared `value`, so override it when the scene starts somewhere else; the host sends sliders, selects, numbers and segmented as STRINGS, so `Number(v)` before arithmetic), `this.requestUiUpdate?.()` after anything that changes the bar. The host highlights the button whose id equals `this.mode` (an OFF/ON dial).
- Start `onControlChange(id, v)` with `if (!this._guard(id)) return;` (SimScene: false for a hidden or disabled control). `_guard`, `super.isControlDisabled` and `super.getControlValue` exist on SimScene only: DomSimulation and SvgScene have none of them, so write the check yourself. Your own `busy()` checks may also drop input during a run. `shoot` prints both cases, so a dropped control is never a mystery.
- A beat that says "try it" is learner-driven: nothing happens until they act, and a pulsing hint chip says what to do. Accept a tap on the thing itself as well as the control-bar button (phones).
- A scene with nothing to touch and nothing running is a slideshow; give the learner something real to do, and log any control you added that the stub did not name.

## Numbers, models, science

- Use the slide's numbers exactly; your own model numbers must be physically sensible and are listed in the design note.
- A comparison decided by noise came out backwards (fridge box beat warm box 8 to 4). Give both sides the same seed (`mulberry32(7)`), choose parameters with a margin, and try several seeds.
- Bookkeeping must add up (mass in = mass out; crossed + turned back = total); a "done" detector fires once (a run was marked done at t = 0).
- Tune for what the learner must see within seconds, then name the simplification in the note (one line at the bottom; see simulation-authoring.md, "Note").
- Draw what is true. If the slide says something false or impossible, leave that detail out and flag it in the log; never fix the slide yourself.
- Name nothing the lesson has not taught yet (the stub's `Not yet taught`).

## Boards, numbers, symbols

- DOM input goes through `simPick()` (drag, tap-tap, keys); never HTML5 drag events. [check: sim-lint html5-dnd]
- Numbers through SimText: Indian grouping for lakh/crore, `\u20b9`, BCE/CE years, stacked fractions (`fracHtml`, `drawMath`).
- No party symbols, State Emblem, national flag (unless the slide is about it), chakras, religious symbols or banknotes: invented neutral symbols and SimIcons.
- Data shapes (number lines, charts, geometry, chance) are SVG (`SvgScene`): lay out for `st.W`, so portrait is its own layout.

## Say and show together (maths first; any subject where it fits)
- The sentence on a beat and the part lit on that beat must match: light what the beat names, dim the rest (dim and line width, no glow), keep ticks and labels readable. Design note: one row per beat: sentence, part lit, part dimmed.
- Tap to light: chips written as the slide's terms or notation light what they name (`tapLight`, kit-parts.md). Any subject. Row in the same view as the figure at 390; the scene draws lit as dim and line width.
- One colour per idea, in text and figure. Put the scene's concept map in the block's `mathColors`; notation in `$...$`; at most 4 meaning colours; never colour alone. Check wrapping at 390.
- A free control comes with 2-4 named cases, and one must fail or break the claim. Name each by what it shows.
- Numbers: a live worked line as written in the book. A rounded value shows the approx sign, never `=`.
- State each result in symbols and plain words; `callout="result"` on payoff beats.
- Proof headings name the move (use the book's terms). Module plan: say if one step should be performed by the figure.

## Focus tags (every course; docs/narration.md 8c)

- Tag each part the stub's `Focus:` line names, and each part the prose cues (`<!-- CUE:focus.<id> -->`), with `data-narr="id"` (kit `SimNarration.js` `na(id)`, `tagEach`). A canvas scene: `narrParts()` returning `{ '<id>': [x, y, w, h] }` in design px for the frame just drawn (docs/narration.md sec 8d); the engine draws the veil. List them in the header comment: `Narration focus ids:`.
- Inert with Focus and narration off: text mode must not change by a pixel. `node tools/focus-lint.mjs --bundle <B> L0N`: no CUE-UNKNOWN.

## Text and legibility

- Labels only: part names, readings, short state chips (about 6 words at most). Never a sentence from the slide.
- Chips in a row: `chipRow(...)` (measured widths), never hand-typed x offsets - fixed offsets overlapped five times in one run.
- Put chips beside or above what they label, never on the evidence ("none inside" once covered the flies it named).
- A live number redrawn every frame reads as overlapping text: hold the shown value and refresh it about once a second.
- Text on an `alpha()` fill has low contrast; use an opaque `mix()` colour. Pop a number by font size, not by scaling the context.
- Plain digits for formulas: `CO2`, `H2O` (the font has no subscript glyphs). Pluralise built labels (`1 rung`, `2 rungs`).
- Phone readability floor: at 390 px viewport, text on a 680 px canvas frame needs >= 26 design px to land >= 11-12 px on screen; check both themes and dark-mode mini-game/arcade buttons before closing.

## Files

- Kit source, no searching needed: `simulations-kit/src/simulations/base/` has `SimulationBase.js` (`animateFor`), `DomSimulation.js` (`render`, `stepIndex`), `CanvasSimulation.js`, `SimUi.js`, `SimControls.js`, `SimMotion.js`, `SimDrawUtils.js`, `SimTheme.js`; `kit/` has `SimScene.js` (`after`, `onBeatChange`), `SimSvg.js` (`repaint`, `after`), `SimText.js`, `SimLook.js`, `SimLookDom.js`. `animateFor`, `after`, `stepIndex`, `repaint()` are methods, not exports: `kit-api --sig` will not find them.
- A scene file exports exactly one thing, its class; constants go in a helper. [check: WARN]
- Scenes extend `SimScene` (canvas) or `DomSimulation` directly; shared behaviour lives in helper functions and classes, not in an intermediate base class. A scene-applied mixin (`withChallenge`, `withBeats`) is allowed.
- No `crypto.*` (undefined over plain HTTP): `Math.random()` or `mulberry32`. [check]
- A backtick or `${` inside a template-literal CSS comment breaks the whole file in the browser; `ident-lint` parses it the way the browser does. [check]
- DOM: guard every `querySelector` (`?.`); give the scene a rest state so nothing animates on load.

=== FILE: briefs/reference/gotchas.md ===
# Gotchas (curated from earlier runs; Stage 3 reads this file)

Each line cost a real run turns. `node tools/staged-generation/gotchas.mjs --scan-root <repos>` lists recurring lines from design notes for a human to add here.

- `withChallenge` has no rounds: the scene owns the deal and the advance; `checkObjective()` returns null until the last round, then `{ ok }` or `{ value, target }`. `solved` latches on the first success (docs/mini-games.md "Rounds").
- A helper subclass never re-assigns `this._s` or fields the helper sets: `Object.assign(this._s, {...})`. Beat-to-state on a subclass goes through the helper's stage hook.
- All `BEAT_STEP_MAP` idx equal with a stage hook present = the hook never fires (check-scene WARNs). Fix the map; it is half of any `onBeatChange` repair.
- Never node-import kit modules (bare specifiers fail): `node tools/sim-test/kit-api.mjs --sig <name>` prints a signature, its return keys and the import line.
- Loops: never `for(;;)` or `while(true)` without a counted bound. A silent hang is the most expensive failure: check tools now print `HANG: ... Stuck in: <function>` after 20 s; fix that function, do not read harness source.
- The check harness fakes `setTimeout`/`setInterval` (a fake clock). A scene's own timeout guard never fires there; drive time with `drive.mjs` (`d.step(sec)`), which also calls `scene.start()`.
- Do not write your own drive harness. A canvas scene: `drive.mjs <scene> --recipe smoke` or `--steps`. A DOM or SVG scene: `drive-dom.mjs --inputs`, then `--steps=@file.json`.
- `shoot` "empty centre" is advisory (it measures a fixed 198-482 px column; a full-width hero trips it). Never add decoration to silence it.
- A DOM scene reports freeze/resume probes as SKIPPED (no frame loop): expected; `drive-dom` is its harness.
- The design note size `note:` is advisory: leave it, never spend a turn trimming it.
- A box (tofu) or blank where a special glyph should be in a shot (the rupee sign, a tick, an arrow, a superscript, any non-Latin letter or symbol) is the screenshot browser's missing font, not a scene bug: never swap the glyph for words or CSS drawings, never add a replacement chip, and do not hunt fonts or kit source. If the character comes from `fmtINR`/`fmtNum` or another kit formatter, the source holds a backslash-u escape and there is nothing to check; otherwise, only when a box is visible, check the source holds the real character (a plain `grep` of the file). Log it once under `open:` (never `left -`) as `glyph box: <char>, harness font`.
- `Kit use:` in the note: one reason per part, no `;` inside a reason.
- Missing `glossary.json` or a slide that needs a wording change is not yours: put it under `## Requests`.
- `setup()` paints once before it returns: initialise every field `paint()`/`render()` reads BEFORE `await super.setup()` and in `enter()`.

=== FILE: docs/look-base.md ===
# Look base

Rules for every look. A look pack adds its style on top and never relaxes these.

## Look packs

A look pack is a folder `packs/look/<id>/`: `CARD.md` (the rules a scene must meet), `SPEC.md` (reference), `SHOWCASE.md` (approved shots). A course picks its look in its manifest, `"look": "<id>"`; absent means the `look` in `profile.json` (default `quill`; `plain` also exists), see `packs/look/README.md`. Engine side (built): `registry/looks.json` lists the looks, `site.json` sets the site default, the course manifest overrides it. Stage 3 bundles already embed this file and the active look card - do not search for or read `profile.json`.

## Rules

1. Text is 14 px or larger, in both themes.
2. Labels and readings have enough contrast in dark AND light. Check every beat in both themes; light hides contrast bugs.
3. Reduced motion shows every end state: no burst, no pop, nothing the learner must wait for.
4. Drawing is deterministic: the same beat and state give the same picture (seeded randomness only).
5. One idea per screen. Several panels at once: tabs or steps (SimFlowDom) in DOM, beats in canvas.
6. The picture shows what the beat says: the thing the paragraph names is visible, highlighted and labelled.
7. Every motion and count is physically possible (one lamp gives one flame).
8. The result reads at a glance: after a run, a big reading, a tick or a verdict chip. Verdict colour never alone.
9. Predict before reveal: the scene holds the answer back until the learner commits.
10. The learner acts on the hero itself where possible (drag the tile, tilt the flask), not on a remote slider.
11. DOM/SVG scenes keep their controls inside the scene; canvas/WebGL keep them outside.

=== FILE: packs/look/quill/CARD.md ===
# Quill look: the card

Briefs quote this card. Holds on top of `docs/look-base.md`. Reference: `SPEC.md`; anchors: `SHOWCASE.md`.

1. A small lit world, not a diagram on paper: setting, floor, one hero. A microscopic or abstract subject may float on a quiet depth field instead of a floor.
2. The hero is the subject, drawn well: at least 1/3 of the width, near the centre. Detail goes to the hero; the setting stays quiet.
3. Shapes are chunky and rounded: flat fill, one cushion shade, one highlight, one darker rim. No hairlines, no gradients on controls.
4. One key light, top-left. Glow only on what emits light or what the beat is about.
5. Dark theme is night, light theme is day: the same world under two lights. If the scene has its own time of day, that wins in both themes.
6. Fredoka for readings and titles, Nunito for the rest. Readings are big.
7. Panels have a rim. Chips and buttons are flat with a solid lip.
8. Character where it belongs: a person with hands on the work, or an animal, when the subject has them. Never force one into a microscopic or abstract scene, and never a face on the evidence.
9. Things arrive with a spring and then rest.
10. Celebrate the find only. A scene never fires confetti. When the learner finds the idea, the scene calls its kit `celebrate()`: the kit shows a small ring and twinkles on the found thing and announces the find; Quill reacts from outside the scene (nod, clap, point, twirl). Once per find. Run and misses never celebrate.

Maths is the exception: flat, graph paper, no texture, no glow.

Thinking components (Q-135a, Q-135c): use the shared stake chip, jar, compass, route map, tool belt, teach-Quill, world lever, break-it card, predict-grid (table/showdown), evidence-board (case/council), skill stamps and museum shelf as built; tokens only, no verdict colours, no XP. See docs/thinking-layer.md.

=== FILE: briefs/stage3-build.md (part) ===
# Stage 3, pass 1 - Build: design note, code, ONE quick check

You are pass 1 of up to 3 fresh agents on this scene: build (you), sanity (only if your quick check fails), verify (tests, check, look, log). You do not test behaviour, run probes, shoot, view scene images or write the log: later passes do. You stop after ONE quick check and hand over through the design note.

Target: one stub, `simulations/L0N/<Scene>.stub.md`. The invocation may add `Helper: <File>.js (not written yet: you write it ...)` or `(exists: import it, do not edit it)`, `Resume:` (your target's files exist: START-HERE rule 8; may name a stale note, see Resume), `Skip: brief item E` (leave out step E of the reading list) and `Targets:` (several stubs of one lesson, owner scenes first: read the docs and guide ONCE, then run the Procedure per scene in order: the owner scene (and its helper) fully handed over first; a decision that holds for the lesson goes in the first note and later notes cite it "as <Scene>"; a scene importing an earlier one reads it via `kit-api.mjs --bundle`; the owner scene writes the shared helper FIRST and small, then runs `ident-lint` on it and a smoke import before scenes 2 and up (smoke import = `node tools/sim-test/drive-dom.mjs <Scene.js> --steps='[{"beat":0}]'`, or `check-scene ... --no-browser --no-probes`): one early check, so a root cause is hit once; draft code in files, not thinking; compute numbers once with a `node -e`; write the first skeleton within 2 turns of the last read).

Output: `simulations/L0N/<Scene>.design.md` (written BEFORE any code), `simulations/L0N/<Scene>.js`, the helper if you are its writer. Write-scope: those, `build/`, scratch and `<Scene>-tests.json` in the repo-root `build/scratch/` (never under `courses/`). Never: block/lesson/question JSON or prose, the stub, another scene, a helper marked "exists", GENERATION-LOG.md. Something looks wrong? One line under `## Requests`.

## Tools (from the repo root; usage with no arguments; never read tool source)
(Note: JS imports use bare `'simulations/base/...'`, while on disk those files live under `simulations-kit/src/simulations/base/...` - prefer `kit-api.mjs` instead of `ls`/`grep` on `simulations/base/`. `scene-pass.mjs` lives in `tools/staged-generation/`, not `tools/sim-test/`.)

| Tool | What it answers |
|---|---|
| `node tools/sim-test/kit-api.mjs <simulations/base/kit/Module.js> \| --bundle <b> \| --sig <name>` | one line per export of a module, this bundle's helpers, or one export with its return keys |
| `node tools/sim-test/ident-lint.mjs <file>` | undefined names, bad imports, clashing members (seconds) |
| `node tools/sim-test/check-scene.mjs <L0N/Scene> --bundle <b> --no-browser --no-probes` | the quick check: every static gate (seconds) |
| `node tools/staged-generation/scene-pass.mjs --bundle <b> --target L0N/<Scene> progress "<text>"` / `end build --check PASS\|FAIL ["<first failing line>"]` | the hand-over lines in the note |

## Procedure

0. **Limits and Resume.** A stub or slide contradiction: START-HERE rule 9. Put `Started: <date -u +%FT%TZ output>` in the note's header, after `Status:` and `Model:` (the template below; tools find it on any line). At 30 minutes without a drafted scene, build the simplest reading and hand over. No code, full strings or deck text in your thinking: decide in at most 10 lines, then Write the file. Decisions go to the note's `## Decisions`, one line each; never re-derive. A sibling scene built in this run is no precedent: do not read its file. **Resume** with a stale note (no `## Progress`, or no Layout, Beats, Numbers or Tests to run): run `ident-lint` and the quick check on the code that exists (no .js yet: write it from the note), add Progress lines for what exists, APPEND the missing sections (old headings: `Model numbers` = Numbers, a beats table without a heading = Beats), then write the tests file and run `end build`; on a resume ONLY (a fresh build never runs `start build`) first run `scene-pass.mjs --bundle <b> --target L0N/<Scene> start build`: it re-stamps `Started:`, sets Status building so the run counts as in flight, and gives the check runs a fresh budget; do not stamp `Started:` by hand on a resume. Do not rewrite the note or code, do not audit kit source.
1. **Design note first, and make it a handover.** Pass 2 and 3 are fresh agents who start from this note, the stub and your code. Write `<Scene>.design.md` before any code, in the shape of `briefs/showcase/EXAMPLE-design-note.md` (about 6 KB; terse):
   ```
   # <Scene> - design note
   Status: building
   Model: <what you are>
   Started: <date -u +%FT%TZ>
   Writes helper: <File>.js            <- only if the invocation says you write it
   Base class: <class> (<why, from the content's shape>)
   Kit use: <Part> use|extend|differ - <reason>[; ...]  OR  none fits (looked at: <guide>, kit-parts.md)
   ## Progress             <- lines are added by scene-pass.mjs, never by hand
   ## Decisions            <- one line each, with the reason; written the moment you decide; never reopened
   ## Layout               <- zones and what sits in them; no pixel coordinates
   ## Beats                <- | beat | shows (the exact visible state) | learner can -> effect | runs / events | enter() resets |
   ## Numbers              <- the numbers the scene shows, each tagged [slide] [stub] or [derived]; work tables out with a 5-line node -e, never by hand
   ## Deviations from the stub   <- every place you built something other than the stub says, and every contradiction with the reading you took
   ## Celebrate / rest / plausible / not shown
   ## Tests to run         <- a HEADING plus a table (not bullets; `end build` refuses a note without it): one row per stub `Must get right` item: | item | step | expect |  (words, not JSON; the steps go in the tests file, step 4). A scene with a `BEAT_STEP_MAP` also gets a `stage per beat` row: | stage per beat | beat 0..N | each beat that must differ reads a different stage (idx not all equal) |. `open:` lines for what needs eyes; `Resume-ignore:` with a reason if a resume difference is deliberate
   ## Look log             <- empty
   ## Checks explained     <- empty
   ## Requests
   ```
   Then `scene-pass.mjs ... progress "design written"`.
2. **Skeleton.** Copy the example your guide names under "Start from" (a complete scene with every hook). Class, statics (`BEAT_STEP_MAP` with one entry per REAL beat, `ARIA_LABEL`, `CONTROLS`), `enter`, a `draw`/`paint` that paints the backdrop and a stage label. Run `ident-lint` on it. If the stub has `Copy-from: <id>`: run `node tools/find-scene.mjs --use <id> --to L0N` first and adapt that copy instead of starting from an example; adapt it to this stub, do not keep its story or art.
3. **Beats.** Each beat's settled frame (no learner input) must show what that beat's text says; two beats with different texts never settle to the same frame. Build the beats one at a time, in place (edit, do not rewrite the file). `ident-lint` after a group of edits, not after every line. No `shoot`, not even `--peek`: the verify pass looks. Coordinates: a few anchors (ZONES, `heroBox`) and offsets; you do not settle geometry by arithmetic. Then `scene-pass.mjs ... progress "code drafted"`.
4. **One quick check, then hand over. Do not iterate.** Run `ident-lint` once and `check-scene ... --no-browser --no-probes` once. Then:
   - if ONLY static `ident-lint` / syntax / missing-import errors failed (no runtime or semantic failure): you may make ONE immediate self-heal edit and re-run `ident-lint` + `check-scene ... --no-browser --no-probes` once.
   - both clean: `scene-pass.mjs ... end build --check PASS`
   - anything else FAIL (or still FAIL after that 1 static self-heal): do NOT iterate further - the sanity pass does. Write its whole to-do first: `scene-pass.mjs ... progress "diagnosis: <EVERY edit sanity must make, incl. the BEAT_STEP_MAP or stage-hook half of a repair>"`, then `end build --check FAIL "<the first failing line>"`. Sanity is a fresh agent that applies exactly that list.
   A WARN is not a FAIL. TESTS FILE, before `end build`: write `build/scratch/<Bundle>/<Scene>-tests.json` (verify RUNS it): the note's `## Tests to run` rows in the shape and limits of `briefs/reference/probe-cookbook.md` ("Minimal probe template"). Beyond it: a beat-less game (stub `Beats: none`) has no `{"beat":N}` rows: one flat list, ignore the rows WARN; DOM second row e.g. `{"beat":2},{"click":"button:has-text(\"Run\")"},{"probe":"sc.checkObjective().ok","expect":true}`; a canvas scene has no `click`/`set` (drive.mjs rejects them; use `ctrl`): `{"beat":2},{"ctrl":["run",true]},{"until":"idle"},{"probe":"sc.checkObjective().ok","expect":true}` or a `{"tap":[x,y]}` step; an action Must-get-right (drag, tap) needs a click or drag step, not only a `sc.testState()` read; scene fields: `sc.stage` (SimScene) or `sc.stepIndex` (DomSimulation, SvgScene: use it wherever an example says `sc.stage`), `sc.checkObjective`, `sc.testState()` (override it to return the plain object of key values the rows need: stage, picked, locked; canvas probes read it as `d.state()`); a probe never stores a counter on `sc`; `expect` is `==`. STRICT: never run it (drive-dom or otherwise); verify does. Then `progress "tests file written (not run)"`. With several targets: after the owner scene, write the other scenes' notes and code, then run `ident-lint` and `check-scene` for ALL of them side by side in ONE turn and record each result with its own `scene-pass.mjs` call (a shared root cause is then found once).
4a. **`Review: manual`** (in the invocation): put `Review: manual` on the note's line after `Started:`. Step 4 as written: the tests file is written, never run. A PASS `end build` then sets `Status: review-pending` (no verify, shoot or look: the operator runs the tests); close with the `log-stage3.mjs ... --status review-pending` line it prints. A FAIL goes to sanity as usual.
5. **Report** (one line per scene, nothing else): `BUILD <Scene>: check-quick PASS|FAIL; requests: N; tests file: written (not run); note simulations/L0N/<Scene>.design.md` (N = lines under the note's `## Requests`, 0 if none).

## Rules that matter most

- Colours from tokens (`c.<key>` on canvas, `var(--sim-*)` in SVG/DOM); never a hex, never a new `--sim-*` token.
- Draw what is true; flag what is not.

## Host facts (so you never read source)

The host calls `setup()`, then `onBeatChange(i, count)`, then `start()`. SimScene enters stage 0 inside `setup()` and switches to beat i's stage (from `BEAT_STEP_MAP`) with no time in between; your per-beat change is `enter(stage)`. Each beat change or control grants 8 s of animation budget; SimScene covers pointer events. The loop parks 1.5 s after `busy()` goes false, and not before the 8 s budget runs out.

## Done means

- [ ] Design note written first, in the template, with Decisions, Beats, Numbers, Deviations and Tests to run filled.
- [ ] Scene drafted; ONE quick check run, recorded with `scene-pass.mjs ... end build`; `build/scratch/<Bundle>/<Scene>-tests.json` written, NOT run.
- [ ] No shoot, no probe run, no log. Nothing outside the write-scope changed.

=== FILE: briefs/reference/kit-parts.md (part) ===
# Kit parts: pattern -> part

Look here before drawing or hand-coding any of these. Each part has a showcase; your guide under `briefs/stage3/` lists the exports of the modules for your kind of scene (`node tools/sim-test/kit-api.mjs <module>` for any other).
Nothing here fits? `none fits (looked at: kit-parts.md)` is a valid answer in the design note.
Check-scene prints a `note` when a scene defines one of these itself.

| You are about to write | Use instead | Module (simulations/base/kit/) | Showcase (examples/simulations/) |
|---|---|---|---|
| word-wrap, fit text in a box, caption strip | wrapText, fitText, captionBar | SimLook.js | LookKitShowcaseScene.js |
| labels that must not overlap, leader lines | placeLabels, leader (clamps to frame) | SimLook.js | LookKitShowcaseScene.js |
| read-only label / status chip (not an active button); >= 14px type floor | pill / chipRow with { variant: 'outline' \| 'tint', tone } (raises < 14px to MIN_PX) | SimLook.js | LookKitShowcaseScene.js |
| subject-matched canvas backdrop (flat/graph/lab/water; depth field only for atomic) | drawBackdrop(ctx, c, style, { setting }) | SimLook.js | LookKitShowcaseScene.js |
| clamp, lerp, mix, inkOn, rr, mulberry32 | import them | SimLook.js | - |
| force / velocity / field arrow with a value | vectorArrow | SimLook.js | PropsShowcaseScene.js |
| drag a point, grab radius, snapping | dragHandle (you draw the handle) | SimDrag.js | PropsShowcaseScene.js |
| cart, block, ramp, pulley, spring balance, ground | propRig + drawCart/drawBlock/drawRamp/drawPulley/drawSpringBalance/drawGround | SimProps.js | PropsShowcaseScene.js |
| energy bars (K, U, heat and sound), total line, tween | drawEnergyBars + barsAt / energyBarsTrack | SimEnergy.js | science/EnergyCastShowcaseScene.js |
| work done pill ("W = 20 J") | drawWorkCounter | SimEnergy.js | science/EnergyCastShowcaseScene.js |
| coil spring (rest, squashed, stretched), wall mount, push-back arrows | drawSpring | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| pendulum, swing arc, level line, marked points | drawPendulum | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| seesaw plank, seats, beam balance pans and coins | drawLeverPlank (geometry from SimRig lever) | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| sack or school bag with hand grips | drawSack | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| stairs, rail, height bracket, ground(x) for feet | drawStairs | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| bar magnet N/S, + / - charge, plain ball or stone | drawMagnet, drawCharge, drawBall | SimApparatus.js | science/EnergyCastShowcaseScene.js |
| number line, ticks, fractions, hops, spans | numberLine (spec) + numberLineCanvas, markerCanvas, hopCanvas, spanCanvas | SimNumberLineSpec.js, SimNumberLineCanvas.js | ShapeKitCanvasShowcaseScene.js |
| bar chart, line trace, axes, second y axis | chartFrame (spec) + axesCanvas, barsCanvas, traceCanvas | SimChartSpec.js, SimChartCanvas.js | ShapeKitCanvasShowcaseScene.js |
| rock layers, fault, cave, grain | drawStrataBlock (endLines, grain, voids, fault) | GeoMap.js | geo/StrataExtrasShowcaseScene.js |
| sort items into bins with live counts | simPick with track: true | SimPick.js | - |
| ask the learner to commit a guess before the reveal | predictGate (chips, verdict, celebrate / oops, keyboard path via a select) | SimPredict.js | maths/CatchUpPredictShowcaseScene.js |
| angle arcs with a live value, right-angle marks, constructions, drag a point on a circle | geomFigure + geomHandles (spec) + geomCanvas (canvas) or geomSvg (SvgScene) | SimGeomSpec.js, SimGeomCanvas.js (canvas); SimGeom.js (SVG) | maths/ArcAngleShowcaseScene.js (canvas); maths/GeomShowcaseScene.js (SVG) |
| area model / algebra tiles with a caption that must match the picture | areaModel (cells, total, caption() derived) + areaGridCanvas | SimGeomSpec.js, SimGeomCanvas.js | maths/AreaTilesShowcaseScene.js |
| maths in a wrapped caption (fractions, powers inside a sentence) | drawMathCaption, drawMathWrapped, wrapMath | SimText.js | maths/AreaTilesShowcaseScene.js |
| repeated random trials, running frequency, a strip of draws | trialRun (seeded) + traceCanvas + trialStripCanvas | SimChanceTrials.js | maths/LongRunFrequencyShowcaseScene.js |
| a timeline strip: eras, dated ticks, event tags, brackets, a now marker | timelineAxis + timelineCanvas | SimTimelineCanvas.js | humanities/HarappanTimelineShowcaseScene.js |
| a plain icon (sun, globe, lamp, eye, cloud, mountain, plane, leaf, seed, flower, cup, glass, ticket, printer, flame, speaker, tyre, crate, test-tube, mushroom, fish, frog, bird, snail, insect ...) | drawIcon / iconSvg | SimIcons.js | humanities/IconSheetScene.js |
| a count that ticks up or rolls (odometer) | countUp / odometer (canvas); countSvg / odometerSvg (SVG, DOM) | SimMorph.js; SimMorphSvg.js | SimMorphShowcaseScene.js; maths/SvgMorphShowcaseScene.js |
| one expression becomes the next ("6 + 4" to "10") | transformTerms / transformTermsSvg; term lists from setTerms, rosterTerms, builderTerms | SimMorph.js, SimMorphSvg.js, SimMorphSpec.js | SimMorphShowcaseScene.js; maths/SvgMorphShowcaseScene.js |
| a shape becomes another shape; a keyword pops; a marker swipe | morphPair + drawMorph, drawKeyword, highlighterSweep; morphPath, keywordSvg, highlighterSvg | SimMorph.js, SimMorphSvg.js | SimMorphShowcaseScene.js; maths/SvgMorphShowcaseScene.js |
| items fly into bins or rings, staggered | flyMany / flyChip / flyTo on the live layer (or lagged on canvas) | SimFlySvg.js; SimAnim.js | maths/SvgMotionShowcaseScene.js; SimAnimShowcaseScene.js |
| spotlight one part, dim the rest, pulse, flash THE answer | spotlight, focusStyle, indicateSvg, flashSvg (SVG); focusTone, indicate, dimOutside, flashAt (canvas) | SimFocusSvg.js; SimFocus.js | maths/SvgMotionShowcaseScene.js; SimFocusShowcaseScene.js |
| a line or ring draws itself, text is written on | drawOnPath, drawOnCircle, writeOnSvg (SVG); drawOn, writeOn (canvas) | SimDrawOnSvg.js; SimDrawOn.js | maths/SvgMotionShowcaseScene.js; SimDrawOnShowcaseScene.js |
| Venn rings, regions, shading, sort items into regions | vennSpec + vennSvg + slots + exprMask + regionSweepSvg (SVG); vennCanvas (canvas) | SimVenn.js, SimVennSpec.js; SimVennCanvas.js | maths/VennShowcaseScene.js; VennCanvasShowcaseScene.js |
| chips written as terms or notation that light parts of the figure (tap to lock, keyboard, phone) | tapLight (DOM, SVG, in the scene); tapLightControl (canvas, host CONTROLS) | TapLight.js | science/TapLightSvgShowcaseScene.js, science/TapLightCanvasShowcaseScene.js, maths/TapLightDomShowcaseScene.js |
| drag into a region that is not a rectangle; items glide home | simPick targetAt, onOver, settle: 'spring', settling | SimPick.js | maths/PickRegionShowcaseScene.js |
| zoom or pan into a part, parallax | withCamera, pushTo, cameraAt, layer (canvas); cameraG, cameraLive, cameraTransform, pointWorld (SVG, DOM) | SimCamera.js; SimCameraSvg.js | SimCameraShowcaseScene.js; maths/SvgCameraShowcaseScene.js |
| name the thing to look at on the figure: a callout with a leader, an underline, a highlighter sweep, a ring (at most 3; the newest is the beat) | annotations({ max }): callout(target, text, { sub, side, at, key }), underline({ x1, x2, y }), highlight(box), ring(target), clear(key); SVG under()/svg()/over(), canvas draw(ctx, c, { layer }); annotateDom(host) for DOM | SimAnnotate.js | data/PeopleToCellsScene.js; data/TableHighlightScene.js |
| axes that build, a line that plots, bars that grow, a callout | axesOn, plotLine, barsOn, drawCallout (canvas); axesOnSvg, plotLineSvg, barsOnSvg, calloutSvg, plotHit (SVG, DOM) | SimPlot.js; SimPlotSvg.js | SimPlotShowcaseScene.js; maths/SvgPlotShowcaseScene.js |
| isometric blocks, exploded view | solidOf, drawSolid, explode (canvas); isoSvg, isoLive, explodeLive, pickFace (SVG, DOM) | SimIso.js; SimIsoSvg.js, SimIsoSpec.js | SimIsoShowcaseScene.js; maths/SvgIsoShowcaseScene.js |
| picture A becomes picture B; a soft contact shadow | stageBridge, contactShadow (canvas); stageBridgeSvg, contactShadowSvg, shadowTone (SVG, DOM) | SimStage.js; SimStageSvg.js, SimStageSpec.js | SimStageShowcaseScene.js; maths/SvgStageShowcaseScene.js |
| limbs, two-bone reach, crank, lever | ik2, limb, muscle, crankSlider, lever (canvas); limbSvg, muscleSvg, leverSvg, crankSvg, trackPoint (SVG, DOM) | SimRig.js; SimRigSvg.js | SimRigShowcaseScene.js; maths/SvgRigShowcaseScene.js |
| the scene demonstrates itself when idle | tour (also on a withClock SVG / DOM scene: it never draws) | SimTour.js | SimTourShowcaseScene.js |
| pan balance | SimBalance | SimBalance.js | maths/BalanceShowcaseScene.js |
| lab glass (beaker, jar, tube, cylinder, flask, round flask, bottle, tumbler, funnel, separating funnel 'pear', dropper; flip for mouth-down) and the liquid in it; straight tubing (condenser, side arm) | glassBox, drawGlass, drawGlassLiquid, drawGlassBand, drawGlassFront, wallsAt, drawGlassPipe, drawGlassPipeFront (canvas) | SimGlass.js | mixtures L01-L09 |
| an atom, nucleus, proton, neutron, electron, shell, ion, shared pair, ball-and-stick molecule (H2, Cl2, O2, N2, HCl, H2O, CO2, sugar); a depth field for a microscopic hero. One material; no faces | drawAtom, atomLayout, drawNucleus, nucleusLayout, drawNucleon, drawElectron, drawSeat, drawShell, shellPoints, drawIon, drawCharge, drawBond, drawSharedPair, drawMolecule, MOLECULES, atomTone, drawBall, drawFocus, drawDepthField (canvas) | SimAtom.js | science/AtomShowcaseScene.js |
| kit paper + course setting behind a legacy CanvasSimulation (replaces its bgDeep fill) | drawKitBackdrop(ctx, this, W, H) | SimLegacy.js | atomic-foundations (50 scenes) |
| the active look's numbers (radius, rim, lip, pop time); never hard-code a look | lookOf() (canvas, SVG markup); --look-* (DOM CSS) | lookProfile.js, looks/quill.js | - |
| a person doing the work | drawFigure | SimFigure.js | FigureShowcaseScene.js |
| a person by role (student, teacher, voter, doctor, farmer, police ...) | figureFor(this, { role, pose, scale }) -> spec; throws on a typo, never a stick person | SimFigure.js | FigureGroupsScene.js |
| a row of people, a class, a queue, rows behind rows | drawFigureRow (wraps, shrinks, glyphs below 44 px; between: a desk) | SimFigure.js | FigureGroupsScene.js, SeatedCycleScene.js |
| a crowd, voters, an audience | drawCrowd (seeded, no face hidden) / crowdLayout (pure) | SimFigure.js | FigureGroupsScene.js |
| a seated person, a chair, a bench, a desk | pose 'sit' + drawChair / drawSeatBench / drawDesk (seat and hand anchors) | SimFigure.js, SimProps.js | SeatedCycleScene.js, humanities/PartyChamberRebuildScene.js |
| a cyclist, a bicycle | pose 'cycle' + bicycleRig / drawBicycle (wheels roll with distance) | SimFigure.js, SimProps.js | SeatedCycleScene.js |
| a cow, goat, sheep, dog, cat, deer, tiger, elephant | drawAnimal({ kind, pose: stand / walk / graze / lie, phase: animalPhase(dist) }) | SimAnimal.js | AnimalSheetScene.js, AnimalFieldScene.js |
| a fish, frog, bird, snail, insect | drawIcon / iconSvg | SimIcons.js | humanities/IconSheetScene.js |
| a field of crop strips (wheat, barley told apart by shape, sugarcane, millet, pulse, rice, idle), soil by kind, a reading tag on a strip, tap a strip, crops growing in; a well with the water line under the ground | farmSpec + farmSvg / drawFarm, farmHit, farmGrow, farmGrowOne (one strip growing, animate: i); tagPlace 'end' / 'outside' (tags clear of the crops) + farmBox; wellSvg / drawWell; tagSvg / drawTag (tone: crop name); cropTone | SimFarm.js | humanities/FarmStripsShowcaseScene.js |
| drawn civic and economy things at scene size, no faces, no money art: polling booth, ballot box, voting machine, parliament, court, office, school, tree, village square, book, open book, newspaper, phone, mike; shop, market stall, tailoring workshop, factory, sewing line (machine-heavy), tailor table (labour-heavy), bank, truck, report with a bar chart, planning office, library, shoe, school shirt; light one part (dim) | drawCivic (canvas), civicSvg (SvgScene), civicHtml (DOM), civicSize, CIVIC_KINDS, CIVIC_PARTS, dayStage, speech | SimCivic.js | humanities/CivicKindsShowcaseScene.js |

## Waves and Motion (canvas)

Waves (SimWave.js, canvas; one model s(d, t) = f(t - d / v) behind every part):

| You are about to write | Use instead | Module (simulations/base/kit/) | Showcase (examples/simulations/) |
|---|---|---|---|
| a vibrating source, piston strokes, one pulse | sineSource, pistonSource, pulseSource, sumSources | SimWave.js | science/WaveCastShowcaseScene.js |
| where the compressions / rarefactions are now, density | waveField (s, rho, rhoLin, regions) | SimWave.js | science/WaveCastShowcaseScene.js |
| air particles in a tube, piston, C/R tags, red particle + range | drawParticleStrip | SimWave.js | science/WaveCastShowcaseScene.js |
| R as readable as C (paper band), region brackets, open tube end, room full of air, slinky fixed end, signal pulses in a wire | swingAmp, drawParticleStrip densityShade/regionBands/clip/fadeEnd, drawRings mask/mark, drawSlinky fixedEnd/markBracket, drawSignalWire style pulse | SimWave.js, SimApparatus.js | science/WaveCastShowcaseScene.js, science/SoundApparatusShowcaseScene.js |
| density-distance graph on green graph paper, lambda, amplitude | drawDensityGraph | SimWave.js | science/WaveCastShowcaseScene.js |
| slinky with a marked turn; rope or string with a marked point | drawSlinky, drawRope | SimWave.js | science/WaveCastShowcaseScene.js |
| rings of particles round a point source, one-direction strip | drawRings | SimWave.js | science/WaveCastShowcaseScene.js |
| sound leaving a source / arriving at a receiver (arcs) | drawSoundArcs (the one style) | SimWave.js | science/WaveCastShowcaseScene.js |
| echo pulse to a wall and back, travel time | outAndBack, drawOutAndBack | SimWave.js | science/WaveCastShowcaseScene.js |
| direction of propagation / particle vibration arrows | drawPropagationArrow, drawVibrationArrow | SimWave.js | science/WaveCastShowcaseScene.js |
| tuning fork (stem, two prongs, swing + ghost), rubber pad | drawTuningFork | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| vacuum bell jar with electric bell, wires, hand pump | drawBellJar | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| long tube with a piston at the left end (rod, T handle) | drawPistonTube | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| loudspeaker (whole or cutaway), microphone (whole or cutaway, desk stand) | drawSpeaker, drawMicrophone | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| cable with an electrical signal trace beside it | drawSignalWire | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| stopwatch with a hand and a readout | drawStopwatch | SimApparatus.js | science/SoundApparatusShowcaseScene.js |
| side-view bus (outside, or cut-away inside with seats, strap bar, standing anchor), car, truck (box/open), scooter with rider anchors | drawBus, drawCar, drawTruck, drawScooter | SimVehicles.js | science/MotionKitShowcaseScene.js |
| canoe with paddle and paddler anchors, rocket with plume or retro jets, balloon rocket on a thread | drawCanoe, drawRocket, drawBalloonOnThread | SimVehicles.js | science/MotionKitShowcaseScene.js |
| straight running track, road, number line or pool lane in metres, O, +/- sides, pins with tags | trackSpec, drawTrack | SimTrack.js | science/MotionKitShowcaseScene.js |
| strobe (ghost copies at equal time steps) with gap brackets; speedometer dial | drawStrobe, drawSpeedometer | SimTrack.js | science/MotionKitShowcaseScene.js |
| velocity, acceleration, force, displacement arrows (fixed tones, a = 0 dot) | drawMotionArrow, ARROW_KINDS | SimTrack.js | science/MotionKitShowcaseScene.js |
| slope triangle A-C-B on a graph; area under a v-t line (split rectangle + triangle) | slopeTriangle, areaUnder | SimPlot.js | science/MotionKitShowcaseScene.js |
| probability or taxonomic tree | treeLayoutSpec, treeSvg | SimTreeSvg.js | maths/ProbTreeShowcaseScene.js |
| 3D SVG paper solids and unfolding nets (cone, cylinder, cuboid, sphere) | coneFor/coneSvg, cylinderFor/cylinderSvg, cuboidNetFor/cuboidFoldSvg | SimSolidsSvg.js | maths/PromotedSolidsShowcaseScene.js |
| rotated incline FBD, rolling rigid bodies, Verlet orbit, torque beam, SVG Lewis dot-to-dash morph | drawFbd, drawRollingBody, orbitStep, drawTorqueBeam, placeArrowLabels; morphBondSvg | SimProps.js, SimForce.js, SimBondingSvg.js | science/PhysicsExtShowcaseScene.js, science/PromotedForceBohrShowcaseScene.js |

## Domain modules (read from briefs/stage3/<guide>.md)

Subject-specific benches and apparatus (Optics, Circuit, Field, Vector, FluidThermo, WaveOptics, ChemLab, ChemStruct, ElectroCell, ChromSpec, PeriodicTable, Pathway, EnergyDiagram, CellDiv, ParticleBox, Biotech, MolBio, Membrane, Genetics, Bioreactor, Space3D/Mol3D/Solids3D, FuncPlot, MappingMatrix, CodeTrace, DataStruct, DataTable, Network, AtmoOcean, Topo, RemoteSensing) live in their dedicated guides listed in `briefs/stage3/INDEX.md` (full flat table: `briefs/reference/kit-parts-domains.md`).
Always open the matching `briefs/stage3/<guide>.md` before opting out: each guide lists BOTH full benches (with opt-out flags like `showFormula: false`) AND lower-level composable primitives (such as `drawOpticalBackdrop`, `drawThinLens`, `drawRaySegment`, `drawArrowObj`) so custom scenes never hand-draw crude shapes in raw Canvas2D.

=== FILE: briefs/showcase/EXAMPLE-design-note.md ===
<!-- EXAMPLE design note, a good shape to copy. Trimmed from a real note (work-energy L05 EscapeRampScene) and reordered to the current template. Pass 1 writes everything above "## Look log"; later passes only append to Progress, add rows to Tests to run results, and fill Look log / Checks explained. Read it for the SHAPE: decisions with reasons, one table row per beat, numbers with where they come from, tests a stranger can run. The set-dressing (backdrop 'dots', a dusk mountain, a burst) is Quill: take yours from your look card (plain: flat paper, no setting, a tick). -->
# EscapeRampScene - design note
Status: building
Model: <the invocation's Model:, else what you are>
Started: 2026-10-08T09:12:40Z
Base class: SimScene (canvas): a truck on a road and a ramp in one dimension, plus a four-row ledger that must stay readable while the truck moves. Geometry, not panels: the ledger is a side card, the evidence is the drawn slope.
Kit use: SimProps drawGround use; SimLook backdrop 'dots' use; no kit part draws a truck or a meter, so both are hand-drawn (looked at: canvas.md, kit-parts.md).

## Progress           <- one line per step, added by scene-pass.mjs
- read done
- design written
- code drafted
- build end: check-quick PASS

## Decisions           <- one line each, written when made; never reopen one
- Account counted in 100 shares, not joules: the only way the length can stay off the screen (shares never convert back to metres).
- Slope fixed at 30 deg and only drawn (arc at the foot, dashed rise marked "half the length"): the stub says the slope is shown, not computed.
- The ledger is its own card on the right, not chips on the road: four rows must be readable while the truck moves.
- Ramp length is a slider control; there is no drag on the bed (the stub's "drag" is met by the slider). Reading taken from the stub's Dials line.
- Verdict chip names the three outcomes in words and never the length that works.
- CONTINUOUS = false: nothing moves while idle except a hint pulse bounded by the beat's age.

## Layout
Backdrop 'dots' behind a dusk mountain. Hero = road + ramp in the left two thirds (road along the bottom, gravel bed a thin band up the 30 deg line, hillside wedge filled so the lower right is not empty). Right card = the account: four rows (arrived / climb / gravel / left) with a meter under each bill, then a full-width account bar; below it a "your dials" card. Chips: "no brakes" top-left, the beat's prompt top-centre, the run's outcome bottom-centre. No pixel coordinates here: the code has them and they go stale after a look round.

## Beats
| beat | shows | learner can -> effect | runs / events | enter() resets |
|---|---|---|---|---|
| 0 | truck on the road, ramp at the set length, four rows empty, angle and rise drawn | set length 10-60 m, set gravel 0-4000 N, Run | Run: 0.7 s along the road, then the climb; four entries post as it goes | nothing; a run in flight finishes and its ledger stays |
| 1 | as beat 0, plus a "climb" chip on the rise and a "gravel" chip on the bed, each on a leader | as beat 0 | as beat 0 | as beat 0 |
| 2 | as beat 0, plus "shortest" at 10 m and "longest" at 60 m marked on the road datum | as beat 0 | as beat 0 | as beat 0 |

## Numbers
Source tags: [slide] from the slide, [derived] worked out here.
- Mass 1200 kg, g = 10 N/kg [derived]. Climb bill 6000 J per metre of ramp (0.5 m of height per metre of ramp) [derived].
- Gravel dial 0-4000 N, step 250, default 1500 [stub]. Gravel bill = F joules per metre.
- Length dial 10-60 m, step 0.5, default 10.0 [stub]; the default is the short ramp beat 1 opens with.
- Account empties at L* = 202500 / (6000 + F): F = 0 -> 33.8 m, F = 1500 -> 27.0 m, F = 4000 -> 20.3 m [derived]. Never printed.
- A run: 0.7 s on the road, then constant deceleration (6000 + F) / 1200 m/s2, 2.2-3.7 s, ending when the account is empty; off the end of a short bed it coasts 0.6 s and fades.

## Deviations from the stub
- Stub: "a ramp-length drag". Built: a slider. The bed follows the slider; no drag on the bed.
- None other.

## Celebrate / rest / plausible / not shown
- Celebrate: a burst at the top of the bed on the run whose account empties within 0.26 m of the top. Never on the other two outcomes.
- Rest: busy() is true only while a run is in flight, while the bed eases to a new length, or during the coast.
- Plausible: a loaded truck decelerating up a 30 deg escape ramp and stopping on it; the bed is loose stone; the two bills are the two resistances the slide names.
- Not shown: joules, mass, g, speed, an adjustable angle, rolling back, a formula for L*, conservation by name.

## Tests to run         <- for the verify pass: one row per stub "Must get right" item; step = what to do, expect = what must be readable or true
| item | step | expect |
|---|---|---|
| two bills, one account | length 27, gravel 1500, Run, wait until idle | climb row and gravel row both non-zero |
| too short stays moving | length 10, gravel 1500, Run, until idle | verdict says still moving; left row non-zero |
| too long stops short | length 45, gravel 1500, Run, until idle | verdict says stopped short |
| exact length empties it | length 27, gravel 1500, Run, until idle | left row is 0 at the top; a celebration fired |
| length is never printed | after any run | visible text has no length in metres except the dial's own value |
| stage per beat | beat 0..N | each beat that must differ reads a different stage (idx not all equal) |
open: truck face legible at the smallest size; the coast past a short bed looks like flight (needs eyes).
Resume-ignore: none.

## Look log           <- one line per look pass; empty until the verify/look passes run

## Checks explained   <- one line per WARN left and why; empty is normal

## Requests
- Stub says "a ramp-length drag"; built a slider (see Deviations). A reviewer may want the drag.

=== FILE: briefs/stage3/canvas.md ===
# Stage 3 guide: canvas scene (SimScene)

For `Base class: SimScene` (or `CanvasSimulation`): a 2D canvas scene with a hero, beats, dials and a celebration.

## Read
- `node tools/doc-section.mjs docs/simulation-authoring.md "3.4 Coming" "4.5 House" "4.6 The look kit"`

## Start from
- Copy `examples/simulations/SceneSkeleton.js` (a complete 3-beat scene: every hook, a slider, a button, a drag, the note, one celebration; its header says what each part is). Do not read `SimScene.js`.
- Look and parts: `examples/simulations/LookKitShowcaseScene.js` (grep it for a technique, do not read it whole), `examples/simulations/ShapeKitCanvasShowcaseScene.js` (number line and chart on canvas), `examples/simulations/maths/ArcAngleShowcaseScene.js` (geometry on canvas).

## Rules
- Extend `SimScene`: fill `enter/update/draw/busy`, `pointerDown/Move/Up(p)` (design-space `p`), `noteRows` with `static NOTE_STAGE = 0` (the note becomes one muted line along the bottom on every beat; never the modal card, which dims the scene: `NOTE_STYLE = 'card'` only for a stage the learner does not touch).
- Skeleton facts: 680x520, `CONTINUOUS = false`, dt clamped, stage fade, `celebrate()`, `after()`.
- Multi-mount & controls: use `static BEAT_MAPS = { [beatCount]: map }` when one scene mounts on slides with different beat counts; call `if (this._guard(id)) return;` at the top of `onControlChange(id, v)`; capture a launch token (`this.run = { stage: this.stage, ... }`) so a late timer never credits the wrong stage.
- Layout & phone text: use `ZONES` (`top`, `bottom`, `left`, `right`, `hero`, `heroWide`) and `heroBox(w, h)` so the hero fills the centre (>= 1/3 width), keep bottom chips above `y = 496`; check `this.portrait` for narrow layouts and opt into `static SHOWN_FONT_FLOOR = 13` when needed (re-checking 390 and 1280 widths).
- `after()` and `busy()` with `CONTINUOUS = false`: `this.after(sec, fn)` only fires while frames advance. If `enter()` schedules a delayed auto-run, include a pending flag (or a negative elapsed timer `t < 0` that ticks up in `update(dt)`) in `busy()` so the frame loop does not park and `drive.mjs` `until:idle` waits for the run to finish.
- `onBeatChange` is owned by SimScene: do not define it. One stage per beat in `BEAT_STEP_MAP`, read in `enter(stage)`.
- Colours from `c.<key>` (`loadColors`) and `mix/alpha/lighten/darken` of them; never a hex, never a new `--sim-*` token.
- Labels only; chips via `chipRow`, beside the evidence, never on it. For read-only labels/readout chips, pass `{ variant: 'outline' | 'tint', tone }` to `pill()` / `chipRow()` (paper or soft tint fill + coloured rim + `c.label` ink; reserve `variant: 'solid'` for active buttons). For chemical formulas on Canvas2D (pills, badges, labels), use Unicode subscript escapes (`H\u2082O`, `O\u2082`, `Fe\u2083O\u2084`) and `\u2192` instead of plain ASCII `H2O` / `->`.
- A DOM overlay is not needed: text goes through `wrapText/fitText/captionBar`, labels through `placeLabels`.
- Match backdrops to the subject via `static SETTING` / `drawBackdrop()` (flat/graph paper for Maths/CS/Commerce/Data, `'lab'` for Physics/Chemistry bench/apparatus, `'water'` for Bio/Cell, flat for Geo, `'casefile'` for notebooks, explicit `'sky'` only if genuinely outdoor; reserve `drawDepthField` strictly for atomic/molecular beats). Use a full-stage hero layout with no redundant top title banner pill or inner double-box frame; set `static CONTROLS_IN_SIGHT = true` whenever `CONTROLS` is non-empty, and populate each beat's settled cold-start state in `enter(stage)`.
- Keep a strict `>= 14 px` typography floor everywhere on canvas: main labels/chips `15-18 px` (`>= 18-20 px` in `this.portrait`), key display readouts `22-26 px+` Fredoka (`display: true`) so text stays legible on 390 px phones.
- For `mini-game@1` scenes (`SimScene` with `withChallenge`), visibly show each round's target/goal (and read `node tools/doc-section.mjs docs/mini-games.md "Rounds"`). Whenever host `CONTROLS` sit below the canvas, keep canvas height compact (`static HEIGHT = 390` to `410`) or limit host controls to 1 short row so the `Check` button stays above the fold on `1280x800` desktop (`y <= 800`, verified by `slide-shots.mjs`).

## Motion recipes (canvas)
Before hand-rolling a tween, a spring, a stagger or a camera move, take the row. You own the clock (scene age); pass progress 0..1; `busy()` is true until the motion lands; `dur()` is 0 under `reducedMotion()`. Each module has a showcase in `examples/simulations/`.

| The beat needs | Call (module in simulations/base/kit/) | Example |
|---|---|---|
| timing curves, springs, stagger, a pop-in, a cue sheet | `ease`, `spring`, `springTrack`, `lagged`, `laggedP`, `pop`, `burst`, `keys`, `cues` (SimAnim) | SimAnimShowcaseScene |
| a shape becomes another, a number counts or rolls, an expression becomes another, a keyword pops | `morphPair` + `drawMorph`, `countUp`, `odometer`, `transformTerms`, `drawKeyword`, `highlighterSweep` (SimMorph; term lists from `setTerms` / `rosterTerms` / `builderTerms` in SimMorphSpec) | SimMorphShowcaseScene |
| show one part, dim the rest, pulse, flash THE answer, numbered badges | `focusTone`, `indicate`, `flashAt`, `outlineSweep`, `dimOutside`, `numberBadge`, `legendChips` (SimFocus) | SimFocusShowcaseScene |
| a line or ring draws itself, text is written on | `drawOn`, `writeOn`, `withReveal` (SimDrawOn) | SimDrawOnShowcaseScene |
| zoom or pan into a part, parallax layers | `withCamera`, `pushTo`, `cameraAt`, `layer` (SimCamera; SVG twin: `cameraG` (SimCameraSvg)) | SimCameraShowcaseScene |
| axes that build, a line that plots, bars that grow, a data callout | `plotFrame`, `axesOn`, `plotLine`, `barsOn`, `drawCallout` (SimPlot; SVG twin: `axesOnSvg`, `plotLineSvg` (SimPlotSvg)) | SimPlotShowcaseScene |
| isometric blocks, an exploded view | `camera`, `solidOf`, `drawSolid`, `explode` (SimIso; SVG twin: `isoSvg` (SimIsoSvg)) | SimIsoShowcaseScene |
| picture A becomes picture B (window grow bridge); a soft contact shadow | `stageBridge`, `contactShadow` (SimStage; SVG twin: `stageBridgeSvg` (SimStageSvg)) | SimStageShowcaseScene |
| limbs, two-bone reach, crank, lever | `ik2`, `limb`, `muscle`, `crankSlider`, `lever` (SimRig; SVG twin: `limbSvg`, `leverSvg` (SimRigSvg)) | SimRigShowcaseScene |
| the scene demonstrates itself when idle, one model drives picture and readout | `tour` (SimTour) | SimTourShowcaseScene |
| Chips of terms that light parts of the figure | `tapLightControl` in CONTROLS + `tapLight` (TapLight), `CONTROLS_IN_SIGHT = true` | TapLightCanvasShowcaseScene |
| Venn rings, regions, shading sweep | `vennSpec`, `vennCanvas`, `regionSweepCanvas` (SimVennCanvas) | VennCanvasShowcaseScene |

Name the recipe you used on the `Kit use:` line.

## Commands for this kind of scene
- Operate headless: `node tools/sim-test/run.mjs exec tools/sim-test/drive.mjs L0N/<Scene> --bundle <Bundle> --recipe smoke` (or `--steps`). It sets dials the way the host does.
- Check: `check-scene` runs the freeze and resume probes for a canvas scene.
- Look: `shoot` takes canvas coordinates for `tap` and `drag`.

## Kit API (from kit-api, copied in)
```text
# simulations/base/kit/SimScene.js
  class SimScene extends CanvasSimulation
    .static WIDTH = W
    .static HEIGHT = H
    .static DRAGGABLE = false
    .static CONTINUOUS = false
    .static HIDPI = true
    .static NOTE_STAGE = -1
    .static NOTE_STYLE = 'line'
    .static NOTE_TITLE = ''
    .static COLOR_MAP = COLOR_TOKEN_MAP
    .setup()
    .destroy()
    .get stage()
    .get age()
    .get clock()
    .onBeatChange(beatIndex, beatCount)
    .after(seconds, fn)
    .isControlHidden()
    .isControlDisabled()
    .getControlValue(id)
    .onControlChange()
    .celebrate(x, y, n = 32)
    .oops(x, y)
    .shake(px = 8)
    .flash(k = 1)
    .floatText(text, x, y, o = {})
    .enter()
    .update()
    .busy()
    .draw()
    .noteRows()
    .pointerDown()
    .pointerMove()
    .pointerUp()

# simulations/base/kit/SimLook.js
  W = 680
  H = 520
  ZONES = { top: { x: 16, y: 12, w: 648, h: 56 }, left: { x: 16, y: 80, w: 170, h: 360 }, hero: { x: 198, y: 80, w: 284, h: 360 }, right: { x: 494, y: 80, w: 170, h: 360 }, bottom: { x: 16, y: 452, w: 648, h: 56 }, heroWide: { x: 16, y: 80, w: 648, h: 360 }, }  - Named rects in the 680x520 design space. top/bottom are chip bands, left/right hold reading cards, hero holds the one big object (42% of ...
  heroBox(w, h, o = {})  - Centre a hero drawn in its own w x h units in ZONES.hero: returns { x, y, w, h, cx, cy, s }.
  SETTLE_MS = 1500  - A CONTINUOUS = false scene keeps its loop open while something that matters is still moving (a run, a scripted sequence, an easing ball),...
  keepAwake(scene, moving)
  COLOR_TOKEN_MAP = { bgDeep, bgSurface, raised, label, labelMuted, stroke, accent, good, bad, warning, shape, track, gold, glass, water, flame, waste, s1, s2, s3, s4, s5, s6, s7, s8, s1ink, s2ink, s3ink, s4ink, s5ink, s6ink, s7ink, s8ink, fontBody, fontDisplay }
  loadColors(container, map = COLOR_TOKEN_MAP)
  parseColor(col)
  mix(c1, c2, t)  - Linear mix of two resolved colours, t = 0 gives c1.
  alpha(col, k)
  lighten(col, t)
  darken(col, t)  - Toward black by t (0..1): the flat two-tone cushion shade.
  luma(col)
  contrast(a, b)  - WCAG contrast ratio of two resolved colours (1..21).
  inkOn(c, bg)
  hslOf(col)  - Hue (degrees), saturation and lightness (0..1) of a resolved colour.
  hsl(h, s, l, a = 1)
  font(c, weight, px, display = false)
  mulberry32(seed)  - Seeded random in [0, 1): the same seed draws the same scene every mount.
  clamp(v, lo, hi)
  clamp01(u)
  lerp(a, b, t)
  outBack(t)
  outElastic(t)  - Springy overshoot that settles: for a hero landing or a badge slam.
  inOutSine(t)
  rr(ctx, x, y, w, h, r)
  stadium(ctx, x, y, w, h)  - Full-stadium path from arcs (chip lifts and gloss: shapes, not containers).
  ellipse(ctx, x, y, rx, ry, rot = 0)
  blob(ctx, x, y, rx, ry, n, wob, phase)
  sparkle(ctx, x, y, r, col)  - Four-point twinkle, filled.
  star(ctx, x, y, r, n = 5, inner = 0.5, rot = -Math.PI / 2)  - Rounded n-point star path (fill it yourself).
  MIN_PX = 14  - Smallest type size any kit helper draws (px). Smaller requests are raised to this.
  chipSize(ctx, c, text, size = 15, display = false)  - Unscaled chip size for text at font size `size` (the box pill() draws).
  pill(ctx, c, text, x, y, o = {})  - o: { variant: 'solid'|'outline'|'tint', tone, bg, ink, size, align, display, icon }; use 'outline'/'tint' for read-only labels.
  popAt(age, at)
  chipRow(ctx, c, items, x, y, o = {})  - items & o accept variant: 'solid'|'outline'|'tint' and tone.
  chipColumn(ctx, c, items, x, y, o = {})  - Chips stacked top to bottom, chained by measured height.
  leader(ctx, x1, y1, x2, y2, col, a = 1, t = 0, o = {})
  vectorArrow(ctx, c, x, y, o = {})
  wrapLines(ctx, text, maxW, o = {})
  wrapText(ctx, text, x, y, maxW, o = {})  - Draw wrapped text with the ctx's CURRENT font and fillStyle; (x, y) is the top-left of the block for every align.
  fitText(ctx, c, text, x, y, maxW, maxH, o = {})
  captionBar(ctx, c, text, x, y, o = {})
  placeLabels(items, o = {})  - Collision-free label placement.
  speechBubble(ctx, c, text, x, y, tx, ty, o = {})
  setFrame(w, h)
  frameOf(ctx)
  drawBackdrop(ctx, c, style = 'dots', o = {})  - Full-canvas backdrop from theme tokens: the deep base plus a faint pattern.
  drawDepth(ctx, c, o = {})
  drawFloor(ctx, c, y, o = {})
  drawSunbeam(ctx, c, x0, x1, bx0, bx1, yTop, yBot, k = 1)  - A sunbeam is literal light, so it earns a soft gradient (house style 4.5).
  drawSpotlight(ctx, c, x, y, r, k = 1)  - A pool of light on the hero (literal light: a lamp on the stage).
  drawVignette(ctx, c, k = 1)  - Light falling off toward the frame edges (literal light).
  drawMotes(ctx, c, t, rect, o = {})
  drawTwinkles(ctx, c, t, rect, o = {})  - Twinkling four-point sparkles scattered in a rect, in the series colours.
  drawShadow(ctx, c, x, y, rx, ry = rx * 0.22, k = 1)  - Flat contact shadow under anything standing (an ellipse, no blur).
  drawShelf(ctx, c, x0, x1, y, o = {})  - A thin shelf with a cushion shade and a highlight strip.
  drawBench(ctx, c, x0, x1, y, o = {})
  drawCard(ctx, c, x, y, w, h, a = 1, o = {})  - Panel card: 5px lift, flat surface fill, and an optional coloured header stripe.
  drawMeter(ctx, c, x, y, w, h, v, o = {})
  drawBadge(ctx, c, kind, x, y, r, col)  - A round state badge: 'check' | 'cross' | 'star' | 'dot', flat fill with a lift.
  drawReadout(ctx, c, x, y, w, rows, o = {})
  drawFace(ctx, x, y, r, o = {})
  drawNoteCard(ctx, c, o)  - A centred note card (what the model leaves out).
  drawNoteLine(ctx, c, o)
  class Burst  - Celebration effects on one list: shockwave rings and gravity-free twin...
    .get alive()
    .fire(x, y, colors, n = 24, spread = 1)
    .ring(x, y, col, r = 90, max = 0.55, lw = 6)
    .twinkle(x, y, colors, n = 8, r = 60)
    .update(dt)
    .draw(ctx)

# simulations/base/kit/SimDrag.js
  dragHandle(o)  - SimDrag - the grab-and-drag plumbing every draggable canvas scene re-writes: a generous hit radius, a grab offset (the handle does not ju...

# simulations/base/SimDrawUtils.js
  SimDraw = { MIN_PX, clamp, clamp01, lerp, mix, inkOn, rr, mulberry32, _spriteCache, shade, withAlpha, getSprite, drawGlow, drawPanel, drawLabel, drawArrow, drawMembrane, drawTrail, drawMolecule, drawPulse }
```

Also for canvas scenes: `simulations/base/kit/SimLookDom.js` (note line, burst: the find on a DOM overlay), `simulations/base/kit/SimIcons.js` (icons), `simulations/base/kit/SimText.js` (numbers, Indian grouping, maths in a caption), `simulations/base/kit/SimPredict.js` (predict gate). People: `people.md`. Apparatus: `props.md`. Canvas renderers of the maths shapes: `SimNumberLineCanvas.js`, `SimChartCanvas.js`, `SimGeomCanvas.js`, `SimTimelineCanvas.js`, `SimChanceTrials.js`: `node tools/sim-test/kit-api.mjs simulations/base/kit/<Module>.js`.

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimLook use - <why>` plus any part from `briefs/reference/kit-parts.md` you drew with. `none fits (looked at: kit-parts.md)` is a valid answer.

=== SECTION: docs/simulation-authoring.md :: "3.4 Coming" "4.5 House" ===
### 3.4 Coming to rest: `static CONTINUOUS = false` is the default; every scene must live by it

Rich profile (`docs/visual-profiles.md`): ambient `CONTINUOUS = true` is allowed without a reason.

**Policy: `static CONTINUOUS = false` is the default for every base class** (`CanvasSimulation`, `WebGLSimulation`, `DomSimulation`): the frame loop parks once nothing is animating (battery and CPU on low-end devices, HLD #18). Set `static CONTINUOUS = true` only when the motion IS the content and never ends - a pulse that runs forever once revealed, orbiting electrons, a jiggling particle crowd, a final beat that loops - and give the reason in a one-line comment (`examples/simulations/HarappanRegionMapScene.js`, `WaterMoleculeScene.js`). `ParticleSimulation` and `PhysicsSimulation` declare `true` themselves (never-settling motion). An older scene that assumed an always-running loop must declare `true` or follow the rules below (`node tools/sim-test/audit-continuous.mjs <dir>` classifies which).

**How a `false` scene stays alive.** The loop runs while an animation budget is unexpired and parks when it runs out. `onBeatChange` and `onControlChange` each grant `DEFAULT_TRANSITION_MS` (8 s) automatically - but only if the scene defines them. So:
- **Implement `onBeatChange(i, count)`** (called right after `setup()` and on every beat change) for beat-driven state; without it a `false` canvas scene draws one frame and parks for good. (`SimScene` owns it already: use `enter(stage)`.)
- **Call `this.animateFor(ms)` yourself for anything the hooks don't cover:** pointer/drag handlers (pointer events grant nothing), your own timers and dwell chains, and any run, easing or scripted sequence longer than 8 s (pass its real duration). A run that outlives the budget freezes mid-way with no error - the classic bug here.
- **Every run and motion must end** (a time limit, a settled threshold, an exited flag); a ball bouncing forever or pieces drifting off-canvas keep the budget alive or freeze at a random moment. Idle decoration (a bobbing hint chip) may freeze.
- If you gate a timer on `dt >= 0`, clamp it first: `const d = Math.max(0, Math.min(dt, 0.05))` - the first frame can pass a negative `dt`.
- **Never name your own fields or methods after the base classes' internals** - it breaks parking/starting silently, and it has bitten new scenes repeatedly. Reserved: `_running _rafId _lastTs _hasStarted _animateUntil _dwellTimerId _visibilityHandler _intersectionObserver _themeHandler _canvas _ctx _loop _onVisibilityChange animateFor start stop step pause resume startDwellTimer clearDwellTimer`; also `_tick` unless the scene extends `CanvasSimulation` directly. Use `_autoRun`, `_walkStarted`, `_spin()` and the like.

**A `DomSimulation` using CSS transitions (#3.3) usually has no rAF loop at all**; if it defines its own `_tick`, the same rules apply. `tools/sim-test` checks the contract (a state change must wake the loop; a `false` scene must park); a scene that parks too early is a visible bug with no error signal.

## 4.5 House style: flat vector, not rendered 3D

This is the `lite` profile. A `rich` course or scene relaxes 3.4, 4.5 and parts of 4.7: `docs/visual-profiles.md`.

The whole corpus should look like one hand drew it. Five rules.

**Flat fills by default.** One solid colour per shape. No `createRadialGradient` or `createLinearGradient` on a surface fill. These read as flat vector objects, not lit 3D forms.

**Two-tone shading is the only substitute for a gradient.** For a shadow side, take one darker version of the same hue with a hard edge, never a blend. Use `SimDraw.shade(color, amt)` so it works off the resolved token and stays right in both themes.

**Gradients, glow and `shadowBlur` are earned.** Reserve them for something that literally is light or energy: a glowing membrane, a spark, sunlight falling off. If you cannot name the physical light source, it is decoration - make it flat. `tools/sim-test/flatness.mjs` counts gradients and `shadowBlur` against draw calls and will tell you.

**Shape vocabulary is small on purpose.** Circle, ellipse, stadium, rounded rectangle, low-control-point blob. A figurative character built from these is in scope (that is what Quill is). Representational realism is not - see the note above `## 0`.

**Stay on the scales.**

| | Use |
| --- | --- |
| corner radius | 6-8 px small, 9-11 px medium, or a full stadium |
| line width | at most 4 distinct values in one scene |
| font | `var(--sim-font)`, `var(--sim-font-display)` for a display number - never a hardcoded stack |
| colour | a `--sim-*` token, never a hex at the draw call |

`flatness.mjs` flags all four (advisory, not a gate).

**Colour tokens, in preference order.** A generic role (`--sim-shape`, `--sim-label`, `--sim-track`, `--sim-membrane` ...); for N things told apart `--sim-series-1` through `--sim-series-8` explicitly. Never `--sim-<scene>-<thing>`: `sim-theme.css` is closed, an undeclared token paints its fallback hex in both themes. The engine rescues invented names by last word (`--sim-boat-fill` -> `--sim-shape`), but that is many-to-one (`--sim-red-box` and `--sim-blue-box` come out the same colour): do not rely on it.

=== SECTION: briefs/reference/probe-cookbook.md :: "Minimal probe template" ===
## Minimal probe template (build writes it, verify runs it)

`build/scratch/<Bundle>/<Scene>-tests.json`: the rows of `## Tests to run` as ONE flat JSON array (not nested arrays, not `{"rows":...}`): a row starts at each `{"beat":N}` step, at most 5 steps per row. A canvas (`SimScene`) scene ignores `{"beat":N}` for the beat it is already on, so a second row on the same beat re-sends nothing: change beat, or `set`/`click` to reset. A `DomSimulation` re-runs `onStep` on every `{"beat":N}`. Object-valued probes: `{"probe":"sc.checkObjective().ok","expect":true}`. `until` works in `drive`, not in `shoot --steps`. No probe over 120 chars. No layout/width/overlap probe (sim-layout and check-scene do those). Scene fields: only `sc.stage` / `sc.checkObjective`. Sup text reads as `x2` in textContent. Click an SVG hit region by its `[data-region]` element, a button by `button:has-text("Run")`. Selectors come from `--inputs`, so build guesses only ids it wrote itself.

```
[{"beat":0},{"probe":"sc.stage","expect":0},
 {"beat":2},{"set":["#len",1.2]},{"click":"button:has-text(\"Run\")"},{"until":"idle"},
 {"expect":["#f","/85\\.7 N/"]},
 {"beat":3},{"click":"[data-region=\"gate\"]"},{"expect":"x2"}]
```

| Check | Form |
|---|---|
| text anywhere in the scene | `{"expect":"Force on the block"}` |
| text inside one element, regex | `{"expect":["#f","/85\\.7 N/"]}` (regex only here and in a bare `"/re/"`) |
| value compare (`==`) | `{"probe":"sc.stage","expect":2}` |
| empty string | `{"probe":"...","expect":""}` |
| must not be readable | add `"not":true` |

=== BUNDLE INFO ===
bundle stage3-build-canvas, sha256 65dc3873f0512bf0. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/reference/scene-rules.md (part: -"Narrated courses" -"People") (10239 chars)
- briefs/reference/gotchas.md (2858 chars)
- docs/look-base.md (1717 chars)
- packs/look/quill/CARD.md (1869 chars)
- briefs/stage3-build.md (part: -"Read, in this order") (11197 chars)
- briefs/reference/kit-parts.md (part: -"SVG and DOM parts") (17555 chars)
- briefs/showcase/EXAMPLE-design-note.md (5876 chars)
- briefs/stage3/canvas.md (14191 chars)
- docs/simulation-authoring.md :: "3.4 Coming" "4.5 House" (5210 chars)
- briefs/reference/probe-cookbook.md :: "Minimal probe template" (1572 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
