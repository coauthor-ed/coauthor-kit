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

=== FILE: briefs/bank4-check.md ===
# Stage B4 - Spot check the assembled bank

Target: the bank (B3 done). You did not write or verify it: check a fixed sample. Output: one `## Stage B4 - Bank spot check` section in GENERATION-LOG.md, and a reopen for any wrong key.

## Read

1. `head -20 courses/<Bundle>/BANK-PLAN.md` and its Source notes: `node tools/doc-section.mjs courses/<Bundle>/BANK-PLAN.md "Source notes"`. Never its Writer targets or Comprehension sets.
2. `node tools/doc-section.mjs docs/question-bank-generation.md "3.1 Grade"` and `"3.4 Quantitative"`.

## Write-scope

GENERATION-LOG.md (only via `tools/log.mjs add`), BANK-VERIFY.md (only via `tools/blind-solve.mjs reopen`), a question file or its explanation slide for a register fix only (by Edit), `build/`. Never BANK-PLAN.md or the bank index.

## Procedure

0. A command here fails on something outside this write-scope (the plan, the bank index, a missing tool or engine): park your own unit, `node tools/staged-generation/orchestrate.mjs --bundle <Bundle> --bank --park b4:check "operator: <what failed and what to fix>"`, report `OPERATOR: <same text>` and end. Never rename, move or delete a verified question.
1. Sample: `node tools/staged-generation/bank-close.mjs --bundle <Bundle> --pick` prints 20 ids.
2. Blind: `node tools/blind-solve.mjs show --bundle <Bundle> --bank --ids <the 20>`; solve each from the stem alone and write your answers to `build/scratch/<Bundle>/check-b4.json` BEFORE you open a question file. Then `grade` with `--answers @build/scratch/<Bundle>/check-b4.json`.
3. Per id, open the file and its BANK-VERIFY.md line (`grep "^- <id> " courses/<Bundle>/BANK-VERIFY.md | tail -1`): the key is right (re-derive every mismatch); the source line says it; one defensible option; register per 3.1; the explanation reaches the key.
3b. Clones: `node validators/bank-lint.mjs --bundle <Bundle> --verbose | grep lesson-clone`; a sampled id there that only changes a lesson question's numbers or names: rewrite it (step 5).
4. A wrong key, value, unit or constant: do not fix it. `node tools/blind-solve.mjs reopen --bundle <Bundle> --bank --ids <id> --why "<what is wrong; the source line>"`. It reopens that item and its whole topic for B2-verify (the writer's batch is suspect).
5. A register fault (a long sentence, an off-chapter word, an absurd distractor) with a right key: fix it by Edit (never a script). The edit un-verifies the item, so B2-verify re-checks it; say so in the log. Only a metadata edit (topic, topicId, chapterId, estimatedTimeSec, practice, difficulty, tags, authoring, hint wording with the same numbers) can be kept verified: `node tools/blind-solve.mjs restamp --bundle <Bundle> --bank --ids <id> --meta-only "<what changed>"`; it refuses anything else.
6. Log: `node tools/log.mjs add --bundle <Bundle> --stage "B4 - Bank spot check" --model "<name>" "<text>"`: the 20 ids; per id OK, WRONG KEY (reopened) or FIXED (what); counts.

Report (START-HERE.md section 3) plus: `B4: <n> OK, <n> wrong key (reopened: <ids>), <n> register fixes`.

=== SECTION: docs/question-bank-generation.md :: "3.1 Grade" "3.4 Quantitative" ===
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

=== BUNDLE INFO ===
bundle bank4, sha256 263d1cd7f46a8433. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank4-check.md (3029 chars)
- docs/question-bank-generation.md :: "3.1 Grade" "3.4 Quantitative" (8842 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
