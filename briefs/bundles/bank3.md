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

=== FILE: briefs/bank3-assemble.md ===
# Stage B3 - Assemble and validate the bank

Target: the bank; every planned question has its file and is answer-checked (BANK-VERIFY.md, Stage B2-verify). Output: `courses/<Bundle>/banks/bank-<Bundle>.json`, validation clean.

## Read

1. `node tools/doc-section.mjs docs/question-bank-generation.md "Assemble"` (and the mark-value table it points to).
2. `examples/example-bank.json`, `examples/example-bank-multi-chapter.json` (shapes).

## Write-scope

`banks/bank-<Bundle>.json`, GENERATION-LOG.md, `build/`. Question files only to fix a validator error. Nothing on the lesson track.

## Procedure

0. `node validators/bank-lint.mjs --bundle <Bundle>` first. A FAIL: fix that question file, do NOT write the bank, and report `RE-VERIFY: <ids>` (the edit un-verifies it; the next run re-checks it, then B3 runs again). WARN lines go in your report as they are. A FAIL you may not fix from this write-scope (a BANK-PLAN.md defect such as `planned-missing` for ids that are not files, `cs-id-*`, a missing tool): park your own unit, `node tools/staged-generation/orchestrate.mjs --bundle <Bundle> --bank --park b3:assemble "operator: <rule and what to fix>"`, report `OPERATOR: <same text>` and end. Never rename, move or delete a verified question file to make a check pass.
1. `type: "question-bank@1"`; one `questions[]` entry per planned question with `{ ref, type, topicId, difficulty, weight, estimatedTimeSec }` copied from that question's file, plus `practice` copied from its plan line's 5th field (daily | weekly | test; a line without one: leave `practice` out, the default applies; bank-lint `practice-plan` checks the copy). `weight` from the mark-value table (it lives only on the bank entry); for `comprehension-set@1`, the SUM of that file's `items[].weight`.
2. If the bundle has lessons: `chapterId` = the lessons' own `chapterId` (copy it; none if they have none). Lessons that disagree (bank-lint `chapter-ids`): leave `chapterId` out and report both values; never pick one. Every entry gets `afterLesson`: the lesson path as in manifest.json `lessons` (e.g. `lessons/les-05.json`) that first teaches the LAST idea the question needs, judged per item from the lessons' blocks and questions (the method its explanation uses counts: a sum/difference pair solved by adding equations needs the elimination lesson). `node tools/bank-afterlesson.mjs --bundle <Bundle>` lists, per item, its key terms and the first lesson that uses each: a hint to check, not an answer. Never a fixed topic->lesson table, never textbook order, never a script that writes the index. A question joining two lessons takes the later one; every lesson gets >= 4 and none more than 40% (bank-lint FAIL `lesson-spread`; under 6 is a WARN); bank-lint WARN `after-lesson-early` names an item whose key term first appears after its afterLesson. Practice picks a bank question only after that lesson (or, without `afterLesson`, that chapter) is done. No lessons: `chapterId`/`chapterIds` only if confidently known, otherwise leave them out for a human.
3. Validate: `node validators/validate.mjs --quiet courses/<Bundle>/questions/bank/*.json courses/<Bundle>/explanations/bank/*.json courses/<Bundle>/banks/*.json`. Fix every error. Then `node validators/bank-lint.mjs --bundle <Bundle>` again: fix `practice-tag` / `practice-plan` in the bank index (no RE-VERIFY needed).
Write the index by hand, never with a script.
4. Read the bank once end to end for a `hard`/`olympiad` question without its explanationSlide, or a weight/time that looks copy-pasted. Compare the plan matrix with the files (bank-lint `plan-matrix`) and report any difference. Log: `node tools/log.mjs add --bundle <Bundle> --stage "B3 - Bank assemble" --model "<name>" "<text>"`.

Do not export; the operator does.

Report (START-HERE.md section 3) plus: validator results, the bank-lint summary line and its WARN lines, final count and difficulty mix, and anything the end-to-end read flagged.

=== SECTION: docs/question-bank-generation.md :: "Assemble" ===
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

=== FILE: examples/example-bank.json ===
{
  "id": "bank-laws-of-motion-grade11-demo",
  "type": "question-bank@1",
  "subject": "physics",
  "grade": 11,
  "chapterId": "laws-of-motion",
  "title": {
    "en": "Laws of Motion - Practice Question Bank"
  },
  "questions": [
    {
      "ref": "questions/bank/q-bank-001.json",
      "type": "mcq-single@2",
      "topicId": "newtons-second-law",
      "difficulty": "easy",
      "weight": 1,
      "estimatedTimeSec": 75
    },
    {
      "ref": "questions/bank/q-bank-014.json",
      "type": "numeric-value@1",
      "topicId": "connected-systems",
      "difficulty": "hard",
      "weight": 1,
      "estimatedTimeSec": 180
    }
  ],
  "authoring": {
    "status": "ai-draft",
    "flags": [],
    "reviewedAt": null
  }
}

=== FILE: examples/example-bank-multi-chapter.json ===
{
  "id": "bank-grade9-sst-practice",
  "type": "question-bank@1",
  "subject": "social-science",
  "grade": 9,
  "chapterIds": ["shaping-earth-surface", "democracy"],
  "title": {
    "en": "Grade 9 Social Science - Practice Question Bank"
  },
  "questions": [
    {
      "ref": "questions/bank/q-bank-001.json",
      "type": "mcq-single@2",
      "topicId": "earth-interior-layers",
      "difficulty": "easy",
      "weight": 1,
      "estimatedTimeSec": 75
    },
    {
      "ref": "questions/bank/q-bank-038.json",
      "type": "semantic-descriptive@1",
      "topicId": "democracy-origins-principles",
      "difficulty": "medium",
      "weight": 2,
      "estimatedTimeSec": 120
    }
  ],
  "authoring": {
    "status": "ai-draft",
    "flags": [],
    "reviewedAt": null
  }
}

=== BUNDLE INFO ===
bundle bank3, sha256 1e457c34a4d65952. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank3-assemble.md (3955 chars)
- docs/question-bank-generation.md :: "Assemble" (3818 chars)
- examples/example-bank.json (740 chars)
- examples/example-bank-multi-chapter.json (792 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
