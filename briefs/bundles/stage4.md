=== FILE: START-HERE.md ===
# START HERE - one staged-generation run

You were given one line like:

    Read START-HERE.md and follow it. Stage: 3. Bundle: work-energy. Target: simulations/L02/RampScene.stub.md.

A target named `...-return.stub.md` (or `-case2`, `-payload`) is a normal scene, a second mount of a helper: not the shorter name. It may also carry `Part:` (multi-part bundles, below), `Source:` (the chapter file), `Helper:` (Stage 3), `Targets:` (Stage 3: several scenes of one lesson in one run, see the brief), `Only:` (a Stage 2 top-up: just the named slides of an existing lesson), `Look:` (Stage 3: `later` = no `shoot` at all (peeks included), close with `Status: look-pending`; the default is `Look: later` when the model cannot view images or is not Claude: it never self-certifies a look) and `Pass:` (Stage 3 only: `build`, `sanity` or `verify`, see the table), `Resume:` (your target's files exist from an earlier run that died: continue it), `Skip:` (a brief item you leave out), `Notes:` (operator directions: rule 11) and `Review: manual` (Stage 3: no tests run, no shoot, no look; your brief says how to close). The bundle is `courses/<Bundle>/`. Do exactly one stage for that target (or each of the listed `Targets:`), report, and stop.

## 0. Multi-part bundles

A big course (several books or volumes) is one bundle split into parts: `courses/<Bundle>/parts/<NN>/` holds that part's own `OUTLINE.md` and `FIGURES.md`. Its lessons are coded `L<NN>-<module>-<lesson>` (e.g. `L03-07-01`; files `les-03-07-01.json`, `blocks/L03-07-01/`, `simulations/L03-07-01/`) and its modules are `modules/mod-<NN>-*.json`. Blocks, questions, lessons, simulations (including `simulations/shared/`) and GENERATION-LOG.md stay bundle-wide, so scenes and helpers are shared across parts. Rule: wherever a brief says `courses/<Bundle>/OUTLINE.md` or `FIGURES.md`, read and write `courses/<Bundle>/parts/<NN>/OUTLINE.md` / `FIGURES.md` instead, where `<NN>` is the `Part:` field or the first segment of the lesson code. `lesson-check` finds the right outline from the lesson code by itself; `outline-lint` and `figures-lint` take `--part <NN>`. A bundle with no `parts/` folder is a plain one-chapter bundle and none of this applies.

## 1. Open your brief

| Stage | Brief | Job |
|---|---|---|
| 1a | `briefs/stage1a-source-scan.md` | read the chapter source, write FIGURES.md |
| 1b | `briefs/stage1b-outline.md` | design the lessons, write OUTLINE.md |
| 2 | `briefs/stage2-lesson.md` | one lesson: blocks, questions, lesson file, scene stubs |
| 3 | `Pass: build` -> `briefs/stage3-build.md`; `Pass: sanity` -> `briefs/stage3-sanity.md`; `Pass: verify` -> `briefs/stage3-verify.md`; no `Pass:` -> `briefs/stage3-simulation.md` | one scene in up to 3 short passes (build; sanity only if build's quick check failed; verify), or in one run |
| 3-look | `briefs/stage3-look.md` | review one built scene in screenshots (needs image viewing); a pass that fixes nothing closes `done`, at most 3 |
| 3-slides | `briefs/stage3-slides.md` | once per lesson, after all its scenes are `done`: judge every WHOLE slide in the real app (desktop + phone, light + dark) |
| N | `briefs/stageN-narration.md` | narrated courses only, after 3-slides: one lesson's teacher script, scene cues and focus tags, opening pictures (`Audio: build` to voice it) |
| 4 | `briefs/stage4-module.md` | module file, validate the whole chapter, record each lesson's 3-slides result |
| R | `briefs/stageR-critique.md` | critique one lesson: files review notes only (`Check: facts / pedagogy / answers`) |
| 5 | `briefs/stage5-showcase.md` | after approval: Discover card text and screenshot targets (`showcase.json`, `intro.md`) |
| B1 / B2 / B3 | `briefs/bank1-plan.md`, `bank2-questions.md`, `bank3-assemble.md` | question bank track |
| B2-verify | `briefs/bank2-verify.md` | bank track: re-solve one written batch blind, fix wrong keys/values/units, mark it (`tools/blind-solve.mjs`); B3 waits for it |
| B4 | `briefs/bank4-check.md` | bank track, after B3: spot check 20 items; a wrong key reopens its topic for B2-verify. B5 is the operator's script (`bank-close.mjs`). COMPLETE is not the end: run bank-close; never approve.mjs on a bank |
| Banks, several at once | `docs/antigravity-swarm-banks.md` | Antigravity `/swarm`: one worker per module (owner types `/swarm`); not cheaper, about 3x faster |

**Bundled invocation:** if your invocation names a file under `briefs/bundles/`, that one file already holds this START-HERE, your brief (the section `=== FILE: briefs/<brief>.md ===`) and every kit doc the brief tells you to read: use it, and skip each "read X" for a file listed in its `=== BUNDLE INFO ===` footer (read course files, run tools, view images as the brief says).

Read your brief in full now. It names everything else you read, and when. Read nothing else unless a step sends you there. Stages 1-2 only: if `courses/<Bundle>/COURSE-BRIEF.md` exists, read it too (course-specific story, cast and style that add to the brief). Stage 3 takes these from the stub.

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

## 4. Tools (run from the repo root; run one with no arguments for its usage)

These serve every stage. Each brief lists the tools only its stage uses (Stage 3 and 3-look: the scene tools and the kit guides under `briefs/stage3/`).

| Tool | What it answers |
|---|---|
| `node tools/doc-section.mjs <doc> "<heading>"` | one section of a doc |
| `tools/rasterize-pdf.sh <pdf> [dpi]`, `tools/crop-page.sh <pdf> <page> <x%> <y%> <w%> <h%>` | page images; a region enlarged |
| `node tools/staged-generation/figures-lint.mjs <bundle> [--part NN] [--stage 1a]` | FIGURES.md format and counts |
| `node tools/staged-generation/add-renderer.mjs <bundle> <name@major>` / `--list` | add a ready-made renderer from the kit library (renderers/) and bind it |
| `node tools/staged-generation/renderer-lint.mjs <bundle>` | course-local renderers: bindings, folder, rules, validate() |
| `node tools/staged-generation/outline-lint.mjs <bundle> [--part NN] [--backfill]` | OUTLINE.md format, per-lesson counts; fills FIGURES.md Used by |
| `node tools/staged-generation/lesson-check.mjs <bundle> <L0N> [--fix-verbatim]` | one lesson: validate, stubs, scene paths, verbatim copies |
| `node tools/staged-generation/question-mix.mjs <bundle>` | question types and where the correct mcq options sit |
| `node tools/sim-test/scene-info.mjs <L0N/Scene> --bundle <b>` | what to build: attaching slides, REAL beat counts, beat texts |
| `node tools/narration-lint.mjs --bundle <b> <L0N> [--all]` | a narration script before audio: every beat scripted, no talking past the screen, cue ids exist, waits well formed |
| `node validators/validate.mjs <file...>` | JSON structure |
| `node validators/bank-lint.mjs --bundle <b> [--ids a,b] [--against <dir>]` | bank quality: FAIL broken guided builds and empty units; WARN key skew, long sentences, off-source words, textbook refs, plan vs list, repeats of another bank (`--against` or BANK-NOTES `Avoid:`) |
| `node tools/find-source.mjs "<term>" [--bundle B]` | does the source say it? (offline fact check; bounded output) |
| `node tools/find-scene.mjs "<what it shows>"` | a verified scene of another bundle to reuse (Stage 2/3 only) |
| `node tools/staged-generation/quota.mjs` | how much of the plan limit is used (`--probe`, `--watch -- <cmd>`, `--statusline claude`, `--agy-hook on`) |

## Quota keys (for the teacher)

Run `node tools/operator/harness-setup.mjs --harness <h>` (claude-code, opencode or antigravity): it writes the permission file and prints the key setup.

=== FILE: briefs/stage4-module.md ===
# Stage 4 - Module file and whole-chapter validation

Target: the whole chapter; every lesson and scene is done. Output: `courses/<Bundle>/modules/<Bundle>.json`, validation clean, a log section.

With `Part: NN` (START-HERE.md section 0) the target is that part only: one module file per module the part's `OUTLINE.md` names in its lessons' `- Module:` lines (one module if it has none), written as `modules/mod-NN-MM.json` (MM = the module number in the lesson codes), each listing its lessons in order. Validate and lesson-check just that part's lessons (`L<NN>-*`). The part is done when any `modules/mod-NN-*.json` exists.

## Read

1. `node tools/doc-section.mjs docs/generation-playbook.md "6. Write the module" "7. Validate"`.
2. `examples/example-module.json` (shape). `OUTLINE.md`'s `## Lesson list` (order).

## Write-scope

`modules/<Bundle>.json`, GENERATION-LOG.md, `build/` (slide-shots writes there). Other files only to fix a validator error, and no content changes beyond that fix.

## Procedure

1. Write the module: `"type": "module"` (bare word, never `module@1`), `curriculumAlignment`, `pedagogicalProfile.themeTags`, the full ordered `lessons` list. Take the look from the OUTLINE header's `Look: <id>` (no Look line: `bundle.json` `look`, else `profile.json` `look`, else `quill`). Not `quill`: write it as `"look"`, and for `plain` also `"gamification": false`. `quill`: leave `"look"` out (the learner's own look then applies). Never set `"lessonMode"` for plain (it is classic only).
2. If OUTLINE.md marks an entry check for the module, write `entryCheck` (docs/thinking-layer.md "Module check and arms"); omit it otherwise.
3. Validate everything: `node validators/validate.mjs courses/<Bundle>/lessons/*.json courses/<Bundle>/questions/*/*.json courses/<Bundle>/modules/*.json` and `node tools/staged-generation/lesson-check.mjs <Bundle> <L0N>` for each lesson, then `node tools/staged-generation/module-check.mjs <Bundle>` (with a part: `--part NN`; the --commit check: module file present and valid, every lessonRef resolves, every lesson listed). Fix every error. A `TODO dp:` line is not an error: log it as the next run.
4. `node tools/staged-generation/question-mix.mjs <Bundle>`: if the bundle's correct-option positions are skewed (a WARN), rebalance by reordering `options[]` (the `correctOptionId` follows the option, so no other edit; check no explanation names an option by position).
5. Read the lesson sequence once end to end (lesson titles and slide prose files in order) for a forward reference, or a slide with neither scene nor image that the log does not justify. The validator catches neither.
6. Whole slides (the end-to-end read in the real app): per lesson `node tools/operator/slide-shots.mjs --bundle <Bundle> --lesson les-0N --themes light | grep -E '^(FAIL|PASS)' | head -20` (text only; open no image). Keep its last `PASS|FAIL: ...` line and the grouped FAIL lines. A FAIL means that lesson's `briefs/stage3-slides.md` review is missing or its fixes are not in yet: do not fix it here; list it for the operator. `next.mjs` does not offer Stage 4 while a lesson's latest 3-slides log entry is a FAIL; it prints the fix step instead.
7. Log with `node tools/log.mjs add --bundle <Bundle> --stage "4 - Module" --model "<name>" "<text>"` (heading and `Model:` line): what the end-to-end read found, and one `3-slides: L0N PASS|FAIL <n>/<m> shots; <top defects>` line per lesson.

Do not run the export (playbook step 8); the operator does that with `node tools/staged-generation/next.mjs --run-export <dir>`.

Report (START-HERE.md section 3) plus: validator results, anything the end-to-end read flagged, and the `3-slides:` lines.

=== SECTION: docs/generation-playbook.md :: "6. Write the module" "7. Validate" ===
## 6. Write the module file

`modules/<bundle>.json` - ties the chapter's lessons together, per `examples/example-module.json`'s shape. In particular `type: "module"`, never `"module@1"` (`AGENTS.md` hard rule 1) - a typo'd type validates clean at the lesson/block/question level while making the bundle invisible wherever the app assembles content from modules.

Optional course map (plain look's module page): per `lessons[]` entry `question` {en} (the question the lesson answers), `misconception` {en} (the usual mistake and its fix, one or two sentences; shown after "Common mistake:"), `keyNumbers` [{ `value`: "13.2", `label`: {en} }] (1-3 through-line figures); module-level `keyNumbersLabel` {en} heads the figures column (say "illustrative" when they are).

## 7. Validate everything

```
for f in courses/<bundle>/lessons/*.json courses/<bundle>/questions/*/*.json courses/<bundle>/modules/*.json; do
  node validators/validate.mjs "$f"
done
```
Fix every error. Don't drop the `modules/*.json` glob - it's the only check on `moduleId`/`lessons`, and a typo'd `type` makes that file misclassify as "unknown" instead of failing with the specific error.

The validator only checks structure - it can't catch a forward-referenced idea or a run of slides with no simulation/image. Re-read the finished sequence once for both before calling the batch done.

=== FILE: examples/example-module.json ===
{
  "id": "tissues-in-action",
  "moduleId": "tissues-in-action",
  "type": "module",
  "authorId": "<your-bundle-name>",
  "title": {
    "en": "Tissues in Action"
  },
  "curriculumAlignment": "core",
  "pedagogicalProfile": {
    "themeTags": [
      "meristematic-tissue"
    ]
  },
  "lessons": [
    {
      "lessonRef": "lessons/les-01.json",
      "title": {
        "en": "Why doesn't adding more identical cells solve every problem?"
      }
    }
  ]
}

=== BUNDLE INFO ===
bundle stage4, sha256 6e3624f3308d2f51. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (12805 chars)
- briefs/stage4-module.md (3690 chars)
- docs/generation-playbook.md :: "6. Write the module" "7. Validate" (1363 chars)
- examples/example-module.json (464 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
