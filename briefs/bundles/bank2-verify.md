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

=== FILE: briefs/bank2-verify.md ===
# Stage B2-verify - Answer-check one batch of bank questions

Target: the question ids in the invocation's `Target:` (written by Stage B2, not yet verified). You did not write them: solve each one yourself before you trust its key. Output: fixes to `courses/<Bundle>/questions/bank/<id>.json` (and its `explanations/bank/` slide) where wrong, and one mark per id in `courses/<Bundle>/BANK-VERIFY.md` through the tool (never edit that file by hand).

## Read

1. BANK-PLAN.md's header and scope (`head -20 courses/<Bundle>/BANK-PLAN.md`), its `## Source notes` (`node tools/doc-section.mjs courses/<Bundle>/BANK-PLAN.md "Source notes"`), and the plan lines of your ids only: `grep -A1 -E "^- (<id>|<id>|...) " courses/<Bundle>/BANK-PLAN.md` (the line and its `intent:` line): the assumptions every answer must use (g, ignore air or friction, rounding, constants, units). Use the constants the plan line or the stem states; where they disagree, the plan wins (fix the stem and key). Where neither fixes a constant the answer needs, leave that question unmarked and report it. Never read its `## Comprehension sets` or `## Writer targets` section or any other plan line: they may hold answers.
2. `node tools/doc-section.mjs docs/question-bank-generation.md "3.4 Quantitative"`, `"8.1 Table"`, `"3.2 Never"`, `"3.3 Wrap"`.
3. FIGURES.md entries only if a stem cites one.

## Write-scope

The question files of your ids and their explanation slides, `BANK-VERIFY.md` (only via `tools/blind-solve.mjs mark`), `build/`. No other question, no BANK-PLAN.md, no bank index, nothing on the lesson track.

## Procedure

1. Blind first: `node tools/blind-solve.mjs show --bundle <Bundle> --bank --ids <id,id,...>` prints stems, choices (shuffled, under labels), passages and tables with the keys stripped; each item says its answer format. Solve every item from the stem alone, using the plan's assumptions; write your answers to `build/scratch/<Bundle>/verify-<first id>.json` as `{ "<item id>": "C", "<item id>": 12.5, "<item id>": "TFTT" }` (plot-function: `"2*x + 1"` or points; math-workspace `<id>#<part>`: LaTeX, roots list or slots object, as show says) BEFORE you open any question file. Never read `build/scratch/<Bundle>/blind-map-*.json`.
2. `node tools/blind-solve.mjs grade --bundle <Bundle> --bank --ids <ids> --answers @build/scratch/<Bundle>/verify-<first id>.json`. For each MISMATCH: re-derive it slowly. A KEY-FORM line: the key breaks its own `form` rule; fix the key. If the key (or `expectedValue`, `tolerance`, `unit`, a constant, a table cell, an option) is wrong, fix the file and its explanation; if your answer was wrong, correct your answers file. Grade again until PASS.
3. Source: for every key, find the chapter line that supports it (`grep -n "<phrase>" courses/<Bundle>/source/*.txt | head -5`, or `node tools/find-source.mjs "<claim>" --bundle <Bundle>`) and add it to the answers file as `"_src": { "<item id>": "<file>:<line> <the line's own words>" }`: quote the line (within 3 lines of the number you give), never your working or a paraphrase; a computed answer cites the line of the rule or data it uses. A rule taught only in a lesson: cite the lesson block or lesson question (`blocks/L02/blk-l02-s04.md:7 <its words>`), never a bank item or bank slide. A table cell: `<file>:<line> <cell> (heading: <column and row headings>)`. A formula line: quote it exactly as the source text has it (extracted text may lose symbols: quote the words that are left). A key no chapter line states (pure arithmetic, a puzzle): no `_src`; mark it with a `--hand` note that says how you checked it. `grade` prints `SRC <id>` and `mark` refuses a cite whose file, line or words do not hold. Grade again. A key the source does not support, or contradicts: fix it (FIXED) or leave the id unmarked and say why; never mark it PASS. `mark` refuses a gradable id without `_src`.
4. Then open each file of the batch, including the types `show` lists as "check by hand", and check (also flag a clone of a lesson item: only numbers or names changed from a lesson question; `node validators/bank-lint.mjs --bundle <Bundle> --ids <ids>` lists `lesson-clone` candidates): the stem states every assumption the answer needs; the unit and constants match the plan; tolerance per 3.4; exactly one defensible option; tables per 8.1 (header units, no column giving the answer away, numbers consistent with the stem); the explanation reaches the key; descriptive rubrics match the model answer; every key fact is in the chapter or a lesson block; learner words come from the chapter, in the explanation `.md` slides too. Fix what is wrong, by Edit only (no script, sed or heredoc on a question file). Read the batch's files in one call (`cat` them together), not one step per file: every step re-sends your whole context. Then `node tools/bank-check.mjs --bundle <Bundle> --ids <ids>`: fix every FAIL. Run it again (on the ids it names) after any fix: a reworded item can become an exact repeat of a lesson question (bank-lint compares numbers). Any edit after a grade: run show and grade again. Exception, a metadata-only edit to an already marked item (topic, topicId, chapterId, estimatedTimeSec, practice, difficulty, tags, authoring, or hint wording that keeps every number): `node tools/blind-solve.mjs restamp --bundle <Bundle> --bank --ids <id> --meta-only "<what changed>"` re-records the hash (it refuses any other change; add `--baseline <copy of the file as verified>` if the item was marked before the verified copy was kept in build/scratch/<Bundle>/blind-solve/). `FAIL engine` (from bank-check, blind-solve or mw-lint: the engine math core is missing): stop, report `OPERATOR: FAIL engine: export COAUTHOR_ENGINE=<coauthor checkout>` and end; never pass `--no-engine` (the operator's override) and never solve math-workspace items by hand instead.
5. Mark: `node tools/blind-solve.mjs mark --bundle <Bundle> --bank --ids <ids> [--fixed "<id>: what changed; ..."] [--hand "<id>: what you checked and the source line; ..."]`. It validates each file, refuses a gradable question without a passing grade since its last edit or without `_src`, a hand-checked id without a real `--hand` note (what you checked and the source line; "verified" or "ok" is refused), then appends PASS or FIXED lines. Fix every refusal and mark again. Its last line is the `verified` check for those ids.
6. Check: mark's last line must say `verified: PASS` (after a later edit: `node tools/blind-solve.mjs verified --bundle <Bundle> --bank --ids <ids>`; no `--ids`: the whole bank). Never write BANK-VERIFY.md, a question file or an answers file with a script.

Do not rewrite a correct question for style. A question you cannot make right without changing what the plan line asks: leave it unmarked and say why in the report.

Escalation: a key you and the writer's file still disagree on after one fix round (yours re-derived, the file re-checked against the source): leave it unmarked and report `DISPUTE <id>: <your answer> vs <key>; <source line>`. The lead parks it (`--park b2-verify:<id> "dispute"`); once the rest is done the operator unparks the dispute list and runs it once with a stronger model, which settles only that list.

Report (START-HERE.md section 3) as: the `verified` PASS line, then one line per question set: `VERIFY <first id>..<last id>: PASS n/n; fixed: <id> (what), ...; unmarked: <id> (why)`. Then `LOG TEXT: none`. Fixed 0 across a batch is fine only when every key has its `_src`.

=== SECTION: docs/question-bank-generation.md :: "3.2 Never" "3.3 Wrap" "3.4 Quantitative" "8.1 Table" ===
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

=== BUNDLE INFO ===
bundle bank2-verify, sha256 eb222a44763a352c. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank2-verify.md (7497 chars)
- docs/question-bank-generation.md :: "3.2 Never" "3.3 Wrap" "3.4 Quantitative" "8.1 Table" (6855 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
