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

=== FILE: briefs/stage1a-source-scan.md ===
# Stage 1a - Source scan: write FIGURES.md

Target: the source file in the invocation's `Source:` (a textbook chapter PDF, or an author's slides, notes, PPTX or DOCX: Procedure step 1). Output: `courses/<Bundle>/FIGURES.md` and the first section of `courses/<Bundle>/GENERATION-LOG.md`.

Why this is its own stage: it wants a model that reads images well. Stage 1b (the outline) may run on a model that cannot see images at all, and it never opens the source's pictures. Everything a later stage needs from a figure must be in FIGURES.md, in words, when you stop.

## Read

1. `AGENTS.md` rule 8 (FIGURES.md / GENERATION-LOG.md), if your harness has not already loaded AGENTS.md.
2. `node tools/doc-section.mjs docs/generation-playbook.md "1. Read the source"` and `"Keep a running generation log"`.
3. `examples/FIGURES.md` (shape; its Used by lines show the Stage 1b backfill - yours say `TBD`).

## Write-scope

`courses/<Bundle>/FIGURES.md`, `courses/<Bundle>/GENERATION-LOG.md`, anything under `build/`, and a draft subject pack (Subject pack, below). Nothing else: no OUTLINE.md, no lessons/, blocks/, questions/, modules/, simulations/.

## Procedure

1. Text first: if `pdftotext` works, convert the chapter (`pdftotext -layout <pdf> courses/<Bundle>/source/<stem>.txt`) and read it end to end. Then rasterize: `tools/rasterize-pdf.sh <pdf>`. Other source kinds: playbook step 1, "Source kinds". A slide deck's label for a figure is `Slide N` when the slide prints none.
2. View every page that has a figure, diagram, graph, table or photo. One page at a time: view it, write its FIGURES.md entries at once, then move on. Do not collect many pages in context and describe them later, and do not re-open a page you have described except to crop a detail.
3. An entry per load-bearing figure (a later slide's content could depend on it), in exactly this form:
   ```
   ## <source's own label, e.g. Fig. 3.1> (p.<page>) - <short description>
   - Used by: TBD
   - Inspected: rasterized + viewed directly | caption/text only
   - Description: layout, geometry, labelled parts, axes/ticks, curve shape, the ORDER
     of labelled points along a curve or axis (say which comes first and next), data
     shown. Enough that a reader who never sees the image can design from it.
   - Numbers/values (if a worked example or data figure): the source's own numbers,
     for question design only.
   ```
   A source without page numbers: `(Section N)` or `(slide N)` in place of `(p.<page>)`.
   Two entries with the same label (two "Portrait" boxes): the page number tells them apart; keep it.
   Geography: a photo of a real place or event also gets `- Real photo: <place, event>; source/licence candidate: <e.g. Wikimedia Commons search term> | none found` (Stage 1b then chooses image vs scene). Maps: note whether India's border is shown (scenes redraw it only from the Survey of India layer).
4. No text-extraction tool at all (you read pages only as images): FIGURES.md also carries the load-bearing facts, numbers and definitions from those pages - Stage 1b has no other way to get them.
5. Log with `node tools/log.mjs add --bundle <Bundle> --stage "1a - Source scan" --model "<name>" "<text>"` (heading and `Model:` line): pages viewed vs text-only, figures you found unclear (they still get an entry saying what is unclear). Terse.
6. Check: `node tools/staged-generation/figures-lint.mjs <Bundle> --stage 1a` until PASS. Quote its counts in the report.

## Scope rules (Stage 1b cannot check your reading against the image - a mistake here spreads silently)

`bundle.json` `"sourceOwned": true` (the author's own material): the author's definitions, terms and short captions may be quoted where their wording should be kept; mark each `[author's wording]`. Material the author took from others (a published figure, a dataset) is not owned: its entry adds `- Credit: <author, year, title, table or figure, licence>`.

- Describe what the figure SHOWS. Short on-figure labels ("Fulcrum", "F1") may be quoted; captions, definitions and body prose may not - your own words.
- Do not restate the chapter's derivations or worked solutions (Stage 1b reads the text). Record a worked example's numbers only when a figure carries them.
- Do not solve exercises, fill blank table cells, or add formulas the source does not print. Anything you computed or inferred is tagged `[derived]`.
- A "textbook error" flag drives design downstream. Raise one only after enlarging the region (`tools/crop-page.sh <pdf> <page> <x%> <y%> <w%> <h%>`), and write it as `- Flag (unverified - needs human check): what you see (positions/values quoted) vs what the text says`. If your reading of the layout could be the cause, say so.

## Subject pack (non-school audience only; school: skip)

The prompt names no `Subject pack:` (from `bundle.json` `subjectPack`, else a `packs/subject/<slug of subject>/` folder), or names one whose CARD.md is missing: write `packs/subject/<id>/CARD.md` (id: the named pack, else the slug of `subject`) from the source, in the template of `packs/subject/README.md`, with `Status: DRAFT` on its second line. Then stop after the Done items below and ask the operator, in the report, to review the card before Stage 1b. A pack that exists, or a subject with no field conventions worth a card (say why in the log): nothing to draft.

## Done means

- [ ] FIGURES.md exists (even if it says "no load-bearing figures in this chapter") and figures-lint PASSES with `--stage 1a`.
- [ ] Every figure page was viewed; every entry says `Used by: TBD`.
- [ ] GENERATION-LOG.md has the `## Stage 1a - Source scan` section with its `Model:` line.

Report (START-HERE.md section 3) plus: number of entries and flags (from figures-lint), pages viewed vs text-only, figures you found unclear.

=== SECTION: docs/generation-playbook.md :: "1. Read the source" "Keep a running generation log" ===
## 1. Read the source, don't transcribe it

Read the chapter end to end. Identify the core concept, the textbook's own worked examples/numbers (for question design, not lesson prose - see `docs/copyright-and-sourcing.md`), and misconceptions a POE prediction step could surface.

**Source kinds.** The source may be a textbook chapter or the author's own material; the steps are the same.
- PDF (textbook, exported slides, typeset notes): as below.
- PPTX, ODP, DOCX: convert to PDF first (`soffice --headless --convert-to pdf --outdir build/source <file>` if LibreOffice is installed; else ask the operator for a PDF export), then as below. Speaker notes are source text: export them too (a notes-page PDF) or log that they were not read. One slide = one page; `(p.N)` is the slide number.
- Markdown or plain-text notes: read them directly, no rasterizing; open each image file they embed or link and describe it in `FIGURES.md` like a figure.
- Several files (slides plus notes plus a reading): list each in the log; FIGURES.md labels name the file (`week-2-slides, slide 12`).
- `bundle.json` `"sourceOwned": true` marks the author's own material: see `docs/copyright-and-sourcing.md` for what that allows.

**If the source is a PDF, don't trust plain-text extraction to have captured its figures.** Conversion keeps a caption ("Fig 6.1: ...") but drops the figure itself. Minor loss for prose-heavy chapters; a real comprehension gap for geometry, where a diagram often carries information the prose never restates - "find the shaded area" can be unrecoverable from text alone.

**OCR does not fix this** - OCR recovers characters from broken text layers; a figure was never text to begin with.

The fix: rasterize and look directly, no OCR - `tools/rasterize-pdf.sh chapter.pdf` (optional args: dpi, first-page, last-page). Output goes to `build/rasterized-pdf/chapter/page-N.png`; check there first, it may already exist from an earlier pass. If your model can view images, View() the pages with figures you need. Log which pages you inspected vs. relied on text alone for (see above), and - REQUIRED every time, not just when something seems load-bearing - write what you saw to `courses/<bundle>/FIGURES.md` (format and rationale: `AGENTS.md` rule 8, worked example: `examples/FIGURES.md`), even if that just means the file says "no load-bearing figures." This is the only pass with eyes on the image; a later pass (or, in staged generation, a later stage's fresh session) works from that note instead of reopening the page. If no text-extraction tool is available at all (no `pdftotext`, no PDF-reading library) and you're reading every page purely by viewing the rasterization, `FIGURES.md`'s job broadens to cover load-bearing facts/numbers from those pages too, not just diagrams - everything a later pass would otherwise need vision to recover.

If you genuinely can't view images, fall back to caption + surrounding prose. If a load-bearing figure's layout still isn't clear from either, say so explicitly rather than inventing plausible geometry (see `docs/copyright-and-sourcing.md` - any diagram you do produce must be original, never a reproduction).

**Running this step and step 2 as separate agent runs, possibly on different models:** see `docs/staged-generation.md`'s Stage 1a/Stage 1b split. A model that's genuinely strong at reading a page image is not necessarily the model you'd trust with module-level pedagogy design, and vice versa - the two steps below don't have to run on the same model just because they're numbered consecutively here.

## Keep a running generation log

Start `courses/<bundle>/GENERATION-LOG.md` before step 1, update it through every step - not written after the fact. Not published content (no `blockRef`, no `ai-draft` status). Its only reader is a human reviewer or a follow-up agent trying to work out what you actually did.

Keep it terse - scannable decision points, not prose:
- **Source handling**: PDF pages actually visually inspected (rasterized + viewed, step 1) vs. text-conversion alone. Any figure you couldn't confidently interpret.
- **Simulation vs. image exceptions**: slides that skipped a simulation, and why.
- **Anything flagged rather than guessed**: an unclear figure, an ambiguous sequencing call, an uncovered content type.

See `examples/GENERATION-LOG.md` for the shape - one-line entries, not a report.

=== FILE: examples/FIGURES.md ===
# Figures - meristematic-tissue (illustrative)

Not published content - nothing in `blocks/`/`lessons/` references this file, and it isn't subject to the `ai-draft`/`human-approved` status rule. Written once, during Stage 1a (or playbook step 1) while a figure is actually being viewed, so a later stage/pass never needs to reopen the rasterized page - see `AGENTS.md` rule 8. This example is illustrative (the real `blk-example-*.json` files in this folder don't actually have a matching set of figures); match its *shape* and level of detail, not its specific content.

The `Used by:` lines below are shown already filled in, as they'd look once Stage 1b (a separate pass, possibly a different model) has assigned slides - Stage 1a itself leaves each one as `TBD`, since no slide exists yet at that point.

## Fig 3.1 (p.4) - Longitudinal section of a root tip

- Used by: L01 s03
- Inspected: rasterized + viewed directly
- Description: a vertical cross-section, root cap at the bottom (dome-shaped, darker
  shading), meristematic zone directly above it as a narrow band of small
  densely-packed cells, elongation zone above that with visibly longer/looser
  cells, maturation zone at the top where root hairs project outward from the
  surface. Four zones stacked bottom-to-top, no side-by-side elements.
- Numbers/values: none (purely structural diagram, no measurements labeled).

## Fig 3.3 (p.6) - Rate of cell division vs. distance from root tip

- Used by: L01 s05
- Inspected: rasterized + viewed directly
- Description: a line graph, x-axis "distance from root tip (mm)" 0-10, y-axis
  "relative rate of cell division" 0-100%. Curve peaks near x=1-2mm (~90%), falls
  sharply to near 0% by x=5mm, flat afterward - this is the meristematic zone's
  location relative to the tip, load-bearing for the s05 predict/explain pair.
- Numbers/values: peak ~90% at 1-2mm, drops below 10% by x=5mm - used for the s05
  question's plausible-distractor ranges, not restated verbatim in lesson prose.

=== BUNDLE INFO ===
bundle stage1a, sha256 2b23b94b0fbbc061. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (12805 chars)
- briefs/stage1a-source-scan.md (5795 chars)
- docs/generation-playbook.md :: "1. Read the source" "Keep a running generation log" (4388 chars)
- examples/FIGURES.md (2002 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
