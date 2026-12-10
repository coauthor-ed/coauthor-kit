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

=== FILE: briefs/bank2-questions.md ===
# Stage B2 - Write one batch of bank questions

Target: the question ids in the invocation's `Target:` (one batch from BANK-PLAN.md's `## Question list`; never a topic split across batches). Output: `courses/<Bundle>/questions/bank/<id>.json` for each, plus `explanations/bank/*.json` for every `hard`/`olympiad` one.

## Read

1. `AGENTS.md`, `docs/question-bank-generation.md`, `docs/voice-and-tone.md`, `docs/pedagogy.md` and `docs/copyright-and-sourcing.md`, in full; `.agents/skills/content-authoring/SKILL.md` sections Core conventions, Valid content types, Question banks, Prose in a sibling, Question explanations, Self-check. School audience: also `docs/descriptive-questions-and-cbse-marks.md` in full. Other audiences: only its rubric-mechanics sections (the bundle carries them; the audience card item on descriptive questions replaces its CBSE mark bands).
2. Not `docs/simulation-authoring.md` (SKILL.md's "Question explanations backed by real slides" covers explanation slides), unless one worked solution truly needs a new scene.
3. BANK-PLAN.md's header and scope, `## Bank notes` (if present), `## Source notes` (take formulas from there, never from broken source text) and `## Writer targets` (your ids' key spread, the fresh numbers); for a `comprehension-set@1` in your batch, its `## Comprehension sets` entry (the committed sub-item types and weights are binding).
4. Only the FIGURES.md entries your topics use: `node tools/doc-section.mjs courses/<Bundle>/FIGURES.md "<label>"`.

## Write-scope

The files for the listed ids, their explanation slides, GENERATION-LOG.md (olympiad searches), `build/`. No other planned question, no bank index, nothing on the lesson track.

## Procedure

1. Each question sourced from the chapter (FIGURES.md, the source text), never from a lesson's slides. Every key fact is in the chapter text or a lesson block; nothing from outside knowledge, however true. If `questions/L*/` or `questions/test/` exist, skim their questions on your topics first: never repeat or lightly reword one (new setting, new numbers, new angle); use the lessons' own terms (`glossary.json`). `chapterId` copied from the lesson the item follows (its topic's lesson), even where it looks mis-tagged: name a suspected mis-tag in the report, never edit a lesson. `difficulty` as planned, a `topicId` at the bundle's granularity, `estimatedTimeSec` from the doc's table. A plan line with `salvage: <path>`: copy the old file in (never move or edit the old one), bring it to today's rules; it goes through every check like a new item.
2. Every `hard`/`olympiad` question gets a step-by-step `explanationSlide` under `explanations/bank/` (`explanation` alone fails validation). Write a slide only after its question JSON is final (an edit after it gives `slide-stale`). Every `olympiad` question: calibrate from the source and kit docs; web search only if the invocation has `Web: on` (never to copy), logged in GENERATION-LOG.md.
3. Register and options (practice pool, ages 12-16): doc 3.1's list holds (sentences <= 15 words, never over 25; only words the chapter or its lessons use; every wrong option a real slip of this chapter, options of similar length, the key not the longest by habit; no textbook numbering; a table copies chapter data exactly or says "illustrative"). Plus:
   - Spread `assertion-reason@1` keys over a-d and vary which `statement-judgment@1` statement is false: follow the plan's Key spread for your ids.
   - `match-categorize@1`: every chip fits exactly one bin.
   - The question sentence names the unit once ("Find the percentage that rooted.", not "the percentage ..., as a percentage").
   - The plan line's practice tag (5th field; absent = daily for easy/medium) sets the shape: `daily` = stem <= 25 words, one skill, mcq options <= 32 rendered characters or one `$...$`.
   - Helper fields on every item (doc section 3.5; bank-lint): 1-2 `hints` (one nudge, never the answer); an `explanation` (FAIL `explanation-missing` on a new bank); `feedback` naming the slip on every wrong mcq option; 1-2 `wrongValues` on every numeric (every subject); a `mistakeId` on every math-workspace mistake.
   - Maths (doc section 10): integer numeric answers; a fraction, surd or pi answer is an mcq with exact `$...$` options, never "decimal or fraction"; never fold a coordinate or expression into one number (sum of coordinates, p + q, find k); distractors are real slips; no `equation-input@1`; maths and units in `$...$` (`$\text{cm}^2$`). `wrongValues` on numeric: one "name the slip" line per common wrong answer (WARN `numeric-wrongvalues` when absent). math-workspace on a length or area: use `topic: "geometry"`; its unknowns are positive and a segment name (AM, ON, PQR) is one symbol, so write `AM^2=36` then `AM=6` (a root step on a length is full). Any other topic reads `AM` as A times M and `r=13` after `r^2=169` loses a root.
4. Every agent step re-sends your whole context, so batch the work: compute every key of the batch in ONE `node -e` run (print the numbers; it writes no file), then write all the listed ids in this run, one file at a time by hand; never write or fix question files with a script, sed or a heredoc (a script rewrites whole files, drops fields and un-verifies items silently; no .py/.sh/.ipynb in the bundle: bank-lint FAIL `stray-file`). Fixes go through your editor's Edit. A fresh context is not a reason to stop early. A comprehension set in the plan is built as planned; if the chapter cannot carry it, correct the plan (Question list and Comprehension sets) and say so, never drop it silently (bank-lint FAIL `planned-missing`).
5. Overlap and clones: for each id, one log line `<id>: nearest lesson question <q-id or none> - differs by <setting/quantity asked/solution shape>`. Before you finish an item compare its stem to that lesson question: if only numbers or names changed, change the setting, the quantity asked and the solution shape (a stock stem overlaps even with new numbers: vary the wording). bank-lint WARN `lesson-overlap` or `lesson-clone` is a rewrite unless the log names why not (`keep lesson-clone <id> <lesson-id>: reason`).
5a. Science and SST: tag the most tempting distractor of an mcq-single@2 with a `misconception` id from `docs/misconceptions-*.json` (never invent one): at least 1 per 4 mcq items, or one GENERATION-LOG.md line "no misconception fits <topic>" (bank-lint WARN `misconception-coverage`); `confidence: true` on about 1 item in 3; `reasons` + `correctReasonId` on about half of the MCQs and on every one with a tempting distractor (they run in tests too). `probe` / `whatIf` on the 1-2 most tempting distractors are welcome: they run in auto daily/weekly practice, not in tests. No recall, selfMark or samples in bank items (lesson only). semantic-descriptive@2 items: one `thresholds.wrongIdea` value for the whole bank.
6. Check once, after all files are written: `node tools/bank-check.mjs --bundle <Bundle> --ids <your ids>` (validate with its mw-lint rules on the files and their slides, plus bank-lint --ids; it prints only FAIL/WARN lines and `BANK-CHECK: ... act on: <ids>`). Re-check only the ids it names. Fix every error and FAIL (incl. numeric-fraction, numeric-tol0, equation-input); fix each WARN (incl. daily-option-long, daily-stem-long, encoded-answer, unwrapped-math, lesson-overlap, lesson-clone, option-id, numeric-given, math-comma, off-source-unit) or name it in the log with one reason. Log (the overlap lines too): `node tools/log.mjs add --bundle <Bundle> --stage "B2 - Bank questions" --model "<name>" "<text>"` (writes the heading and `Model:` line; next.mjs refuses Stage B3 without it). `FAIL engine` (from bank-check, blind-solve or mw-lint: the engine math core is missing): stop, report `OPERATOR: FAIL engine: export COAUTHOR_ENGINE=<coauthor checkout>` and end; never pass `--no-engine` (the operator's override) and never solve math-workspace items by hand instead.

Option ids are `a`, `b`, `c`, `d` (never ids that describe the option or say `correct`). Spread mcq keys over positions and assertion-reason keys over a-d; a statement-judgment item has 3-5 statements and the truth pattern varies across the bank (all-same is a FAIL).

Report (START-HERE.md section 3) plus: which listed ids were written (name any left and why), the BANK-CHECK summary line, and for each olympiad question what was searched and how yours differs.

=== FILE: AGENTS.md (part) ===
# Agent Instructions - CoAuthor Content Repo

Content-only repo: JSON lesson/question data (plus, occasionally, a course-exclusive simulation scene) for the CoAuthor e-learning platform. No application code here - the rendering engine lives elsewhere and isn't needed for this work. Work only inside this directory tree.

## What this repo is for

Author lesson slides and question banks for CBSE classes 9-12 as JSON, following the conventions below. A separate app renders whatever you commit here - match its data contract exactly. A repo whose `profile.json` sets an `audience` other than `school` follows `packs/audience/<id>/CARD.md`, which overrides this file.

## Big jobs (several parts, fix rounds, an audit)
Read `docs/orchestration.md` first (lead only). One unattended session, never several. Thin lead, workers on briefs, `tools/gates.mjs` with a baseline, `tools/scope-guard.mjs` around every build, a reviewer before fixes, one independent audit (pass: no S1, at most 2 S2). Templates: `briefs/orchestration/`.

## Hard rules

0. Never use web search or page-fetch tools unless the invocation has `Web: on`. Everything you need is in the source and this kit; a fact you cannot verify from the source goes in the log as a flag. Never run anything in `tools/operator/`.
1. Leaf block/question types are versioned (`content-block@1`, `mcq-single@2`); structural types (`lesson`, `module`, `exam`, `course`) are the bare word - `"type": "module"`, never `"module@1"`. `validators/validate.mjs` and the app key off an exact string match; a wrong suffix makes the file invisible, not an error. Only use types listed in SKILL.md.
2. Every learner-facing string is `{ "en": "..." }` (except `poe-predict@1.prompt` and `poe-predict@1.options[].text`, which are bare strings - see SKILL.md; a `"_comment"` note for agents is a plain string too, never shown). Never embed an image via markdown (`![alt](url)`) inside one - the engine renders markdown, but doesn't resolve a bundle-relative path inside it, so the image silently never appears. Attach it through the block/question's own `image` field instead (see SKILL.md).
   - **Default: write prose in a sibling `.md` file, not inline.** `content-block@1.markdown`, `poe-predict@1.prompt`, `poe-explain@1.prompt`, and `poe-observe-sim@1.prompt` all take a `markdownRef`/`promptRef` alternative - a path to a sibling `.md` file next to the block's own JSON, same basename (see SKILL.md's "Prose in a sibling .md file" section). Write that file first, then point the JSON at it. Reach for inline `markdown`/`prompt` only for a genuinely trivial one-liner not worth a separate file - inline still works and stays valid, it just isn't the thing to reach for by default. This is also what keeps a JSON edit from breaking on a stray newline, quote, or LaTeX backslash inside an embedded markdown string.
3. One concept per file: one question = one JSON file; a lesson references its blocks via `blockRef`, never inline.
4. Never copy textbook text verbatim - synthesize (see `docs/copyright-and-sourcing.md`; a source marked `"sourceOwned": true` in `bundle.json` is the author's own and may be closely paraphrased, as that doc says). Diagrams must be original or CC-licensed.
5. Everything starts as `"authoring": { "status": "ai-draft" }`. Never write `"human-approved"` - only a human reviewer sets that.
9. Every numeric segment in a filename/id is zero-padded to 2 digits: `L01`, `s01`, `les-01`, `L02S03` - never `L1`, `s1`, `les-1`, `L2S3`. Prevents sort/lookup breakage past 9.
=== FILE: docs/question-bank-generation.md (part) ===
# Playbook: Chapter Source -> Published Question Bank

Procedure for turning a textbook chapter into a `question-bank@1` file
(`courses/<bundle>/banks/bank-<bundle>.json`) - a pool of questions sourced
from the chapter itself, never paraphrased from an already-authored
lesson's own slides.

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

## 3. Write question files

One file per question, `courses/<bundle>/questions/bank/<id>.json` - flat,
never `questions/L0N/` (not tied to a lesson). Every other `AGENTS.md`/
`SKILL.md` rule applies unchanged; only source and folder differ.

### 3.1 Grade-appropriate language

`docs/voice-and-tone.md` scopes stems out; this fills the gap. Match the
chapter's own register in `stem`/`options`/`explanation`/`explanationSlide`
text - paraphrasing to avoid copying (`docs/copyright-and-sourcing.md`)
means restructuring the sentence, not raising its vocabulary. E.g. "human
activities," not "anthropogenic factors," for a class-9 chapter that never
uses the latter.

Reject any word the chapter itself never uses/defines, per the bank's own
`grade`.

Measured on a practice bank that read fine but was not (Q-116): mean 16.9
words per sentence against 9.4 in the same chapter's lesson questions, 83
sentences over 25 words, a dozen terms the chapter never uses, 21 of 24
mcq keys the longest option, 9 of 9 assertion-reason keys `a`. So:

- Sentences as short as the lesson questions: aim <= 15 words, never over
  25. One idea per sentence.
- Chapter terms only, in stem, options and feedback (no disease, method or
  organ name the chapter does not give).
- Every distractor is a mistake a student of this chapter really makes,
  never an absurd one; options of similar length, the key not the longest
  by habit.
- Spread `assertion-reason@1` keys over a-d as the content allows; vary
  which `statement-judgment@1` statement is false.
- No textbook numbering in learner text (Table 11.3, Activity 11.2, Fig.
  4.1, NCERT, "Pause and Ponder"). A table that claims chapter data copies
  its numbers exactly; otherwise it says "illustrative".
- Never repeat a lesson question; log one line per id naming the nearest
  lesson question and what differs.
- New numbers or names on a lesson question are still that question.
  bank-lint `lesson-clone` compares each stem to every lesson question
  (word-set Jaccard with the numbers stripped >= 0.60, with numbers >= 0.70,
  or the same equation to solve with other numbers): WARN. On a new bank
  (build/bank-run.json) >= 0.80 is a FAIL. Fix: change the setting, the
  quantity asked and the solution shape. A clone that stays needs a log
  line `keep lesson-clone <id> <lesson-id>` and a reason; gate 5 of
  bank-close lists both `lesson-overlap` and `lesson-clone`. Same idea in
  new words is below the bar: B2 and B4 read for it.

`node validators/bank-lint.mjs --bundle <bundle> [--ids a,b]` flags most of
these (WARN) and the guided-build faults validate.mjs misses (FAIL: a
`level3` segment without `eyebrow`, a rubric segment without `___`, a
numeric `unit: ""`).

Staged-generation batches this step (`docs/staged-generation.md`'s Stage
B2) - a batch per pass, not one run per question, never split mid-topic
(see the Plan step's contiguous-run ordering above).

#### `semantic-descriptive@1` in a bank

`semantic-descriptive@1`: rubric-size per
`docs/descriptive-questions-and-cbse-marks.md`, `mode: "full-answer"` (that
doc already scopes it to review/bank use, not `mode: "coach"`). Author
`level3` too, same doc's rule - without it, review has no way to reveal the
model answer, only the pass/fail rubric checklist. This applies just as much
to a `semantic-descriptive@1` sub-item inside a `comprehension-set@1` (step
8) as to a standalone bank question - don't skip it there. (`structured-
descriptive@1` is deprecated - never author it, its keyword-pattern scorer
produces unreliable grading; `semantic-descriptive@1` is the only type for
this shape now.)

Two `semantic-descriptive@1` traps (P-018):
- `accepted[]`: whole phrases, never one short token ("n", "1", "no",
  "both", a letter): grading matches it inside wrong answers. `accepted[0]`
  fills the `level2Template` / `level3` blank, so it is a whole clause that
  reads in the sentence. bank-lint WARN `sd-accepted-token`, FAIL
  `sd-accepted-generic` (every entry of a list is one such token).
- A prompt with a numbered list: put the instruction before the list, or
  leave a blank line after the last item; a line straight after it is
  drawn inside the last list item.

#### Item fields

Three fields with no existing convention elsewhere in this repo:

- **`difficulty`**: `easy | medium | hard | olympiad`.
- **`topicId`**: match this bundle's existing topic-tagging granularity (or
  pick one topic-per-concept and stay consistent if no lessons exist yet) -
  this applies to a `comprehension-set@1` too (tag the whole set, once, by
  the concept its source is about). English/language-arts banks: see
  "9. English / language-arts banks" below instead - skill-based, not
  chapter-section-based.
- **`weight`**: mark value, on the bank entry (step 5), not the question
  file. `2`/`3`/`5` for `semantic-descriptive@1` at that CBSE mark level;
  default `1` for objective types.
- **`estimatedTimeSec`**: on the question file itself.

| Question shape | estimatedTimeSec |
|---|---|
| Objective/numeric | 45-90 (quick mcq-single@2 for the chapter check: <= 60; each chapter 1+ hard and 2+ medium) |
| `comprehension-set@1` | ~60 per item, plus ~60 to read the passage |
| Table item (`numeric-value@1` or `mcq-single@2` in a table set) | 60-90 per item, plus ~45 to read the table |
| 2-mark descriptive | ~120 |
| 3-mark descriptive | ~180 |
| 5-mark descriptive | ~300 |

### 3.2 Never reference options by letter/position in `explanation`

`mcq-single@1`/`mcq-single@2` shuffles `options[]` for display by default;
scoring/explanation are keyed by `id` in authored order, and the UI shows
no A/B/C/D letter. Never write "option b", "the first choice", etc. in
`explanation`/`hints` - describe the option's own content instead. For a
callout specific to one wrong option, use that option's own `feedback`
field (id-keyed, shuffle-safe) instead of naming it in `explanation`.
(`assertion-reason@1` is exempt - options are fixed CBSE wording, never
shuffled.)

### 3.3 Wrap math notation in `$...$`, always

Any math in `stem`/`options`/`explanation`/`hints`/rubric text/`level3` -
anything rendered through the content pipeline - must be wrapped in
`$...$` (or `$$...$$` for a display equation). Unwrapped `AB^2`/`x^2 + 1`
renders as flat text with a literal caret, not typeset math - the renderer
has no way to know it's math otherwise. A live audit of one bank found 90
fields across 19 files written this way (real math, no `$`) purely because
nothing said the rule - don't reproduce it.

This applies even to a short fragment inside a sentence, e.g. "since
$a^2 + b^2 = c^2$" - not just a whole-line equation. `semantic-descriptive@1`
rubric text has its own additional scorer-facing rules (spacing/notation
normalization, numeric-consistency, `expectedMath`) - see
`docs/descriptive-questions-and-cbse-marks.md` - but the `$...$` wrapping
rule here applies to every question type, not just that one.

### 3.4 Quantitative content (any subject)

Holds for lesson questions and stimulus tables too. Checked against the
plugin code: `numeric-value@1` takes `expectedValue`, `tolerance`, `dp`
and `unit`; nothing else is scored.

- **Units.** The stem names the unit the answer is in ("in mL/s", "in %").
  `unit` is shown after the input box, display only. The input is a browser
  number field: digits, sign, decimal point only. No commas, `%` or units
  typed: ask "as a percentage" with `unit: "%"` and `expectedValue: 12.5`,
  not `0.125`.
- **Rates and ratios.** State numerator, denominator, multiplier and
  period: "females per 1,000 males, Census 2011", "literates per 100
  people aged 7 and over", "mL of gas per second, first 60 s". The stem
  says "per 1,000"; `unit` repeats it.
- **Rounding.** The stem says the places or significant figures. Compute
  `expectedValue` once (`node -e`) from the stated inputs, not from rounded
  intermediates.
- **Tolerance.** Absolute and inclusive (`|answer - expected| <= tolerance`);
  absent = 0 = exact. There is no relative or significant-figure mode.
  Rounded answer: half a unit of the asked place (2 places: `0.005`); a
  full unit (`0.01`) when a fair route through rounded steps moves the last
  digit. A value read off a graph: half the smallest gridline. Never 0 for
  a computed non-integer.
- **Rounded answer, exact key (`dp`).** "Correct to 2 decimal places":
  `expectedValue` at full precision (73.81818181818181, or 812/11 via
  `node -e`), `tolerance: 0`, `dp: 2`. Right: the exact value, 73.82, and
  more places that are right as far as typed (73.818). Wrong: fewer places
  (73.8), 74, 73.81, 73.8249. Rounding is half away from zero. Use `dp`
  in place of a half-unit tolerance when the stem names the places.
- **Estimate first (`estimate`, optional).** `{ kind: sign|size|range,
  target, prompt?, options?, slack? }`, same as math-workspace
  (docs/thinking-layer.md). Shown above the answer; never scored; after
  Check it says whether the estimate held. Hidden in tests. mw-lint
  estimate-shape / estimate-target via validate.mjs.
- **Intervals and ranges.** Two ends, two items (lower, upper) in a
  `comprehension-set@1`, each with its own tolerance; meaning ("what does
  this range tell you") as `mcq-single@2`. Name the level (95%) and, if
  the source does, the method.
- **Real vs illustrative data.** Real numbers come from a cited source
  (agency or author, year, title, table, licence) recorded in `FIGURES.md`
  or the log; the stem names place, year and population. Invented numbers
  say "illustrative" in the stem or `passageTitle`, are plausible, and are
  never tied to a real place, survey or person.
- **Personal data.** Never real names, ID numbers, birth dates, addresses,
  or rows that single a person out (one person in a small group). Use
  aggregate counts, labels like "Student A" or "Sample 3", and merge or
  round very small cells. Applies to any record-level data: marks, survey
  answers, customer or patient rows.
- **Explanation.** Show each step with its unit, then the rounding.

Minimal `numeric-value@1` file (validator needs `stem`, `expectedValue`, `tolerance`; `unit` is a display string):

```json
{
  "id": "q-bank-021",
  "type": "numeric-value@1",
  "difficulty": "medium",
  "topicId": "literacy-rates",
  "stem": { "en": "In a district of 8,000 people aged 7 and over, 5,300 can read and write. Find the literacy rate as a percentage, correct to 1 decimal place." },
  "expectedValue": 66.3,
  "tolerance": 0.05,
  "unit": "%",
  "explanation": { "en": "5,300 / 8,000 x 100 = 66.25, which is 66.3 % to 1 decimal place." },
  "estimatedTimeSec": 75
}
```

### 3.5 Helper fields (every item, every subject; bank-lint checks them, P-114)

Fill these when you write the item, not later.

- `hints`: 1-2 entries, `[{ en }]`. One nudge toward the method, never the
  answer. (math-workspace shows its own hints; a comprehension-set carries
  its hints and explanation on the set.) WARN `hints-missing`.
- `explanation`: on every item, easy and medium too, 1-3 plain sentences
  naming the rule or step. FAIL `explanation-missing` on a new bank (WARN on
  a legacy one). `explanationSlide` stays hard/olympiad only (section 4).
- mcq-single: every wrong option has `feedback` that names the slip the
  option stands for. WARN `mcq-feedback`.
- numeric-value: `wrongValues` with 1-2 `{ value, tol?, feedback }` entries,
  one per common wrong answer (maths, science and SST). WARN
  `numeric-wrongvalues`.
- Science and SST mcq: tag the tempting distractor with a `misconception`
  id from `docs/misconceptions-*.json`, at least 1 per 4 mcq items, or write
  one GENERATION-LOG.md line "no misconception fits <topic>". WARN
  `misconception-coverage` (no mcq option tagged while the file has a topic
  of this bank; the log line clears it).
- math-workspace mistakes (bank items too): each `mistakes[]` entry has a
  `mistakeId` from `docs/math-mistakes.json`: FAIL `mistake-id-missing` on a
  new bank (mw-lint). A step-chain / two-sided step also gets `moves[k]` (WARN
  `moves-missing`).
- bank-close.mjs prints one `coverage:` line (these fields, as n/total)
  before its gates.

## 4. Explanation slides

**Mandatory for every `hard`/`olympiad` question** - machine-enforced, a
question at either difficulty with no `explanationSlide` fails validation.
`explanation` alone is not enough (every item has an `explanation`, section 3.5; the slide is the extra). Real step-by-step worked solution, same
`explanationSlide` mechanism as SKILL.md, under `courses/<bundle>/
explanations/bank/` (parallel to `explanations/L0N/`). Optional for
`easy`/`medium`, same as any other question.

- **One slide-block per reasoning step**, not one dense paragraph - a
  3-step derivation is 3 `content-block@1` entries in
  `explanationSlide.blocks[]`.
- **Attach a `simulation` when a step is genuinely visualizable** - reuse
  `docs/simulation-authoring.md` section 3's base-class table.
  - Needs one: a geometric construction, a physical process reaching
    equilibrium, a reaction pathway, a graph built point by point, a
    circuit being traced.
  - Doesn't: a purely algebraic derivation, a definitional/classification
    question, a numeric substitution with nothing new to see.

See `examples/example-question-bank-with-explanation-slide.json` for a `hard`
question's full `explanationSlide` (with a companion simulation) wired end to end.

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

### 8.1 Table questions (any subject)

A data table with sub-questions: one `comprehension-set@1`.

- `passage`: one or two lines on what the table shows and where the numbers
  come from (source, or "illustrative"), then a markdown pipe table (it
  renders as a table). Units in the header cells. At most 6 columns, so it
  fits a phone. Cells to find are letters (`a`, `b`), not blanks.
- `items[]`: one `numeric-value@1` per letter or derived value ("Find a"),
  `weight` 1 each, tolerance per section 3.4; then `mcq-single@2` or
  `semantic-descriptive@1` for what the numbers mean.
- Fill a table from its margins: give row and column totals so each letter
  follows from the others; ask the letters in the order a solver finds
  them.
- Not `fill-blank@2` for a table: its template renders inline (no table)
  and it matches text exactly, with no tolerance. Use it only for a word or
  an exact integer in a sentence, listing accepted forms in `expected[]`
  (`"1000"`, `"1,000"`).
- A chart as the stimulus (bars, histogram, a series over time): a child
  item's `image` or `simulation`. A question's `graph` draws functions and
  points only. The set's `passage` has no media field.

Shapes:
- 2x2 count table with margins (two yes/no traits, e.g. a class survey:
  walks to school, lives within 2 km): find the missing cells, then a
  proportion in each row.
- Chemistry data table (time vs volume of gas collected): the rate over
  an interval in mL/s, and which interval is fastest.
- Census table (districts: population, literates, females, males):
  literates per 100, females per 1,000 males, and which district ranks
  where.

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

=== FILE: docs/voice-and-tone.md (part) ===
# Voice and Tone

Two real courses from this kit read very differently despite identical schema - one terse and textbook-dry, one warm and easy to follow. That's a prose choice, not a schema one. Applies to every `markdown`/`prompt` field.

**Not asking for less precision** - every rule below is about packaging (sentence length, structure, concreteness), never about cutting a defined term or a precise claim to make a beat shorter.

## Reader

Indian students, classes 9-12 (ages 14-17). English is often their second or third language: they know school words, not literary ones. They read slowly and exactly, and many read on a phone. Write so a tired reader at the end of the school day follows each sentence on the first pass.

- **Plain words.** Pick the common word ("pushed back", not "driven back"; "answer", not "verdict"; "who does the work", not "which agency"). Keep the syllabus term exactly where tests use it (displacement, work done, joule).
- **No idiom, no figure of speech that needs decoding.** "Two free tickets", "catches people out", "refuse to budge", "run it through the gates", "parked", "square across" make a second-language reader translate before they learn. Use the literal version: "two easy ways", "is easy to get wrong", "stays at zero", "check", "waits", "straight across".
- **A comparison is allowed when it is a concrete everyday thing with a stated link** (a LEGO box, a queue at the canteen). Say what it stands for. Never a joke or aside the reader must get to follow the point.
- **Do not tease.** "Leave that one for the next slide" and "Nobody can tell you what happens next" hold back for effect. Say plainly what comes: "We will see this on the next slide."
- **Define before use.** A new word gets one plain-language meaning the first time it appears; a word the reader already knows is not defined again.
- **Home ground.** Take examples from what an Indian student has seen: cricket, an auto-rickshaw, a train, a kirana shop, a school corridor, the monsoon, rupees. Avoid things that need foreign background (snow days, baseball, dollars). Indian names for characters. British spelling (metre, colour, forward).
- **Warm, never babyish.** Address a capable teenager. No sarcasm, no in-jokes, no exclamation-mark cheer.

## Staccato (also avoid)

> The wall did not move. Work is zero. Force times zero is zero. Your arms are tired. That is different.

Five fragments of thought, no links. The reader must work out how they connect, and the rhythm reads like a list of slogans. The fix is not a longer paragraph, it is **connected sentences**:

> The wall did not move, so the work done on it is zero: any force multiplied by a displacement of zero gives zero. Your arms still get tired, because your muscles use up energy, but none of that energy goes into the wall.

Two sentences, each carrying a reason ("so", "because"). Short is fine; a string of shorts is not.

## Plain wording, before and after

Real rewrites from the work-energy course (first draft, then the fixed version).

| Draft | Fixed |
|---|---|
| Run each one through the gates | Check each case with three questions |
| Two free tickets / The third ticket is not free | Two easy ways / The third way is the tricky one |
| Nobody standing up there can tell you what happens next | You have probably guessed already. |
| Hands driven back along the push | Hands pushed back while pushing the ball |
| Pull square across the lift | Pull straight across the lift |
| The verdict | The answer |
| Say whose work, and on what | Always say who does the work, and on what |
| Leave that one for the next slide. | We will see this on the next slide. |
| Tiredness - measured in how badly you want to stop. | (cut: a joke the reader must decode) |

## Rules

1. **One main idea per paragraph, two to four sentences, mixed in length (aim 8-20 words).** Give each claim its reason in the same sentence ("so", "because", "but", "which means"). Never run three or more very short sentences (under 7 words) in a row, and no fragments. A sentence that needs two links and a side clause is too long: split it, then join the pieces back to their neighbours with a linking word. One very short sentence is fine as the bold takeaway or as a single deliberate beat.
2. **A short `##` sub-header per beat** with its own idea (`## A Team That Falls Apart`) - skip it on a one-line beat. If the block uses `<!-- STEP -->` sentinels (simulation-linked blocks, see `docs/simulation-authoring.md`), the heading goes **after** the sentinel that opens its beat, never before - a heading before the sentinel becomes an empty beat of its own.
3. **Bold the one takeaway sentence**, standing alone, not mid-paragraph. Bold for the takeaway only - bolding everything bolds nothing.
4. **Bullet lists past two items**, even in narrative prose.
5. **Concrete analogy before the general principle** (a LEGO box, not just the formal statement) - the analogy earns the precise statement, doesn't replace it.
8. **Markdown tables render fine** (GFM, via `marked`) - use one for real tabular data, not as a substitute for rule 4's bullet lists.

## Register

The rules above shape the sentence. These shape the stance the prose takes towards the reader.

1. **Name the wrong idea first, out loud.** Most students arrive holding one. Prose that only states the correct account leaves them to notice the clash themselves, and most will not. "You would think a wider boundary holds more together. It does not." beats an unopposed correct statement.
2. **A wrong answer is welcome in the prose, not just in the feedback.** Say that a guess was reasonable and say exactly where it breaks. A beat that admits "people believed this for two hundred years" costs one sentence and buys the reader permission to have been wrong.
3. **End a beat on a hook, not a definition, and state the hook plainly.** A beat that closes on the term it just introduced is finished; one that closes on the problem the term creates pulls the reader into the next beat. Definitions belong mid-beat.
4. **Second person, present tense, for anything the reader does.** "You measured a coin, a plate, a Ferris wheel" - not "one measures" and not "students will measure".
5. **No throat-clearing.** "In this lesson we will learn", "It is important to note that", "As we have seen" - cut all of it. `docs/pedagogy.md` bans the first one outright; the rest are the same habit.
6. **Never explain by intention.** Not "the cell needed a way to keep its molecules together". Nothing in evolution wants anything. Say what survived and why: "boundaries turned up, and the lineages that had them left more descendants." People may have intentions; molecules, cells and species may not. `tools/bundle-invariants.mjs` checks for this.

=== SECTION: docs/pedagogy.md :: "Make hard words" "Questions test understanding" ===
## Make hard words easy to start on

Latin and Greek names are the main reason a chapter feels hard. Treat them as a design problem, not a memory test - `docs/glossary.md`.

- Most names are short descriptions in an old language. Show the pieces first ("platy = flat, helminth = worm"), let the learner guess the body, then reveal the name.
- Plain name first, scientific name second, then fade the plain name.
- At most 3 new names in a beat; a beat that needs more is two beats.
- Every hard word is one tap from a card (glossary.json).
- Come back to names in later lessons with a recall round, not a re-read.
- Say out loud once that the names are hard and nobody is born knowing them.

## Questions test understanding, not vocabulary recall

Every wrong `mcq-single@2` option should reflect a specific real misconception, not just be false - "C is what you get if you use the slant side instead of the perpendicular height," not "C is wrong."

=== FILE: .agents/skills/content-authoring/SKILL.md (part) ===
---
name: content-authoring
description: Use when writing or editing any lesson, block, question, module, or question-bank JSON file in this content repo. Provides the JSON conventions, the current valid content-type list, directory layout, and the self-check step - condensed from the source engine repo's own authoring guide so this repo needs no other context to author correct content.
---

# Content Authoring - CoAuthor Content Repo

## Core conventions (checked by the validator)

1. Flat over nested - arrays of small flat objects, not deep trees.
2. Enums over free text for any closed-set field (`difficulty`: `easy|medium|hard|olympiad`, `bloomLevel`).
3. One concept per file - one question = one JSON file; one lesson references its blocks via `blockRef` paths, never inline.
4. Self-describing `"type"` on every content unit - leaf block/question types are versioned (`"name@version"`, e.g. `content-block@1`); structural container types (`lesson`, `module`, `exam`, `course`) are not (`"type": "module"`, never `"module@1"`).
5. Every learner-facing string is `{ "en": "..." }` (except `poe-predict@1.prompt` and `poe-predict@1.options[].text`, which are bare strings).
6. Default to a sibling `.md` file for `markdown`/`prompt` text (`markdownRef`/`promptRef`), not inline - see "Prose in a sibling .md file" below. Write the `.md` file first, then the JSON that points at it.
7. **Chemical formulas & math in prose/questions:** Wrap every subscripted chemical formula or reaction equation in LaTeX math with upright `\mathrm{...}` and `\rightarrow` (e.g. `$\mathrm{H_2O}$`, `$\mathrm{3Fe + 4H_2O \rightarrow Fe_3O_4 + 4H_2}$`) - never write plain ASCII `H2O`, `Fe3O4`, or `->`, which print full-size digits. Note: bundle-level `misconceptions.json` strings sit outside the markdown math pipeline, so keep them plain words or Unicode subscripts (e.g. `\u2082`), not `$...$`.

Before writing that `.md` file (or an inline `markdown`/`prompt` field), read `docs/voice-and-tone.md` (not validator-checked) - `examples/blocks/*.json` model it.

### Question types

**Questions** (`registry/questions.json`): `mcq-single@2`, `numeric-value@1`, `fuzzy-descriptive@1`, `drag-match@1`, `diagram-hotspot@1`, `diagram-label@1`, `sequence-order@1`, `match-categorize@1`, `fill-blank@1`, `fill-blank@2`, `statement-judgment@1`, `semantic-descriptive@1`, `semantic-descriptive@2`, `plot-function@1`, `assertion-reason@1`, `comprehension-set@1`, `error-correction@1`, `math-workspace@1` (maths answers: steps, forms, sets, slots - see `docs/math-workspace.md`) (`equation-input@1` is banned - validate.mjs fails it; use `math-workspace@1` `expression`. `molecule-drag-match@1` is a legacy alias for `drag-match@1` - never author it, it's kept only so old content keeps loading; `structured-descriptive@1` is **deprecated - never author it**, its negation-aware keyword-pattern scorer produces unreliable grading in practice, `validators/validate.mjs` hard-fails any file still using it - convert to `semantic-descriptive@1` instead, see `docs/descriptive-questions-and-cbse-marks.md`)

See `examples/example-question-mcq.json` / `example-question-numeric.json` for the two most common shapes, and `examples/example-question-match-categorize.json` for `match-categorize@1` (`stem`, `categories`, `chips`) - classification exercises. For any other type, match existing engine-repo content - ask rather than guess at an unfamiliar one's fields.

The CBSE formats below (assertion-reason, the 2/3/5-mark and writing-skill uses of semantic-descriptive, cloze, error-correction) are school-board shapes; a non-school audience card may set them aside (`packs/audience/`).

#### `sequence-order@1`

`sequence-order@1`: ordering/chain questions - `{ id, type: "sequence-order@1", stem: {en}, items: [{id, text: {en}}], correctOrder: ["id1", "id2", ...] }`, plus optional `decoys: [{id, text: {en}}]` (extra steps that do not belong in `correctOrder`), `rateBefore`/`rateAfter`, `cardBeat`, `explanation: {en}`, `hints`. See `examples/example-question-sequence-order.json`.

#### `assertion-reason@1`

`assertion-reason@1`: CBSE Assertion/Reason format - `{ assertion: {en}, reason: {en}, correctOptionId }`, letters `a`-`d` (`optionSet: "standard5"` adds `e`). Never author `stem`/`options`; the CBSE option texts are fixed in the plugin. Optional `optionFeedback: {b,c,d}` gives per-wrong-letter feedback instead of a generic "Incorrect." - `explanation` is separate, always shown regardless of correctness. See `examples/example-question-assertion-reason.json`.

#### `semantic-descriptive@1`

`semantic-descriptive@1` is the **primary type for social-studies chapters** and CBSE 2/3/5-mark descriptive answers generally - rubric-graded free response, tiered nudge -> clue -> guided-build scaffold, optional `mode: "coach"` for a mid-lesson (vs. review/test) instance. Read `docs/descriptive-questions-and-cbse-marks.md` first. See `examples/example-question-semantic-descriptive.json` for the shape. For a maths/physics/chemistry equation, derivation, or step-by-step proof answer, set `"answerMode": "math"` and see that doc's "Math-heavy and step-by-step answers" section (`examples/example-question-semantic-descriptive-math.json` for the shape) - a single expression or equation answer is `math-workspace@1` `expression` (`equation-input@1` is banned).

#### `semantic-descriptive@2`

`semantic-descriptive@2` is the **primary type for CBSE writing-skill tasks** (notice/letter/dialogue/paragraph) - a strict superset of `@1` adding `wordLimit` (live counter + scored compliance band) and `formatChecks[]` (regex presence rules - heading/salutation/date/signature - scored with no model load). `rubric` still works exactly like `@1` for whatever content the prompt itself enumerates, and may be an empty array for a pure format/word-limit question. Read `docs/writing-skills-rubric.md` first - it is not a fallback of `@1`, it is the type for this content shape. See `examples/example-question-semantic-descriptive-v2-writing.json`.

#### `comprehension-set@1`

`comprehension-set@1` is a **shared-stimulus, multi-part question** - one passage/source/extract plus several dependent sub-items (each an ordinary question of any other registered type: `mcq-single@2`, `fill-blank@2`, `semantic-descriptive@1`/`@2`, ...), rendered as one unit and scored as a weighted composite. Not English-only - use it for CBSE reading-comprehension passages, extract-based literature questions, **and any subject's case-based/source-based questions** (an SST source note quoting Locke/Montesquieu, a geography extract, a data table with sub-questions - see `docs/question-bank-generation.md`'s "Shared-stimulus / case-based questions" section). Never author 6-8 near-duplicate standalone questions that each re-paste the same stimulus into their own `stem`/`prompt`. When planning a bank (`docs/question-bank-generation.md`), this type gets its own separate "Comprehension sets" list sized by how many distinct passages/extracts/sources the bank needs - never squeeze it into the per-topic coverage matrix as a same-shape type column, which under-covers whatever skill it represents (see that doc's section 8 for why). See `examples/example-question-comprehension-set.json` (English) and `examples/example-question-comprehension-set-case-study.json` (SST). The stimulus is original synthesis by default, same as everywhere else in this kit - only an English literature extract may quote the prescribed text verbatim in `passage`, a narrow, scoped exception, see `docs/copyright-and-sourcing.md`.

#### `fill-blank@2`

`fill-blank@2` adds an optional `options[]` per blank (renders as a fixed multiple-choice select instead of a free-text input) - use for a CBSE cloze passage ("choose the most appropriate option"), never `fill-blank@1`, for that shape. Matching/scoring is otherwise identical to `@1`. See `examples/example-question-fill-blank-cloze-mcq.json`.
#### `error-correction@1`

`error-correction@1` is the CBSE "the passage has not been edited, one error per line" editing task - `lines[]`, each `{ text, incorrectWord, correction }`; the student identifies the wrong word and supplies its fix, scored per line (half credit each for identification vs. correction). See `examples/example-question-error-correction.json`.
## Prose in a sibling `.md` file (default - do this, not inline)

Write `markdown`/`prompt` text into a sibling `.md` file and point the JSON at it with `markdownRef`/`promptRef` - **this is the default way to author prose in this kit**, not an optional alternative. Bundle-relative, same convention as `image.src`/`simulation.src` (anchored at the bundle root, not the referencing file - so `blocks/L01/blk-l01-s01.md`, never `./blk-l01-s01.md`). Same basename as the JSON, `.md` extension, same folder, is the convention.

```json
{
  "id": "blk-l02-s03",
  "type": "content-block@1",
  "markdownRef": "blocks/L02/blk-l02-s03.md",
  "authoring": { "status": "ai-draft", "flags": [], "reviewedAt": null }
}
```
```
<!-- blocks/L02/blk-l02-s03.md -->
A right triangle's two legs form the sides of two smaller squares...
```

Notes for later authors and agents go in the `.md` as an HTML comment on its own lines, e.g. `<!-- AUTHOR NOTE: why this slide exists, what to keep -->`. It renders to nothing and is never a beat. Keep it short, no `$` maths inside, and never start it with `STEP`, `CUE:` or `KEY:` (engine markers). Put it at the end of the file.

The JSON counterpart is a `"_comment"` key: a plain string (not `{en}`, it is never shown), ignored by the engine and the validator. Put one right after `"type"` (what the item shows, when to copy it) and, on a multi-part item such as `math-workspace@1`, one per part right after `"shape"` (which fields matter and why). One or two sentences, ASCII only, never the answer in words a reviewer might mistake for the key. Every item in `courses/math-workspace-showcase/` is commented this way.

Inline `markdown: { "en": "..." }` / `prompt: { "en": "..." }` (or, on `poe-predict@1`, a bare `prompt: "..."` string) still works untouched and stays valid - existing content is not migrated - but it isn't what to reach for when writing something new. Save it for a genuinely trivial one-liner that isn't worth a separate file. Inline and ref are mutually exclusive on one block: never author both `"markdown": { "en": "..." }` and `"markdownRef": "..."` on the same file - pick one; inline wins at runtime if you accidentally leave both, but the validator FAILs it either way.

## Question explanations backed by real slides

`explanation` stays the short, always-shown one-line takeaway. For a hard question that needs a real worked solution, add `explanationSlide` instead of stuffing prose into a simulation (`AGENTS.md` rule 11). **Mandatory, not optional, on any question with `difficulty: "hard"` or `"olympiad"`** - the validator hard-FAILs a `hard`/`olympiad` question with no `explanationSlide` set. For `easy`/`medium` it stays optional, same as before.

```json
"explanation": { "en": "Work done is force times displacement in the force's own direction." },
"explanationSlide": {
  "presentation": "inline",
  "blocks": [
    { "blockRef": "explanations/L02/exp-q-l02-s01.json" }
  ]
}
```

The referenced files are ordinary `content-block@1` blocks under `explanations/L0N/` (not `blocks/L0N/` - that's what keeps them out of the lesson's own flow and progress count; nothing scans directories at runtime, so a file not referenced from a question's `explanationSlide` is simply unreachable). They get `markdownRef`/`image`/`simulation` for free, same as any other block - this is the point: the explanation gets prose *and* a visual aid, without the simulation itself ever having to explain anything. `presentation`: `"inline"` (default) shows them behind a disclosure in the feedback area; `"slide"` opens a full overlay - use it for a multi-block worked solution. Validate the question file the normal way; a dangling `explanationSlide.blocks[].blockRef` is a hard FAIL, and a referenced-only-from-a-question block is never reported as orphaned.

**Never reference an `mcq-single@2` option by letter/position in `explanation`/`hints`** ("option b", "the first choice") - `options[]` shuffles for display and the UI shows no letter. Describe the option's content instead, or use its own `feedback` field (id-keyed, shuffle-safe). See `docs/question-bank-generation.md` section 3.2. (`assertion-reason@1` is exempt - never shuffled.)

=== FILE: docs/descriptive-questions-and-cbse-marks.md ===
# Descriptive Questions and CBSE Mark Schemes

`semantic-descriptive@1` is the **primary question type for social-studies content** (history, civics, geography, economics) and for any CBSE chapter whose exam leans on 2/3/5-mark descriptive answers. Plan for it from the outline stage, not as a fallback.

## Sizing the rubric to the marks

CBSE marking schemes score an answer as a checklist of distinct points - one `rubric[]` entry per mark point. Grade-10/12 board model answers are a reliable proxy for how examiners structure the same question type at grade 9; use that knowledge to shape the rubric.

- **2 marks** -> 2 rubric points.
- **3 marks** -> 3 rubric points. Common CBSE shape: "state/explain any three ___".
- **5 marks** -> 4-5 rubric points (e.g. one intro/context point + 3-4 substantive ones). A question with explicit (a)/(b)/(c) sub-parts is usually better split into separate lower-mark questions.

`accepted[]` should include real CBSE model-answer phrasing (short keyword/phrase form) for matching - `label`/`level1`/`clue` stay in your own words (never copied verbatim - `docs/copyright-and-sourcing.md`).

## Quality bar

Every string here (`label`, `level2Template`, `level3` text, `accepted[]`) is what the student learns to write in the exam - formal CBSE model-answer prose, never casual. E.g. "This ensures political power does not concentrate in a few hands," not "This basically means power doesn't just pile up with a few people."

## `level3`

Should read as one coherent model answer once built, not a keyword dump - `rubricId: null` segments carry the connecting prose, one `rubricId` segment per rubric point, in model-answer order.

**Every `accepted[]` entry must read grammatically in the blank** - the modal accepts any of them, not just the first. Substitute each into `___`, read the whole sentence, reword until all fit (same part of speech across `accepted[]` makes this easy).

**`accepted[0]` is the one the guided build writes into the blank** (`level2Template` and the `level3` segment), so it is a whole clause, never a single short token ("n", "1", "no", "both", a letter): grading matches such a token inside a wrong answer too. bank-lint WARN `sd-accepted-token`, FAIL `sd-accepted-generic` when every entry of a list is one.

**A numbered list in `prompt`:** the instruction goes before the list, or a blank line follows the last item; a line straight after the list is drawn inside its last item.

## `mode`: coach vs. full-answer

- Omitted / `"full-answer"` (default): free-text answer, graded, then scaffolded. Use for **end-of-lesson review and test/exam bank questions**.
- `"mode": "coach"`: skips straight to the guided fill-the-blanks build (`level3` required). Use for a **question embedded mid-lesson**, right after the concept is taught - the student co-builds the answer instead of composing it unprompted.

```json
{
  "id": "q-l02-s05",
  "type": "semantic-descriptive@1",
  "mode": "coach",
  "prompt": { "en": "..." },
  "rubric": [ /* same shape either way */ ],
  "level3": [ /* required in coach mode */ ]
}
```

Common pattern: author one rubric + `level3` for a concept, reference it from two question files differing only in `mode`/placement - a `"coach"` instance wired mid-lesson, a `"full-answer"` instance held for review/test bank. Don't duplicate every question this way - most of a chapter's embedded questions should be distinct concepts; review/test-bank questions can draw more broadly.

## Hard numerical/derivation answers: `explanationSlide`, not a longer `level3`

`level3`'s guided-build is for reconstructing a *prose* model answer - it isn't the place for a multi-step numerical derivation. When a question (this type or any other) needs that, add `explanationSlide` instead of stretching `explanation` into a wall of text: one or more ordinary blocks under `explanations/L0N/`, each with real `markdownRef` prose and, if it helps, a `simulation` - see `SKILL.md`'s "Question explanations backed by real slides" section. This is also the answer to where a worked derivation's *diagram* goes: attach it to the explanation slide, never to the question's own `simulation` field (a simulation only labels - `AGENTS.md` rule 11).

See `examples/example-question-semantic-descriptive.json` for a full worked shape.

## Math-heavy and step-by-step answers: `answerMode` and `expectedMath`

`semantic-descriptive@1` is also the type for a step-by-step maths/physics/chemistry proof or derivation, not just prose - one `rubric[]` point per step, same sizing rule as above (a 4-mark derivation gets 4 rubric points, one per step). The student writes their whole derivation as one free-text answer, one step per line - the scorer already splits on line breaks and scores each rubric point against whichever line(s) match best, so steps don't need to be in a fixed order or format.

For such a question, set `"answerMode": "math"` on the question. This turns on the subscript/superscript toolbar and equation composer for the student and enables symbolic-equivalence scoring below. Leave it unset (or `"text"`) for prose answers - everything else in this doc still applies unchanged.

Optionally add `expectedMath` (a LaTeX string) to a rubric point that is itself a single equation/inequality the student states directly (not a step that requires the reader to expand or simplify to verify). If the student's answer contains a `$...$` span that matches it up to reordering (commutative Add/Multiply), that point scores full credit regardless of exact wording or term order. **This checks reordering, not algebraic simplification** - `(x_1-x_2)^2` and `(x_2-x_1)^2` are NOT recognized as equivalent (that needs expansion), and `x_1^2 - 2x_1x_2 + x_2^2` is NOT recognized as equivalent to `(x_1-x_2)^2` either. Only add `expectedMath` to a step where the real risk is reordering/relabeling, not one that requires verifying an expansion - leave those to `accepted[]`/`level2Template` like any other rubric point (the scorer's embedding match already handles paraphrased-but-correct prose well).

Variable naming in `expectedMath`: use `v_1`, `x_2` (LaTeX subscript) for a subscripted variable. Do not use an un-subscripted multi-letter name like `KE` - the scorer reads adjacent letters as multiplication (`K * E`), not one symbol.

**Step-chain check (automatic, nothing to author).** An `expectedMath` match only proves the target equation appears somewhere in the answer, not that the derivation getting there is sound - each line of an inequality chain can be true on its own even when it does not actually follow from the line before it, so a dropped term partway through can still land on every checkpoint's correct target. The scorer also checks each consecutive pair of `$...$` spans for a recognized move (same quantity added/subtracted both sides, both sides scaled by the same factor, squaring/rooting both sides, or a zero-delta restatement/factoring). A checkpoint keeps its automatic full-credit match only if every span before it in the answer is unbroken this way; otherwise it falls back to the normal `accepted[]`/embedding scoring for that point and the student sees a caution pointing at the first broken or unparseable step. This is a fixed small set of recognized moves, not a full proof checker - a valid step outside that vocabulary can get flagged as unverified, and a rubric that branches into independent sub-derivations rather than one straight chain is not a good fit for it. It only ever withdraws the automatic shortcut, never scores lower than the normal tiers would.

Only `$...$` spans that are themselves a full relation (`=`, `<`, `<=`, `>`, `>=`) count as chain steps. A bare quantity named inline mid-sentence - e.g. "Adding $4x_1x_2$ to both sides" - is not a step and is skipped, not compared against its neighbors. A student is free to name intermediate quantities this way without it looking like a broken link.

**Never use `expectedMath` on a geometry rubric point.** The equivalence/step-chain checks above run on a real algebra engine that reads `AB`, `\angle ABC`, `\triangle ABC \cong \triangle PQR` as algebra, not synthetic-geometry notation - `AB = AC` parses as the product `A*B = A*C`, and `\angle`/`\triangle`/`\parallel`/`\perp` are not recognized commands at all. This can produce a false "could not be checked" caution on correctly written geometry notation, or (for a proportion step like `AB/PQ = BC/QR`) a false "broken step" on a genuinely correct proof, since every letter becomes its own free variable to the checker. Grade geometry proofs (angle-chasing, congruence, similarity, circle theorems) on the plain `accepted[]`/embedding tier only - either omit `answerMode` or set it to `"math"` purely for the equation-toolbar convenience, but do not add `expectedMath` to any rubric point whose target is a geometric relation rather than an algebraic one. For the figure a geometry question needs, and how a student types angle/degree/triangle symbols in their own answer, see `docs/geometry-diagrams.md`.

**Numeric-consistency check (automatic, nothing to author).** Any rubric point graded on the plain accepted[]/embedding tier - which for a geometry proof is every point, per the rule above - also requires the number named in the matched accepted[] phrase to appear in the student's matched text, including inside a `$...$` span. A sentence embedding alone cannot tell "...= 180 - 135 = 45" from a student's own "...= 180 - 135 = 35" apart (near-identical wording, different digit) and would otherwise score the wrong one as a full match. Write the correct number as a digit in accepted[] (not spelled out in words) - spelled-out numbers are not recognized.

**Notation/spacing variants are the scorer's job, not yours.** accepted[] does not need a spacing variant per expression ("x^2+y" vs "x^2 + y") or both a LaTeX and Unicode form for the same symbol ("\sqrt{2}" vs the Unicode root sign) - matching normalizes both before comparing. Just keep each accepted[] entry in the exact final form a correct answer would state it.

See `examples/example-question-semantic-descriptive-math.json` for a full worked shape (AM >= GM, 4 steps, two using `expectedMath` and two relying on `accepted[]` - read its README.md entry for which is which and why).

`answerMode`/`expectedMath` are additive - not shown in `examples/example-question-semantic-descriptive.json` since that example is prose-only, but allowed alongside the fields shown there.

## Verify the rubric itself, not just the prompt

Three real grading complaints, all from rubrics that looked reasonable on first read:

- A checkpoint asserted a fact specific to the given figure/numbers (which arc is reflex) that was backwards for this question's own diagram - recompute claims like "which arc/root/case applies" from the actual given diagram/numbers before writing accepted[], don't pattern-match a remembered theorem phrasing.
- A "prove that ___" prompt named no method, but the rubric only recognized one (coordinate geometry) - an equally valid alternate proof (synthetic) matched no checkpoint. Name the method in the prompt if you require one; otherwise accepted[] must recognize other standard methods' milestones too.
- A step usually *shown* by the working (terms silently dropped after a full expansion) rather than *stated* ("cancels to 0") had accepted[] built around only the verbal phrasing - add an entry for the computational form too when a step is normally demonstrated, not written out.

Before calling a rubric done, mentally grade the most likely correct *alternate* answer against it, not just the one you drafted the rubric from.

=== FILE: docs/copyright-and-sourcing.md (part) ===
# Copyright & Originality - Content Authoring

Applies to every file you write.

## Text

Chapter source (`.txt`/`.pdf`) is reference material only - what concept to teach, what examples/numbers to use, never text to reproduce. Every `markdown`/`prompt`/`stem`/`explanation` field is your own synthesis, in your own structure. Sentence-by-sentence paraphrasing is not synthesis - restructure around the pedagogical shape (POE, worked example) rather than the textbook's paragraph order.

**Author's own material** (`bundle.json` `"sourceOwned": true`, set by the operator when the source is the course author's own slides or notes): close paraphrase is allowed, and the author's terms, definitions, examples and wording may be kept. Still restructure for the slide shape (POE, beats). Anything inside it the author did not create (a published figure, a dataset, a quoted paper) is third-party: cite it (author, year, title, table or figure, licence) in `FIGURES.md` or the log, and redraw figures as below. Without the flag, treat every source as third-party.

## `comprehension-set@1` passages - still original synthesis, one narrow exception

Not English-only - CBSE SST/Science case-based questions (a Locke/
Montesquieu source note, a geography extract) use the same shared-stimulus
shape. Write your own original passage/source note, same as any other
field in this doc - never lift a real article, textbook paragraph, or other
publication into `passage`, even paraphrased.

**Exception: English literature extracts** may quote the actual prescribed
poem/story verbatim in `passage`/`extract` (a stanza's imagery, a line's
device has no paraphrase that asks the same question) - the one place in
this kit a verbatim quote is expected. Doesn't extend to an SST/Science
source dressed up "extract-like"; that still needs original synthesis.

- Quote only the minimum needed (a 3-4 line stanza / one-paragraph excerpt),
  never a whole poem/story.
- Never self-mark `"human-approved"` (rule 5) - flag length uncertainty via
  an `authoring.flags` entry for human review.
- Everything else (the `items[]` sub-questions, `explanation`) is still your
  own synthesis.

## Diagrams and images

Never extract/redistribute a textbook's own illustrations. Generate a new, original SVG/description, or source an openly-licensed equivalent (e.g. CC-BY Wikimedia Commons) and record its source/license.

This also applies to `FIGURES.md` (`AGENTS.md` rule 8): its entries are your own description of a figure's layout/content, in your own words, for later stages to work from - never a cropped image, a copied caption, or another reproduction of the source page.

Real places and events (geography, disasters): a real, licence-recorded photo (source URL, author, licence in `media/*.source.md` or the log); never a generated "photo" of a real event. Generated illustrations only for concepts.

Maps: India's border only from the Survey of India layer (`simulations-kit/vendor/geo/SOURCES.md`); an image of a map of India must match Survey of India maps too - do not use a third-party map image unless its source says so.

=== BUNDLE INFO ===
bundle bank2-english, sha256 5e3e8d71f65509fc. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank2-questions.md (8410 chars)
- AGENTS.md (part: -"Before you write anything" -"What you don" -"Hard rules" items 6,7,8,10,11,12,13,14,15,16,17,18) (3537 chars)
- docs/question-bank-generation.md (part: -"Run a bank" -"1. Source" -"2. Plan" -"5. Assemble" -"6. Validate" -"7. Export" -"10. Maths" +"2.1 Stay" +"2.5 Olympiad" +"5.1 Practice") (28615 chars)
- docs/voice-and-tone.md (part: -"Terse (avoid)" -"Warm (aim for)" -"Character speech" -"Audio narration" -"Rules" items 6,7) (6772 chars)
- docs/pedagogy.md :: "Make hard words" "Questions test understanding" (948 chars)
- .agents/skills/content-authoring/SKILL.md (part: -"Directory layout" -"Valid content types" -"Attaching a static image" -"Simulations that advance" -"When you need something" -"Self-check" -"Question banks (`question-bank@1`)" +"Question types" -"Graphs: `plot-function@1`" -"Geometry figures") (12511 chars)
- docs/descriptive-questions-and-cbse-marks.md (11664 chars)
- docs/copyright-and-sourcing.md (part: -"Verification pipeline") (3113 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
