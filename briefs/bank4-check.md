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
