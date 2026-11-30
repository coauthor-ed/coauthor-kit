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
