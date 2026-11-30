# Playbook: Chapter Source -> Published Question Bank

Procedure for turning a textbook chapter into a `question-bank@1` file
(`courses/<bundle>/banks/bank-<bundle>.json`) - a pool of questions sourced
from the chapter itself, never paraphrased from an already-authored
lesson's own slides.

## Run a bank (operator)

The kit alone runs a bank; no other prompt or recipe is needed.
0. Maths banks (math-workspace items): set `COAUTHOR_ENGINE=<path to the coauthor checkout>` first
   (`node tools/operator/doctor.mjs` says whether it is found). Without it the maths rules do not
   run: `orchestrate --bank` prints `ORCH-STATUS: STOPPED engine-missing` and dispatches nothing,
   bank-check and bank-close gate 3 FAIL. Overrides are the operator's only: `export
   KIT_ALLOW_NO_ENGINE="<why>"` (orchestrate, bank-check, blind-solve, mw-lint `--no-engine`), and
   `bank-close.mjs --no-engine "<why>"` (logged). An agent never passes `--no-engine`.
   A unit parked with an `operator:` reason (plan, tool or engine defect) is never re-dispatched:
   `--status` and COMPLETE print an `operator:` line; fix it, then `--bank --unpark <key>`.
0b. The chapter source must be inside the bundle before B1: `courses/<b>/source/` holds the PDF and its `.txt`
   (`pdftotext -layout`), and BANK-NOTES `Source:` names only those files (bundle-relative). Otherwise
   `orchestrate --bank` prints `ORCH-STATUS: STOPPED source-missing` with the fix and dispatches nothing
   (checked until BANK-PLAN.md exists).
1. Optional: write `courses/<b>/BANK-NOTES.md` (section 2.0): size, olympiad
   count, sources, app-check types, banks not to repeat, notes.
2. `node tools/staged-generation/orchestrate.mjs --harness <claude-code|opencode|antigravity> --bundle <b> --bank --auto`
   in one live session (other layouts: add `--repo <dir holding courses/>`).
   It runs B1 plan, B2 write, B2-verify, B3 assemble and B4 spot check, a
   fresh agent per unit, and ends COMPLETE with the B5 command.
   Progress: `--bundle <b> --bank --status`. After a quota stop:
   `node tools/staged-generation/continue.mjs --bundle <b> --bank`.
3. `node tools/staged-generation/bank-close.mjs --bundle <b> --approve-by "<who>"`:
   gates 1-5, approve + register, app check (tools/bank-app-check.mjs),
   log section (with the app-check line and each gate's first-run result). Without `--approve-by` it checks and stops at READY TO APPROVE.
   COMPLETE is not the end: run bank-close; never `approve.mjs` on a bank (`approve.mjs --bank/--all` refuses an unclosed bank; `--status` flags APPROVED-BUT-UNCLOSED).
   Several banks at once in Antigravity (typed `/swarm`, one worker per module, about 3x faster, not cheaper):
   `docs/antigravity-swarm-banks.md`. Antigravity banks: writers Hydrogen, verifiers Neon, never the writer.
4. Read `courses/<b>/build/bank-run.json` (units, agents, wall time,
   retries, first-pass failures per gate) and the `## Stage B5` log
   section. Cost in USD: your harness's own meter (`/cost`).
A key dispute (B2-verify `DISPUTE` line) is parked; when the rest is done,
unpark that list and run it once with a stronger model.

Separate track from `docs/generation-playbook.md` (lessons) - never touches
`OUTLINE.md`/`lessons/`/`blocks/`/`simulations/L0N/`. Staged-generation:
`docs/staged-generation.md`'s "Bank track" (`node tools/staged-generation/
next.mjs --bank`): B1, B2, B2-verify, B3, B4 (agents), B5 (script). Two invocation modes:
- **Standalone**: fresh session, chapter source only, or source + an
  existing `FIGURES.md` from a prior lesson run on the same bundle. No
  lessons required.
- **Combined**: same session also producing that chapter's lessons, any
  order.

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

## 5. Assemble the bank index

`courses/<bundle>/banks/bank-<bundle>.json`:

```json
{
  "id": "bank-<bundle>",
  "type": "question-bank@1",
  "subject": "<subject>",
  "grade": <grade>,
  "title": { "en": "<Chapter title> - Practice Question Bank" },
  "questions": [
    {
      "ref": "questions/bank/q-bank-014.json",
      "type": "mcq-single@2",
      "topicId": "photosynthesis-inputs",
      "difficulty": "medium",
      "weight": 1,
      "estimatedTimeSec": 75
    }
  ],
  "authoring": { "status": "ai-draft" }
}
```

**Bundle with lessons: the bank is its practice pool.** Set `chapterId` to
the lessons' own `chapterId`, and give every entry `afterLesson` (lesson path
as in manifest.json `lessons`, e.g. `lessons/les-05.json`): the lesson that
first teaches the LAST idea the question needs, judged per item from the
lessons' blocks and questions (not the topic name, a fixed topic->lesson
table, textbook order or a script; `tools/bank-afterlesson.mjs` lists each
item's key terms and the first lesson using each; olympiad items are not
checked, read them yourself); practice offers the question once that
lesson is done. Every lesson gets >= 4 entries, none
more than 40% (bank-lint FAIL `lesson-spread`). Without
either, practice never offers it. A question joining two lessons takes the
later one. Lessons that disagree on `chapterId`: leave it out and report
both values; never pick one.
Bank first: once a bank entry is offered for a lesson (its `afterLesson`,
or its `chapterId` without one), daily/weekly practice drops that lesson's
own questions; lessons no entry covers keep theirs. To always mix both, set
manifest.json `"practice": { "bankFirst": false }`. Tests are unaffected.
**No lessons: `chapterId`/`chapterIds` are optional - fine to leave out of an AI draft.**
Set one only if the real curriculum chapter id(s) are already confidently
known (e.g. from this bundle's own lesson-track `OUTLINE.md`) - `chapterId`
for one, `chapterIds` (array) for several, never both. Otherwise leave both
unset; a human reviewer associates the bank with real chapter id(s) later
via authoring-app. See `examples/example-bank-multi-chapter.json` for the
`chapterIds` shape.

Concept-bank items (P-142 audit; also any bank MCQ):
- Swap test: a new setting, the key in plain words, not the slide's. One angle per item per lesson.
- No test-wise cues: the key is not the longest or the only option with a different first word; the stem never echoes the key; no joke options or reasons.
- A decoy or distractor is false in every reading. No fact beyond the item's lesson. A toy-model rule is scoped: "In the <model>, ...".
- A fresh reviewer reads the science before fixes: a blind solve checks keys, not science.

See `examples/example-bank.json`.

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

## 6. Validate

```
for f in courses/<bundle>/questions/bank/*.json courses/<bundle>/explanations/bank/*.json courses/<bundle>/banks/*.json; do
  node validators/validate.mjs "$f"
done
```
Fix every error, then `node validators/bank-lint.mjs --bundle <bundle>`:
fix every FAIL, fix or explain each WARN. The validator can't catch a technically-valid but
unconsidered `weight`/`estimatedTimeSec`, or an `explanationSlide` that's
really one dense block - re-read the assembled bank once for both.

## 7. Export

```
node tools/export-course.mjs <bundle> <dest-dir>
```
Same tool as `docs/generation-playbook.md` step 8 - `banks/` is picked up
automatically alongside `modules/`/`lessons/`/`tests/`.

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

## 10. Maths banks

Read with sections 2-5. Maths banks feed the Lamp Trail daily walk (one
short item per ~330 px window on a phone), so item shape matters as much as
the key.

### 10.1 Type mix (per topic, >= 6 items)

- 3 `numeric-value@1` (integer answers, stem <= 25 words);
- 2 `mcq-single@2` (short options; fractions, surds, pi forms and expressions
  as `$...$` options);
- 1 of `statement-judgment@1`, `match-categorize@1` (<= 6 chips, <= 16
  chars each), `plot-function@1` (2-3 points, snap 1, easy).
- Per chapter: 1-2 `sequence-order@1` (proof or method order, <= 4 short
  steps) and 1 `comprehension-set@1` word problem, both `weekly`.
- Caps replace the ~40% rule: numeric <= 45%, mcq <= 40% of the bank.
- Difficulty 60/30/10; hard items get an explanationSlide and are `weekly`.
  Plus the olympiad tier: 5 `olympiad` items per module, tagged `test`
  (section 2), outside the 60/30/10.
  Daily >= 70% of each topic.
- At most 1 `assertion-reason@1` per topic. No `semantic-descriptive@1` in
  practice banks (tests only, tag `test`).
- Figures: `diagram` for geometry, `graph` for given points and curves;
  plot only what the stem gives.

### 10.2 Item shape

- Stem <= 25 words, one idea, numbers inline. One skill per item: a
  multi-step problem is a 2-3 part `comprehension-set@1` (weekly).
- Numeric: integer or terminating decimal; state rounding; tolerance 0 for
  integers, half a unit for rounded values, or `dp: n` with the exact value (3.4). Negative answers only
  where the chapter needs them.
- Mcq: 4 options, each <= 32 rendered characters or a single `$...$`. The
  key is not the longest. Each distractor is a real slip (sign error,
  forgot to square, added denominators, used diameter for radius).
- "Name the slip" feedback on numeric: `wrongValues: [{ value,
  tol?, feedback: { en } }]` (one line per common wrong answer; a wrong
  answer within tol shows that feedback). Recommended for every numeric
  item, science and SST too (1-2 entries); linted WARN `numeric-wrongvalues`.
  The key is `feedback`, never `note` (the engine shows only `feedback`);
  an entry with no feedback text is linted FAIL `wrongvalue-feedback`.
  Hints, explanation and per-option feedback: section 3.5.

### 10.3 Never

- A decimal for a fraction answer ("give a decimal or fraction", 0.333 for
  1/3) on a plain number field. A fraction answer is `numeric-value@1` with
  `answerForm: "fraction"` (keypad with a fraction bar; 3/4, 6/8 and 0.75
  score the same): `expectedValue` at full precision (0.5555555555555556)
  or a small tolerance (0.001). Surd and pi answers stay `mcq-single@2`
  with exact `$...$` options. bank-lint FAIL `numeric-fraction` (skipped
  with `answerForm: "fraction"`).
- A coordinate, expression or exact form folded into one number: "sum of
  its coordinates", "find p + q", "find k^3 + 10", "the area is pi/k, find
  k", "the denominator q". Ask one coordinate, or use mcq with the full
  form. bank-lint WARN `encoded-answer`.
- `equation-input@1` anywhere (banned in banks and lessons; validate.mjs
  fails it). Expressions in lessons: `math-workspace@1` `expression`.
- `math-workspace@1` in a bank except tagged `weekly` or `test` (it is
  tall, shows live ticks and its own hints; docs/math-workspace.md).
- A non-integer `expectedValue` with tolerance 0 (bank-lint FAIL
  `numeric-tol0`; with `answerForm: "fraction"` tolerance 0 is fine when
  `expectedValue` is a fraction at full precision; with `dp` it is fine).
- Unwrapped `^`, `\frac`, `\sqrt` (3.3; bank-lint WARN `unwrapped-math`),
  including units: `$\text{cm}^2$`, not `cm^2`.
