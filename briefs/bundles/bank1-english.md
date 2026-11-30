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

=== FILE: briefs/bank1-plan.md ===
# Stage B1 - Question bank plan: write BANK-PLAN.md

Target: one bank for the bundle. Source: the invocation's `Source:` (one or more chapters). Output: `courses/<Bundle>/BANK-PLAN.md` (plus FIGURES.md and GENERATION-LOG.md if no earlier pass wrote them). The bank track is independent of the lesson track: never write lessons/, blocks/ or simulations/. If the bundle has lessons, the bank is also its practice pool: read OUTLINE.md's lesson list and plan topics in lesson order, so every lesson gets questions.

## Read

0. `courses/<Bundle>/BANK-NOTES.md` if it exists (the operator's module facts, playbook section 2.0): copy it under `## Bank notes` near the top of BANK-PLAN.md (drop its `#` title; its `## Notes` becomes `### Notes`). Its size, olympiad count, sources and notes override the defaults below.
1. `AGENTS.md` (skip if your harness already loaded it), then `docs/question-bank-generation.md` in full.
2. English / language-arts: that doc's section 9 IN FULL before planning; it replaces the type pool and changes what topicId means. Maths: its section 10 IN FULL (type mix, item shape, never-list).
3. `courses/<Bundle>/FIGURES.md` if it exists: reuse it, do not re-inspect the source. If it does not exist, do the doc's Source step yourself (rasterize, view figure pages one at a time, write FIGURES.md in the format of `briefs/stage1a-source-scan.md`).
4. Bundle with lessons: the current `lessons/*.json` and their blocks (not OUTLINE.md where they differ: lessons are polished later), `questions/L*/`, `questions/test/` and the source corrections in GENERATION-LOG.md.

## Write-scope

`BANK-PLAN.md`, `FIGURES.md` and `GENERATION-LOG.md` (only when you did the source inspection), `source/*.txt` (made by pdftotext only), `build/`. No question JSON, no explanations, no bank index, no questions/bank/, explanations/bank/ or banks/ directories yet.

## Procedure (the doc's Plan step only)

0. Source text: the files BANK-NOTES names, else `source/`. A PDF without a `.txt`: `pdftotext -layout <pdf> source/<name>.txt` (bank-lint and blind-solve read `source/*.txt`). Compare two formula-heavy pages of the .txt with the PDF page images (`tools/rasterize-pdf.sh`): powers, fractions, roots, set and arrow symbols get lost (`4^n + 3` -> `4n + 3`). Under `## Source notes` in BANK-PLAN.md write each broken form with the right one and its page, plus the source corrections GENERATION-LOG.md records (items follow the corrections). Writers take formulas from these notes, never from broken text.
1. List every source chapter feeding the bank; the floor/spread rules apply per topic across all of them.
2. Quantity first. Bundle with lessons: 7-8 items per lesson (min 6), topics in lesson order, every lesson covered, never fewer topics than lessons. The per-topic floor (6) is a floor, not a target; every topic at exactly 6 is a bank-lint WARN. Then one coverage matrix (topic x type counts x difficulty counts) before any question line: floor >= 6 per topic, spread >= 3 types per topic, no type over ~40% of the bank (maths: numeric <= 45%, mcq <= 40%, section 10.1), olympiad tier: a maths or science (physics, chemistry, biology) bundle with lessons plans exactly 5 `olympiad` lines per module, each `test` (doc section 2); social science, English and other subjects plan none; no lessons: only where a topic warrants it. Matrix layout (bank-lint reads it; write it once): `| topic | lesson | mcq-single@2 | numeric-value@1 | ... | easy | medium | hard | olympiad | total |`, one row per topic, no total row; a `plan-matrix` WARN `<type> m/l` = m in the matrix, l in the Question list. `comprehension-set@1` is not in the matrix (step 3). The spread never forces an unsuitable type: fewer types beats a forced one (say so in the report). `numeric-value@1` only where the chapter itself computes something (a formula, a rate, a reading off its own table or graph); never arithmetic dressed in a topic ("percent of N", "9 months / 3") in a chapter that teaches no calculation.
3. Any `comprehension-set@1`: a separate `## Comprehension sets` list sized by distinct passages/extracts/sources that give real depth (section 8), each with its sub-items' type and weight committed now (e.g. `mcq-single@2 x3 (1 mark each), semantic-descriptive@1 x2 (2 marks each)`) and what each sub-item asks. English: section 9's minimums. Each entry still gets its own Question list line, and uses that line's id (the file name, e.g. `- q-bank-074 - <topicId> - medium - 4 marks`), never a separate `cs-001`: one id per set. Before you log, run `node validators/bank-lint.mjs --bundle <Bundle> --plan` and fix every FAIL (cs-id-mismatch, cs-id-unparsed, bank-notes-missing); the B1 stage check runs it too. Plan the question, never its answer: no keys, values or table answers anywhere in BANK-PLAN.md (B2-verify reads it), except the Key spread of step 4a.
4. `## Question list`, one line per planned question, exactly `- <id> - <type> - <topicId> - <difficulty> - <practice>` (e.g. `- q-bank-014 - mcq-single@2 - photosynthesis-inputs - medium - daily`; practice = daily | weekly | test, doc section 5.1: hard, comprehension-set, sequence-order proofs and math-workspace weekly; semantic-descriptive in a practice bank test), optionally followed by ONE indented line `  intent: <what it asks, assumptions>` (never the answer). One topic's questions contiguous (Stage B2 batches by topic run). Matches the matrix type for type: count each type in the list and correct the matrix before you finish; no extra tables restating its totals.
4a. End BANK-PLAN.md with `## Writer targets (B2 only)` (B2-verify never reads it): `Fresh numbers:` the number sets lesson questions already use on each numeric topic, so bank items pick others; `Key spread:` one indented line per `assertion-reason@1` and `statement-judgment@1` id, `  <id> AR <a|b|c|d>` / `  <id> SJ <pattern, e.g. FTFT>`, keys spread over a-d and patterns varied per batch (a first statement false in some). These targets stopped `ar-key-skew` and `sj-*` WARNs at first pass. A salvaged item: its intent line says `salvage: <path of the old file>`.
5. Maths: no `equation-input@1`; no fraction, surd or pi answer on `numeric-value@1` (plan it as mcq); no encoded answers (sum of coordinates, p + q, find k); `math-workspace@1` only `weekly`/`test`, and at least one `math-workspace@1` weekly item per procedure lesson (a lesson that teaches a method: solve, factorise, simplify; PM default 2026-11-19, overridable).
6. Bundle with lessons (practice pool, short daily walks): about 60% easy, 30% medium, at most ~10% hard (at most one per lesson), plus the olympiad tier of step 2 (maths/science: 5, tagged `test`, outside these shares; other subjects none); `semantic-descriptive@1` at most ~10% of questions, counting sub-items; `comprehension-set@1` at most one per 3 lessons, and every set listed is one B2 must build (plan only sets the chapter has a passage or table for), objective sub-items only (numeric/mcq), table at most 5 columns, no column that gives an answer away. Each planned line's `intent:` line fixes every assumption the answer needs (g, ignore air or friction, rounding).
7. Log: `node tools/log.mjs add --bundle <Bundle> --stage "B1 - Bank plan" --model "<name>" "<text>"` (writes the `## Stage B1 - Bank plan` heading and `Model:` line; next.mjs refuses Stage B2 without it). Write BANK-PLAN.md by hand, never with a script.

Report (START-HERE.md section 3) plus: per-lesson and per-topic counts (flag any lesson under 6 and any topic just at the floor), the type distribution (flag any type over ~40%; maths: numeric over 45%, mcq over 40%), the daily/weekly/test counts, the olympiad tier (5 ids and the idea each stretches, or none for this subject), the Comprehension sets list (flag "one per topic" sizing or a single repeated sub-item type), and anything too terse for a B2 agent working from one line. English banks: all five `writing-*` genres present, and the Reading/Writing/Grammar/Literature counts against section 9.

=== FILE: AGENTS.md (part) ===
# Agent Instructions - CoAuthor Content Repo

Content-only repo: JSON lesson/question data (plus, occasionally, a course-exclusive simulation scene) for the CoAuthor e-learning platform. No application code here - the rendering engine lives elsewhere and isn't needed for this work. Work only inside this directory tree.

## What this repo is for

Author lesson slides and question banks for CBSE classes 9-12 as JSON, following the conventions below. A separate app renders whatever you commit here - match its data contract exactly. A repo whose `profile.json` sets an `audience` other than `school` follows `packs/audience/<id>/CARD.md`, which overrides this file.

## Big jobs (several parts, fix rounds, an audit)
Read `docs/orchestration.md` first (lead only). One unattended session, never several. Thin lead, workers on briefs, `tools/gates.mjs` with a baseline, `tools/scope-guard.mjs` around every build, a reviewer before fixes, one independent audit (pass: no S1, at most 2 S2). Templates: `briefs/orchestration/`.

## Hard rules

0. Never use web search or page-fetch tools unless the invocation has `Web: on`. Everything you need is in the source and this kit; a fact you cannot verify from the source goes in the log as a flag. Never run anything in `tools/operator/`.
4. Never copy textbook text verbatim - synthesize (see `docs/copyright-and-sourcing.md`; a source marked `"sourceOwned": true` in `bundle.json` is the author's own and may be closely paraphrased, as that doc says). Diagrams must be original or CC-licensed.
9. Every numeric segment in a filename/id is zero-padded to 2 digits: `L01`, `s01`, `les-01`, `L02S03` - never `L1`, `s1`, `les-1`, `L2S3`. Prevents sort/lookup breakage past 9.
13. `difficulty` is `easy|medium|hard|olympiad`. A `hard`/`olympiad` question **requires** a real step-by-step `explanationSlide` - `explanation` alone fails validation (`docs/question-bank-generation.md` #4). With `Web: on` in the invocation, `olympiad` questions may use web search to calibrate against real competition problems - never to copy from (rule 4 applies to web sources too); without it, calibrate from the source and `docs/`.
=== FILE: docs/question-bank-generation.md (part) ===
# Playbook: Chapter Source -> Published Question Bank

Procedure for turning a textbook chapter into a `question-bank@1` file
(`courses/<bundle>/banks/bank-<bundle>.json`) - a pool of questions sourced
from the chapter itself, never paraphrased from an already-authored
lesson's own slides.

## 1. Source

Reuse `courses/<bundle>/FIGURES.md`/`GENERATION-LOG.md` if a prior lesson
pass wrote them. Otherwise do `docs/generation-playbook.md` step 1's
rasterize-and-inspect pass and write `FIGURES.md` (required, even if empty).

## 2. Plan (`BANK-PLAN.md`)

### 2.0 Operator notes (`BANK-NOTES.md`, optional)

The operator's module facts, one file in the bundle. B1 copies it into
BANK-PLAN.md under `## Bank notes`; no other agent reads it. Tools read
only the dash lines before the first `##`:

```
# Bank notes: <bundle>
- Size: 61-69
- Olympiad: 5
- Source: source/chapter_05.pdf, source/chapter_05.txt
- App check: mcq-single@2, numeric-value@1
- Avoid: ../../old-banks/circles, /abs/path/other-bank
- Salvage: ../../old-banks/circles

## Notes
Free text: symbols to check against the PDF, lesson quirks, salvage rules.
```

Size: items planned (default 7-8 per lesson). Olympiad: overrides the
subject rule below (`0` = none; bank-lint `olympiad-count` follows it).
Source: when not the default `source/`. App check: the two item types
`tools/bank-app-check.mjs` renders (default: the two most common). Avoid:
banks this one must not repeat (bundle-relative or absolute; bank-lint WARN
`old-bank-overlap`, or `--against <dir>`). Salvage: an old bank whose items
may be copied in (read-only; B1 marks them `salvage: <path>`, every gate
applies).

Decide coverage **per topic**, not per chapter - count is whatever a
topic's own questions add up to, never divided evenly by chapter count.

- **Bundle with lessons: 7-8 questions per lesson (minimum 6).** Plan
  topics in lesson order and cover every lesson; a lesson's count comes
  from what it teaches, not from the topic floor. Never fewer topics than
  lessons; the plan total is at least 6 x lessons (bank-lint WARN
  `plan-quantity`; B3's afterLesson spread is a FAIL, `lesson-spread`).
- **Floor: >=6 questions/topic** (narrow sub-topics as low as 4, broad/
  foundational ones 10+ - applies per topic even in a multi-chapter bank).
  The floor is a floor, not a target: a plan with every topic at exactly 6
  is a WARN (`plan-quantity`).
- **Spread: >=3 question types per topic**, no single type over ~40% of
  the whole bank (maths: section 10's mix instead) - use `assertion-reason@1`, `match-categorize@1`,
  `sequence-order@1`, `numeric-value@1`, `statement-judgment@1`,
  `plot-function@1`/`graph`, etc., not just mcq + one descriptive type.
  A CBSE case-based/source-based question (a Locke/Montesquieu-style
  source note, a geography extract, each with 1/1/2-mark sub-parts) is
  `comprehension-set@1`, not a plain type - see "8. Shared-stimulus /
  case-based questions" below, and don't count it toward this per-topic
  type-count average (it wraps other types, doesn't compete with them).
  English/language-arts banks use a different type pool entirely for
  everything else - see "9. English / language-arts banks" below before
  planning one of those.
- Olympiad tier (owner 2026-11-19): every maths or science (physics,
  chemistry, biology) bank with lessons carries exactly 5 `olympiad` items
  per module (not per lesson), each tagged `test`, spread over the
  module's hardest ideas. Social science, English and every other subject:
  none. A bank without lessons: `olympiad` only where a topic warrants it.
  bank-lint WARN `olympiad-count` (plan lines, then the bank index).
- The spread never forces an unsuitable type: a topic with fewer, fitting
  types beats one with a forced type.
- `numeric-value@1` only where the chapter itself computes something (a
  formula, a rate, a reading off its own table or graph). Never arithmetic
  dressed in a topic ("percent of N", "9 months in 3 equal parts") for a
  chapter that teaches no calculation.
- Plan the question, never its answer: no keys, values or table answers in
  `BANK-PLAN.md` (Stage B2-verify reads its plan lines).

Plan via **one coverage matrix** (topic x type-count x difficulty-count),
built before the question list - not several tables re-slicing the same
numbers after the fact.

### 2.1 Stay inside the chapter

Every question tests only what the source chapter teaches - never adjacent
syllabus, outside-class knowledge, or a merely-true-and-on-topic fact. If
hitting a topic's floor tempts reaching outside the chapter, lower the count
instead - never backfill with out-of-syllabus material.

Before drafting a topic-run, re-check the source pages: the concept, not
just the `topicId` label, must actually be taught there.

End `BANK-PLAN.md` with a `## Question list` section, one line per planned
question, EXACT format (a script parses this - do not vary it):

```
- <id> - <type> - <topicId> - <difficulty> - <practice>
  intent: <what it asks, assumptions it fixes>
```
e.g. `- q-bank-014 - mcq-single@2 - photosynthesis-inputs - medium - daily`.
`<practice>` is `daily`, `weekly` or `test` (section 5.1); a line without it
still parses and takes the default. The indented `intent:` line is
optional, one line, never the answer.

Write one topic's questions as a **contiguous run** of lines (don't
interleave topics) - Stage B2 batches by topic-run, so this ordering is
what keeps one topic from being split across two passes.

This list is the single machine-parsed manifest every later stage works
from - it must match the matrix row-for-row. Don't add further narrative
tables restating the same totals; matrix (input) and list (output) are the
only two representations of the plan that should exist. Count each type in
the list and correct the matrix before finishing (`validators/bank-lint.mjs`
rule `plan-matrix` compares them).

### 2.5 Olympiad sourcing (the olympiad tier, section 2)

An olympiad item still tests only this chapter (2.1): a longer chain of
its own ideas, an unfamiliar setting or a proof, never an outside topic.
Before drafting, only if the invocation has `Web: on` (otherwise skip the
search and calibrate from the source), web search for real competition-caliber problems on this
topic (past RMO/INMO/NSEJS or the subject's own olympiad archives) to
calibrate rigor and problem shape. `docs/copyright-and-sourcing.md`'s rule
applies to web sources same as the textbook: never copy numbers/wording/
diagrams, only synthesize the reasoning pattern into an original problem.
Log it in `GENERATION-LOG.md`:

```
## Olympiad sourcing: <question id>
- Query: <search query used>
- Source(s) consulted: <name(s), not full copies>
- Pattern borrowed: <one line>
```

### 5.1 Practice tag

Each entry may carry `practice`: `daily` | `weekly` | `test` (B1 sets it on
the plan line, B3 copies it onto the entry; `validate.mjs` checks the enum,
bank-lint `practice-plan` checks the copy). Absent = `daily` for easy/medium,
`weekly` for hard/olympiad.
- `daily`: short walk items. Stem <= 25 words, one skill, one tap or one
  short entry; mcq options <= 32 rendered characters or one `$...$` each.
- `weekly`: long reads, multi-step, `sequence-order@1` proofs, `comprehension-set@1`,
  hard items, `math-workspace@1`.
- `test`: exam-only items (`semantic-descriptive@1` in practice banks, long
  CBSE-mark answers, the olympiad tier): parent-built tests only, never a
  daily or weekly walk.
Never `daily` on a hard/olympiad item (bank-lint `hard-daily`). Every
`olympiad` item is tagged `test` explicitly (bank-lint WARN `olympiad-tag`;
the untagged default is `weekly`).

Optional bank-level `purpose`: leave it out (= `exam-prep`, the only kind practice
uses); another value is kept for later and practice skips that bank.

## 8. Shared-stimulus / case-based questions (any subject)

`comprehension-set@1` - one shared stimulus plus several sub-items, each an
ordinary question of any other registered type - is not English-only; CBSE
SST/Science papers use the same shape for case-based questions (a Locke/
Montesquieu source note, a geography extract), each with 1/1/2-mark
sub-parts. Whenever a chapter's real exam includes that shape, plan a
`comprehension-set@1` entry - don't flatten it into standalone questions
that each re-paste the same stimulus into their own `stem`/`prompt`.

- **Content**: the stimulus is original synthesis by default, same as any
  other `markdown`/`prompt` field (`docs/copyright-and-sourcing.md`) -
  this holds for every subject, SST/Science case-based sources included.
  The one narrow exception (a literature extract quoting the prescribed
  poem/story verbatim) is English-specific - see section 9 below.
- **`weight` on the bank entry**: one `comprehension-set@1` file holds
  several sub-marks internally (`items[].weight`, e.g. `1,1,1,1,1,1,2,2`
  for an 8-question, 10-mark set). The *bank entry*'s own `weight` (step 5)
  is still a single number - the aggregate (`10` for that example), not a
  per-item list. Don't split one stimulus into multiple bank entries to
  give each sub-question its own bank-level weight; that duplicates the
  shared stimulus text across files, which this type exists specifically
  to avoid.
- **`topicId`**: tag the whole set once, by the concept/chapter its
  stimulus is actually about - same granularity as any other question in
  that bank (see step 3's `topicId` bullet above).

### Planning: track these in their own list, never as a coverage-matrix cell

**Never slot `comprehension-set@1` into step 2's coverage matrix as one more
type column** - the matrix rewards standalone-question breadth per topic, so
a matrix-driven count converges on the non-zero minimum (one), even while
technically satisfying "every topic has >=6 questions, >=3 types." Observed
failure: a 15-topic English plan did exactly this and produced two reading
passages total for the whole bank's Reading-comprehension coverage.

Instead, plan `comprehension-set@1` entries in a **separate stimulus list**,
sized by how many distinct passages/extracts/sources this bank actually
needs to give real practice depth - not by the topic list's own size:

```
## Comprehension sets
- q-bank-074 - reading-pottery-craft - medium - 10 marks
  Passage: factual passage on traditional Indian pottery and terracotta craft
  Items: mcq-single@2 x3 (1 mark each), fill-blank@2 x2 (1 mark each),
         semantic-descriptive@1 x2 (2 marks each)
- q-bank-075 - the-road-not-taken - medium - 4 marks (literature extract)
  Items: mcq-single@2 x2 (1 mark each), semantic-descriptive@1 x2 (1 mark each)
```

One id per set: the entry's id is its own Question list line's id (the file name,
`- q-bank-074 - comprehension-set@1 - reading-pottery-craft - medium - weekly`),
never a separate `cs-001`. bank-lint `--plan` (run by the B1 stage check) FAILs
`cs-id-mismatch` / `cs-id-unparsed` otherwise.

The topic here (`reading-pottery-craft`, `the-road-not-taken`) is the actual
`topicId`, not the section label (`reading-comprehension-factual`) - see
section 9's `topicId` subsection.

**Commit to each item's type and weight now, not just the item count/total
marks** - same reasoning as the matrix above: an uncommitted count converges
on one repeated type (usually `mcq-single@2`) when Stage B2 drafts the file,
defeating the point of a mixed-shape passage. Item content (exact quoted
lines, stem wording) is still Stage B2's job, working from the real source.
Never write an item's answer, key or a filled-in table cell in the plan:
Stage B2-verify reads plan lines, and an answer there is a key it copies.

A section label this feeds into (`reading-comprehension-factual` for
reading, a per-work `topicId` for literature) still appears in the main
coverage matrix for whatever *standalone* questions about it exist - the
matrix and this list are complementary, not the same count. A
`comprehension-set@1` bank entry never appears as a row in the coverage
matrix's own type columns.

## 9. English / language-arts banks

Everything above (floor/spread rules, staged-generation's 3-stage split,
the `hard`/`olympiad` explanationSlide mandate, steps 5-8 unchanged) still
applies. Two things are genuinely different for English: the type pool,
and what `topicId` means.

### Type pool

Not the STEM list in step 2 above. Use these instead, picking types by
what the source question actually is (a real CBSE English paper mixes all
of these across its Reading/Writing/Grammar/Literature sections - don't
reach for one type across the whole bank):

- `mcq-single@2` - vocabulary (synonym/antonym/meaning-in-context), single-
  select literal/inferential comprehension questions.
- `sequence-order@1` - word/phrase reordering ("rearrange to form a
  meaningful sentence"). Its `items[]`/`correctOrder` shape is already
  generic token reordering, not chronology-specific - no new type needed
  for this shape.
- `fill-blank@2` - cloze passages, both free-text and "choose the most
  appropriate option" (`options[]` per blank).
- `error-correction@1` - the "passage has not been edited, one error per
  line" editing task.
- `comprehension-set@1` - reading-comprehension passages and extract-based
  literature questions are this shape (see section 8 above for the
  mechanics and its own separate "Comprehension sets" planning list, which
  a real generation run got wrong by treating it as a coverage-matrix
  column instead - don't repeat that). Minimums for a general-purpose
  English bank, not just "at least one":
  - **3-5 distinct reading passages** across `reading-comprehension-
    factual`/`-inferential`, each with 6-8 sub-items (mix of MCQ,
    vocabulary, short-answer) - a real CBSE Reading section alone runs 2-3
    passages at that density; one passage total for the whole bank is not
    real coverage of the skill.
  - **At least one literature extract per prescribed work** - CBSE's
    extract-based question is primarily how poems get tested, so a poem
    with zero `comprehension-set@1` coverage is missing its main
    assessment shape.
- `semantic-descriptive@1` - short/long answers with real, enumerable
  content (a reading-comprehension "how does X contribute to Y" 2-mark
  answer, a literature "why does the poet compare..." 4/6-mark answer).
  Rubric-size per `docs/descriptive-questions-and-cbse-marks.md`, same as
  any other subject.
- `semantic-descriptive@2` - writing-skill tasks. Read `docs/writing-
  skills-rubric.md` first - primary type for that shape, not `@1`.
  **Cover all five CBSE writing genres** (notice, formal letter, informal
  letter, dialogue, descriptive paragraph), each with its own `writing-*`
  `topicId` below - a real run covered only two genres and produced 4
  total `semantic-descriptive@2` questions for a 5-genre skill.

**Literature extracts may quote verbatim** - the narrow exception noted in
section 8's Content bullet and `docs/copyright-and-sourcing.md`; read that
doc's `comprehension-set@1` section before writing one.

### `topicId` - section label vs. the id you write on a question

Matrix row / section label != `topicId`. A shared label reused as `topicId`
on every question in a section is a real observed bug (`reading-
comprehension-factual` on every pottery-craft/elder-welfare/vocabulary item
alike, leaving nothing for a practice-test builder to filter on).

- **Writing**: `writing-notice`/`writing-formal-letter`/`writing-informal-
  letter`/`writing-dialogue`/`writing-descriptive-paragraph` are section
  labels only (matrix rows, mandatory-five-present check), not `topicId`s.
  `topicId` is the real scenario per item, per the bank header's writing
  focus (e.g. "formal letter to the editor (adult literacy)" ->
  `writing-formal-letter-adult-literacy`) - a genre's 2-3 practice prompts
  each need a distinct id, never one shared across different letters/
  notices/dialogues. The mandatory-five-genre check reads the section-label
  prefix, not a single exact-match id.
- **Grammar/Vocabulary**: `grammar-cloze-mcq`/`grammar-error-correction`/
  `grammar-sentence-reordering`/`vocabulary-synonym-antonym` are section
  labels only. `topicId` is the specific grammar point or vocab focus it
  drills, per the bank header's chapter breakdown (e.g. "Grammar: past
  perfect tense" -> `grammar-past-perfect-tense`) - one row spans several
  `topicId`s, expected. Don't apply the `>=6/topic` floor to these finer ids
  (2-4 each is fine); never invent an untraceable catch-all
  (`grammar-complex-syntax`) - fold into a header-named point or add the
  missing point to the header first (see Source step).
- **Reading comprehension**: same fix - `topicId` is the passage's own
  theme (`reading-pottery-craft`), never the shared `reading-comprehension-
  factual`/`-inferential` bucket (a comprehension-level label, not a
  content identity). Those two stay valid as section labels only.

Literature already does this right: a per-work `topicId`
(`the-road-not-taken`) is the actual id, distinct from any section label.

### Relative depth across sections - don't apply one flat floor everywhere

A science/SST bank's per-topic floor scales naturally with chapter count;
English has no such driver, so the same flat "~6/topic" floor distorts the
bank's real balance - a real CBSE class 9 English paper weights its four
sections roughly Reading 20/80, Writing 24/80, Grammar 10/80, Literature
26/80.

Size each section's total question count to track that weighting, not a
uniform per-topic count - Literature and Writing (all five genres) should
end up the bank's two largest sections, Grammar the smallest.

=== BUNDLE INFO ===
bundle bank1-english, sha256 0adb3453e9b2ea70. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank1-plan.md (8018 chars)
- AGENTS.md (part: -"Before you write anything" -"What you don" -"Hard rules" items 1,2,3,5,6,7,8,10,11,12,14,15,16,17,18) (2158 chars)
- docs/question-bank-generation.md (part: -"Run a bank" -"3. Write" -"4. Explanation" -"5. Assemble" -"6. Validate" -"7. Export" -"8.1 Table" -"10. Maths" +"5.1 Practice") (17620 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
